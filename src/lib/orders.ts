import { randomBytes } from "node:crypto";
import { and, asc, eq, inArray, isNull, lt, sql } from "drizzle-orm";
import { deliveryOptions, shop, type DeliveryId } from "@/config/shop";
import { db, type Tx } from "@/db";
import {
  cartItems, carts, orderEvents, orderItems, orders, payments, products, promotions, stockMovements, variants,
} from "@/db/schema";
import { orderConfirmationEmail, orderUrl, sendEmail, simpleEmail } from "./email";
import { UserError } from "./errors";
import { money, orderNumber, photoFor, variantLabel } from "./format";
import { promotionProblem, totals } from "./promotions";

export type Order = typeof orders.$inferSelect;
export type OrderStatus = Order["status"];

export const statusLabels: Record<OrderStatus, string> = {
  pending_payment: "Waiting for payment",
  paid: "Paid",
  packed: "Packed",
  shipped: "On the way",
  delivered: "Delivered",
  cancelled: "Cancelled",
};

/** What an admin may move an order to from each status. Payment itself is only ever set by the payment code. */
export const nextStatuses: Record<OrderStatus, OrderStatus[]> = {
  pending_payment: ["cancelled"],
  paid: ["packed", "cancelled"],
  packed: ["shipped", "delivered", "cancelled"],
  shipped: ["delivered"],
  delivered: [],
  cancelled: [],
};

export type CheckoutDetails = {
  name: string; email: string; phone: string; otherPhone?: string; delivery: DeliveryId; address: string; notes: string;
};

/**
 * Turns a cart into an order and takes the items off sale in one step. The rows are locked first, so when two
 * people check out with the last piece at the same moment, one gets it and the other is told it has gone.
 */
export async function placeOrder(cartId: string, userId: string | null, details: CheckoutDetails) {
  return db.transaction(async (tx) => {
    const [cart] = await tx.select().from(carts).where(eq(carts.id, cartId)).for("update");
    const lines = cart
      ? await tx
          .select({ variant: variants, product: products, quantity: cartItems.quantity })
          .from(cartItems)
          .innerJoin(variants, eq(variants.id, cartItems.variantId))
          .innerJoin(products, eq(products.id, variants.productId))
          .where(eq(cartItems.cartId, cartId))
          .orderBy(asc(variants.id))
          .for("update", { of: variants })
      : [];
    if (!lines.length) throw new UserError("Your cart is empty.");

    for (const { variant, product, quantity } of lines) {
      const left = product.active && !variant.archived ? variant.stock : 0;
      const what = `${product.name} (${variantLabel(variant)})`;
      if (left === 0) throw new UserError(`Sorry, ${what} has just sold out. Remove it from your cart to go on.`);
      if (left < quantity) throw new UserError(`Only ${left} of ${what} left. Change the quantity in your cart to go on.`);
    }

    const subtotal = lines.reduce((sum, l) => sum + l.product.price * l.quantity, 0);
    let promo = null;
    if (cart.promoCode) {
      const [found] = await tx.select().from(promotions).where(eq(promotions.code, cart.promoCode)).for("update");
      const problem = promotionProblem(found, subtotal);
      if (problem) throw new UserError(`${problem} Remove the code from your cart to go on.`);
      promo = found;
      await tx.update(promotions).set({ uses: sql`${promotions.uses} + 1` }).where(eq(promotions.id, found.id));
    }

    const option = deliveryOptions.find((d) => d.id === details.delivery);
    if (!option) throw new UserError("Choose a delivery option.");
    const sums = totals(subtotal, option.fee, promo);

    const [order] = await tx.insert(orders).values({
      ...details,
      ...sums,
      token: randomBytes(24).toString("base64url"),
      userId,
      promoCode: promo?.code ?? null,
      expiresAt: new Date(Date.now() + shop.holdMinutes * 60_000),
    }).returning();
    await tx.insert(orderItems).values(lines.map(({ variant, product, quantity }) => ({
      orderId: order.id, productId: product.id, variantId: variant.id, name: product.name, size: variant.size,
      colour: variant.colour, image: photoFor(product, variant.colour) ?? null, price: product.price, quantity,
    })));
    await moveStock(tx, order.id, lines.map((l) => ({ variantId: l.variant.id, quantity: l.quantity })), -1, "Order placed");
    await tx.insert(orderEvents).values({ orderId: order.id, status: "pending_payment", note: "Order placed" });
    await tx.delete(cartItems).where(eq(cartItems.cartId, cartId));
    await tx.update(carts).set({ promoCode: null }).where(eq(carts.id, cartId));
    return order;
  });
}

async function moveStock(
  tx: Tx, orderId: string, items: { variantId: number | null; quantity: number }[], sign: 1 | -1, reason: string, userId?: string,
) {
  for (const item of items) {
    if (item.variantId === null) continue;
    const delta = sign * item.quantity;
    await tx.update(variants).set({ stock: sql`${variants.stock} + ${delta}` }).where(eq(variants.id, item.variantId));
    await tx.insert(stockMovements).values({ variantId: item.variantId, delta, reason, orderId, userId });
  }
}

/** Cancels inside a transaction that already holds the order's row lock, and puts its items back on sale. */
async function cancelLocked(tx: Tx, order: Order, note: string, userId?: string) {
  const items = await tx.select().from(orderItems).where(eq(orderItems.orderId, order.id)).orderBy(asc(orderItems.variantId));
  await moveStock(tx, order.id, items, 1, note, userId);
  if (order.promoCode)
    await tx.update(promotions).set({ uses: sql`greatest(${promotions.uses} - 1, 0)` }).where(eq(promotions.code, order.promoCode));
  await tx.update(orders).set({ status: "cancelled", refundDue: order.refundDue || order.paidAt !== null }).where(eq(orders.id, order.id));
  await tx.insert(orderEvents).values({ orderId: order.id, status: "cancelled", note });
}

/** Cancels orders that were not paid in time. */
export async function releaseExpiredOrders() {
  const expired = await db.select({ id: orders.id }).from(orders)
    .where(and(eq(orders.status, "pending_payment"), lt(orders.expiresAt, new Date()))).limit(50);
  let released = 0;
  for (const { id } of expired) {
    await db.transaction(async (tx) => {
      const [order] = await tx.select().from(orders)
        .where(and(eq(orders.id, id), eq(orders.status, "pending_payment"))).for("update", { skipLocked: true });
      if (!order) return;
      await cancelLocked(tx, order, "Not paid in time");
      released++;
    });
  }
  return released;
}

let lastRelease = 0;
/** The same clean-up, run at most once a minute per server from normal page views. */
export async function releaseExpiredSometimes() {
  if (Date.now() - lastRelease < 60_000) return;
  lastRelease = Date.now();
  await releaseExpiredOrders().catch((error) => console.error("Could not release expired orders", error));
}

/**
 * Records a payment that the provider has confirmed. Safe to call many times for the same payment, because M-Pesa
 * and Paystack both repeat their notices.
 */
export async function recordPaymentSuccess(paymentId: string, amount: number, receipt: string | null) {
  const paidOrderId = await db.transaction(async (tx) => {
    const [found] = await tx.select({ orderId: payments.orderId }).from(payments).where(eq(payments.id, paymentId));
    if (!found) return null;
    const [order] = await tx.select().from(orders).where(eq(orders.id, found.orderId)).for("update");
    const [payment] = await tx.select().from(payments).where(eq(payments.id, paymentId)).for("update");
    if (payment.status === "succeeded") {
      if (receipt && !payment.receipt) await tx.update(payments).set({ receipt }).where(eq(payments.id, paymentId));
      return null;
    }
    await tx.update(payments).set({ status: "succeeded", receipt, amount, message: null }).where(eq(payments.id, paymentId));

    const flagRefund = async (note: string) => {
      await tx.update(orders).set({ refundDue: true }).where(eq(orders.id, order.id));
      await tx.insert(orderEvents).values({ orderId: order.id, status: order.status, note });
    };
    if (amount !== order.total) {
      await flagRefund(`Received ${money(amount)} but the total is ${money(order.total)}. The shop will contact you.`);
      return null;
    }
    if (order.paidAt) {
      await flagRefund("Paid twice. The second payment will be refunded.");
      return null;
    }
    if (order.status === "cancelled") {
      // The payment landed after the hold ran out. Take the items again if they are all still there.
      const items = await tx.select().from(orderItems).where(eq(orderItems.orderId, order.id)).orderBy(asc(orderItems.variantId));
      const ids = items.flatMap((i) => (i.variantId === null ? [] : [i.variantId]));
      const stock = ids.length
        ? await tx.select().from(variants).where(inArray(variants.id, ids)).orderBy(asc(variants.id)).for("update")
        : [];
      if (!items.every((i) => (stock.find((v) => v.id === i.variantId)?.stock ?? 0) >= i.quantity)) {
        await tx.update(orders).set({ paidAt: new Date() }).where(eq(orders.id, order.id));
        await flagRefund("Payment arrived after the items were sold. It will be refunded.");
        return null;
      }
      await moveStock(tx, order.id, items, -1, "Late payment received");
      if (order.promoCode)
        await tx.update(promotions).set({ uses: sql`${promotions.uses} + 1` }).where(eq(promotions.code, order.promoCode));
    }
    await tx.update(orders).set({ status: "paid", paidAt: new Date() }).where(eq(orders.id, order.id));
    await tx.insert(orderEvents).values({ orderId: order.id, status: "paid", note: "Payment received" });
    return order.id;
  });
  if (paidOrderId) await sendConfirmation(paidOrderId);
}

export async function recordPaymentFailure(paymentId: string, message: string) {
  await db.update(payments).set({ status: "failed", message }).where(and(eq(payments.id, paymentId), eq(payments.status, "pending")));
}

/** Sends the confirmation once. If sending fails it can be sent again from the admin. */
export async function sendConfirmation(orderId: string) {
  const [order] = await db.update(orders).set({ confirmationSentAt: new Date() })
    .where(and(eq(orders.id, orderId), isNull(orders.confirmationSentAt))).returning();
  if (!order) return false;
  const items = await db.select().from(orderItems).where(eq(orderItems.orderId, orderId));
  const sent = await sendEmail(orderConfirmationEmail(order, items));
  if (!sent) await db.update(orders).set({ confirmationSentAt: null }).where(eq(orders.id, orderId));
  return sent;
}

export async function changeOrderStatus(
  orderId: string, to: OrderStatus, adminId: string, tracking: { courier?: string; trackingNumber?: string } = {},
) {
  const order = await db.transaction(async (tx) => {
    const [current] = await tx.select().from(orders).where(eq(orders.id, orderId)).for("update");
    if (!current) throw new UserError("That order does not exist.");
    if (!nextStatuses[current.status].includes(to))
      throw new UserError(`An order that is "${statusLabels[current.status]}" cannot move to "${statusLabels[to]}".`);
    if (to === "cancelled") {
      await cancelLocked(tx, current, "Cancelled by the shop", adminId);
    } else {
      await tx.update(orders).set({
        status: to,
        ...(to === "shipped" ? { courier: tracking.courier || null, trackingNumber: tracking.trackingNumber || null } : {}),
      }).where(eq(orders.id, orderId));
      const note = to === "shipped" && tracking.courier
        ? `Sent with ${tracking.courier}${tracking.trackingNumber ? `, tracking number ${tracking.trackingNumber}` : ""}` : "";
      await tx.insert(orderEvents).values({ orderId, status: to, note });
    }
    return current;
  });
  if (to === "shipped" || to === "cancelled") {
    const number = orderNumber(order.number);
    const [subject, line] = to === "shipped"
      ? [`Order ${number} is on the way`, `Hi ${order.name}, your order has left the shop.${tracking.courier ? ` It is with ${tracking.courier}${tracking.trackingNumber ? ` (${tracking.trackingNumber})` : ""}.` : ""}`]
      : [`Order ${number} was cancelled`, `Hi ${order.name}, your order was cancelled.${order.paidAt ? " We will refund your payment." : ""}`];
    await sendEmail(simpleEmail(order.email, subject, line, { label: "See your order", href: orderUrl(order.token) }));
  }
}

export async function findOrderByToken(token: string) {
  const [order] = await db.select().from(orders).where(eq(orders.token, token));
  if (!order) return null;
  const [items, events, attempts] = await Promise.all([
    db.select().from(orderItems).where(eq(orderItems.orderId, order.id)).orderBy(asc(orderItems.id)),
    db.select().from(orderEvents).where(eq(orderEvents.orderId, order.id)).orderBy(asc(orderEvents.id)),
    db.select().from(payments).where(eq(payments.orderId, order.id)).orderBy(asc(payments.createdAt)),
  ]);
  return { order, items, events, payments: attempts };
}
