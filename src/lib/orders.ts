import { randomBytes } from "node:crypto";
import { and, asc, eq, inArray, isNull, lt, sql } from "drizzle-orm";
import { deliveryOptions, shop, type DeliveryId } from "@/config/shop";
import { db, type Tx } from "@/db";
import {
  cartItems, carts, orderEvents, orderItems, orders, payments, products, promotions, stockMovements, variants,
} from "@/db/schema";
import { orderConfirmationEmail, orderUrl, ratingEmail, sendEmail, simpleEmail, trySendEmail } from "./email";
import { UserError } from "./errors";
import { money, orderNumber, photoFor, variantLabel } from "./format";
import { promotionProblem, totals } from "./promotions";
import { newTrackingNumber, riderLine, riderPhoneNeeded } from "./rider";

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

/** For the admin: an in-person sale has no delivery steps, so it is only ever sold or cancelled. */
export const orderLabel = (order: Pick<Order, "status" | "channel">) =>
  order.channel === "in_person" && order.status === "delivered" ? "Sold in person" : statusLabels[order.status];

/** Profit on the pieces of one order after its discount, or null while a buying cost is missing. */
export const orderProfit = (order: Pick<Order, "discount">, items: { price: number; cost: number | null; quantity: number }[]) =>
  items.some((i) => i.cost === null) ? null : items.reduce((sum, i) => sum + (i.price - i.cost!) * i.quantity, 0) - order.discount;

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
      colour: variant.colour, image: photoFor(product, variant.colour) ?? null, price: product.price, cost: product.cost, costEstimated: product.costEstimated, quantity,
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
  const moves = items.flatMap(({ variantId, quantity }) => (variantId === null ? [] : [{ variantId, delta: sign * quantity, reason, orderId, userId }]));
  if (!moves.length) return;
  // One update for all pieces. The rows are locked in a fixed order first, so two orders with the same pieces cannot block each other.
  const ids = moves.map((m) => m.variantId);
  await tx.select({ id: variants.id }).from(variants).where(inArray(variants.id, ids)).orderBy(asc(variants.id)).for("update");
  await tx.update(variants).set({ stock: sql`${variants.stock} + m.delta` })
    .from(sql`(select id, sum(delta)::int as delta from unnest(${sql.param(ids)}::int[], ${sql.param(moves.map((m) => m.delta))}::int[]) as u(id, delta) group by id) m`)
    .where(sql`${variants.id} = m.id`);
  await tx.insert(stockMovements).values(moves);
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

/**
 * The payments on an order that the shop should not keep: everything on a cancelled or unpaid order, and anything
 * besides the one payment that settled a live order.
 */
export function paymentsToReturn<P extends { status: string; amount: number; refundedAt: Date | null }>(
  order: Pick<Order, "status" | "paidAt" | "total">, list: P[],
): P[] {
  const held = list.filter((p) => p.status === "succeeded" && !p.refundedAt);
  if (order.status === "cancelled" || !order.paidAt) return held;
  const settled = held.findIndex((p) => p.amount === order.total);
  return held.filter((_, i) => i !== settled);
}

/** Notes that an admin has sent the money back. */
export async function markOrderRefunded(orderId: string) {
  await db.transaction(async (tx) => {
    const [order] = await tx.select().from(orders).where(eq(orders.id, orderId)).for("update");
    if (!order?.refundDue) return;
    const list = await tx.select().from(payments).where(eq(payments.orderId, orderId)).orderBy(asc(payments.createdAt));
    const ids = paymentsToReturn(order, list).map((p) => p.id);
    if (ids.length) await tx.update(payments).set({ refundedAt: new Date() }).where(inArray(payments.id, ids));
    await tx.update(orders).set({ refundDue: false }).where(eq(orders.id, orderId));
  });
}

/* ---------- In-person sales ---------- */

export const inPersonMethods = { cash: "Cash", mpesa: "M-Pesa", card: "Card" } as const;
export type InPersonMethod = keyof typeof inPersonMethods;
export type InPersonSale = {
  /** Made by the form, so that sending the same sale twice records it once. */
  id: string;
  /** Pieces from the shop have a variantId. Anything else is typed in with its own name and cost. */
  lines: ({ variantId: number; price: number; quantity: number } | { variantId: null; name: string; cost: number | null; price: number; quantity: number })[];
  method: InPersonMethod; receipt: string; name: string; phone: string; notes: string; soldAt: Date | null;
};

/** Records a sale that was made and paid for face to face, and takes its pieces out of stock. */
export async function recordInPersonSale(sale: InPersonSale, adminId: string) {
  return db.transaction(async (tx) => {
    const [known] = await tx.select().from(orders).where(eq(orders.id, sale.id));
    if (known) return known;
    if (!sale.lines.length) throw new UserError("Add at least one piece.");
    const ids = sale.lines.flatMap((l) => (l.variantId === null ? [] : [l.variantId]));
    if (new Set(ids).size !== ids.length) throw new UserError("The same piece is on the list twice. Change its count instead.");
    const found = ids.length
      ? await tx.select({ variant: variants, product: products }).from(variants).innerJoin(products, eq(products.id, variants.productId))
          .where(inArray(variants.id, ids)).orderBy(asc(variants.id)).for("update", { of: variants })
      : [];
    const items = sale.lines.map((line) => {
      if (line.variantId === null)
        return { productId: null, variantId: null, name: line.name, size: "", colour: "", image: null, price: line.price, cost: line.cost, costEstimated: false, quantity: line.quantity };
      const row = found.find((f) => f.variant.id === line.variantId);
      if (!row) throw new UserError("One of those pieces no longer exists. Reload the page and try again.");
      const { variant, product } = row;
      const left = variant.archived ? 0 : variant.stock;
      if (left < line.quantity) {
        const what = `${product.name} (${variantLabel(variant)})`;
        throw new UserError(left ? `Only ${left} of ${what} left in stock.` : `${what} is out of stock. If you have it in your hand, correct its stock first.`);
      }
      return {
        productId: product.id, variantId: variant.id, name: product.name, size: variant.size, colour: variant.colour,
        image: photoFor(product, variant.colour) ?? null, price: line.price, cost: product.cost, costEstimated: product.costEstimated, quantity: line.quantity,
      };
    });
    const total = items.reduce((sum, i) => sum + i.price * i.quantity, 0);
    const when = sale.soldAt ?? new Date();
    const [order] = await tx.insert(orders).values({
      id: sale.id, token: randomBytes(24).toString("base64url"), channel: "in_person", status: "delivered", name: sale.name || "Walk-in customer",
      email: "", phone: sale.phone, delivery: "in_person", notes: sale.notes, subtotal: total, deliveryFee: 0, total, paidAt: when, expiresAt: when, createdAt: when,
    }).onConflictDoNothing({ target: orders.id }).returning();
    if (!order) throw new UserError("This sale is already being saved.");
    await tx.insert(orderItems).values(items.map((i) => ({ ...i, orderId: order.id })));
    await moveStock(tx, order.id, items, -1, "Sold in person", adminId);
    await tx.insert(orderEvents).values({ orderId: order.id, status: "delivered", note: "Sold in person", createdAt: when });
    await tx.insert(payments).values({
      orderId: order.id, provider: sale.method, reference: `in-person-${order.id}`, status: "succeeded", amount: total, receipt: sale.receipt || null, createdAt: when,
    });
    return order;
  });
}

/** Takes back a sale that was typed in by mistake or returned: the pieces go back in stock and the money counts as given back. */
export async function cancelInPersonSale(orderId: string, adminId: string) {
  await db.transaction(async (tx) => {
    const [order] = await tx.select().from(orders).where(eq(orders.id, orderId)).for("update");
    if (order?.channel !== "in_person") throw new UserError("That is not an in-person sale.");
    if (order.status === "cancelled") throw new UserError("This sale is already cancelled.");
    await cancelLocked(tx, order, "In-person sale cancelled", adminId);
    await tx.update(orders).set({ refundDue: false }).where(eq(orders.id, orderId));
    await tx.update(payments).set({ refundedAt: new Date() }).where(and(eq(payments.orderId, orderId), eq(payments.status, "succeeded")));
  });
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

/** Sends the confirmation once. If sending fails it can be sent again from the admin. Returns what went wrong, or null. */
export async function sendConfirmation(orderId: string) {
  const [order] = await db.update(orders).set({ confirmationSentAt: new Date() })
    .where(and(eq(orders.id, orderId), isNull(orders.confirmationSentAt))).returning();
  if (!order) return "This email is already being sent.";
  const items = await db.select().from(orderItems).where(eq(orderItems.orderId, orderId));
  const problem = await trySendEmail(orderConfirmationEmail(order, items));
  if (problem) await db.update(orders).set({ confirmationSentAt: null }).where(eq(orders.id, orderId));
  return problem;
}

export type Rider = { courier: string; riderPhone: string | null; trackingNumber: string };

function checkRider(order: Order, rider: Rider) {
  if (!rider.courier) throw new UserError("Type the name of the rider or courier.");
  if (!rider.riderPhone && riderPhoneNeeded(order.delivery)) throw new UserError("Type the rider's phone number, so the customer can call them.");
}

export async function changeOrderStatus(orderId: string, to: OrderStatus, adminId: string, rider: Rider = { courier: "", riderPhone: null, trackingNumber: "" }) {
  const order = await db.transaction(async (tx) => {
    const [current] = await tx.select().from(orders).where(eq(orders.id, orderId)).for("update");
    if (!current) throw new UserError("That order does not exist.");
    if (!nextStatuses[current.status].includes(to))
      throw new UserError(`An order that is "${statusLabels[current.status]}" cannot move to "${statusLabels[to]}".`);
    if (to === "cancelled") {
      await cancelLocked(tx, current, "Cancelled by the shop", adminId);
      return current;
    }
    if (to === "shipped") checkRider(current, rider);
    const [updated] = await tx.update(orders).set({
      status: to,
      ...(to === "shipped" ? { courier: rider.courier, riderPhone: rider.riderPhone, trackingNumber: rider.trackingNumber || newTrackingNumber() } : {}),
    }).where(eq(orders.id, orderId)).returning();
    const note = to === "shipped" ? `Sent with ${updated.courier}, tracking number ${updated.trackingNumber}` : "";
    await tx.insert(orderEvents).values({ orderId, status: to, note });
    return updated;
  });
  const number = orderNumber(order.number);
  if (to === "shipped") await emailRider(order, `Order ${number} is on the way`, "your order has left the shop.");
  if (to === "cancelled")
    await sendEmail(simpleEmail(order.email, `Order ${number} was cancelled`, `Hi ${order.name}, your order was cancelled.${order.paidAt ? " We will refund your payment." : ""}`, { label: "See your order", href: orderUrl(order.token) }));
  if (to === "delivered") await sendEmail(ratingEmail(order));
}

const emailRider = (order: Order, subject: string, news: string) =>
  sendEmail(simpleEmail(order.email, subject, `Hi ${order.name}, ${news} ${riderLine(order)}`, { label: "See your order", href: orderUrl(order.token) }));

/** Corrects or replaces the rider of an order that is on its way. The tracking number stays unless a new one is typed. Returns null when nothing changed. */
export async function changeRider(orderId: string, rider: Rider) {
  const order = await db.transaction(async (tx) => {
    const [current] = await tx.select().from(orders).where(eq(orders.id, orderId)).for("update");
    if (current?.status !== "shipped") throw new UserError("The rider can only be changed while the order is on the way.");
    checkRider(current, rider);
    const next = { ...rider, trackingNumber: rider.trackingNumber || current.trackingNumber || newTrackingNumber() };
    if (next.courier === current.courier && next.riderPhone === current.riderPhone && next.trackingNumber === current.trackingNumber) return null;
    const [updated] = await tx.update(orders).set(next).where(eq(orders.id, orderId)).returning();
    // The customer sees this note, so it leaves the phone number out: that only shows while the order is on the way.
    await tx.insert(orderEvents).values({ orderId, status: "shipped", note: `Delivery details changed: with ${updated.courier}, tracking number ${updated.trackingNumber}` });
    return updated;
  });
  if (!order) return null;
  return { emailed: await emailRider(order, `Order ${orderNumber(order.number)}: new delivery details`, "the delivery details of your order have changed.") };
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
