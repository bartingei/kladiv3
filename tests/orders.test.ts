import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it } from "vitest";
import { db } from "@/db";
import { orderEvents, orderItems, orders, payments, promotions, stockMovements, variants } from "@/db/schema";
import { changeOrderStatus, changeRider, placeOrder, recordPaymentFailure, recordPaymentSuccess, releaseExpiredOrders } from "@/lib/orders";
import { handleMpesaCallback } from "@/lib/payments";
import { customerMessage, riderMessage } from "@/lib/rider";
import { details, makeCart, makePayment, makeProduct, reset } from "./helpers";
import { user } from "@/db/schema";

const stockOf = async (id: number) => (await db.select().from(variants).where(eq(variants.id, id)))[0].stock;
const orderOf = async (id: string) => (await db.select().from(orders).where(eq(orders.id, id)))[0];
const expire = (id: string) => db.update(orders).set({ expiresAt: new Date(Date.now() - 1000) }).where(eq(orders.id, id));

beforeEach(async () => { await reset(); });

describe("placing an order", () => {
  it("holds the stock, works out the total and empties the cart", async () => {
    const { variant } = await makeProduct({ price: 1500, stock: 3 });
    const cart = await makeCart([variant.id], 2);
    const order = await placeOrder(cart, null, details);
    expect(order).toMatchObject({ subtotal: 3000, deliveryFee: 250, total: 3250, status: "pending_payment" });
    expect(await stockOf(variant.id)).toBe(1);
    await expect(placeOrder(cart, null, details)).rejects.toThrow("Your cart is empty.");
  });

  it("sells the last piece only once when ten people check out together", async () => {
    const { variant } = await makeProduct({ stock: 1 });
    const cartIds = await Promise.all(Array.from({ length: 10 }, () => makeCart([variant.id])));
    const results = await Promise.allSettled(cartIds.map((c) => placeOrder(c, null, details)));
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    expect(await stockOf(variant.id)).toBe(0);
  });

  it("does not deadlock when two carts hold the same pieces in a different order", async () => {
    const a = await makeProduct({ stock: 20 });
    const b = await makeProduct({ stock: 20 });
    const cartIds = await Promise.all(Array.from({ length: 10 }, (_, i) => makeCart(i % 2 ? [a.variant.id, b.variant.id] : [b.variant.id, a.variant.id])));
    await Promise.all(cartIds.map((c) => placeOrder(c, null, details)));
    expect(await stockOf(a.variant.id)).toBe(10);
  });

  it("refuses hidden products", async () => {
    const { variant } = await makeProduct({ active: false });
    await expect(placeOrder(await makeCart([variant.id]), null, details)).rejects.toThrow("sold out");
  });

  it("never lets a limited code be used more often than allowed", async () => {
    await db.insert(promotions).values({ code: "ONCE", type: "percent", value: 10, maxUses: 1 });
    const { variant } = await makeProduct({ stock: 5 });
    const cartIds = await Promise.all(Array.from({ length: 4 }, () => makeCart([variant.id], 1, "ONCE")));
    const results = await Promise.allSettled(cartIds.map((c) => placeOrder(c, null, details)));
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    expect(await stockOf(variant.id)).toBe(4);
  });
});

it("keeps the photo of the chosen colour on the order", async () => {
  const { variant } = await makeProduct({ images: ["/images/a.jpg", "/images/navy.jpg"], colourImages: { Navy: "/images/navy.jpg" } });
  await db.update(variants).set({ colour: "Navy" }).where(eq(variants.id, variant.id));
  const order = await placeOrder(await makeCart([variant.id]), null, details);
  expect((await db.select().from(orderItems).where(eq(orderItems.orderId, order.id)))[0].image).toBe("/images/navy.jpg");
});

describe("payments", () => {
  const setup = async (stock = 1, promo?: string) => {
    const { variant } = await makeProduct({ stock });
    const order = await placeOrder(await makeCart([variant.id], 1, promo), null, details);
    return { variant, order, payment: await makePayment(order.id, order.total) };
  };

  it("marks the order paid once, even when the provider repeats itself", async () => {
    const { order, payment } = await setup();
    await Promise.all([1, 2, 3].map(() => recordPaymentSuccess(payment, order.total, "ABC123")));
    expect(await orderOf(order.id)).toMatchObject({ status: "paid", refundDue: false });
    const events = await db.select().from(orderEvents).where(eq(orderEvents.orderId, order.id));
    expect(events.filter((e) => e.status === "paid")).toHaveLength(1);
  });

  it("does not accept the wrong amount", async () => {
    const { order, payment } = await setup();
    await recordPaymentSuccess(payment, 1, "ABC123");
    expect(await orderOf(order.id)).toMatchObject({ status: "pending_payment", refundDue: true });
  });

  it("puts unpaid items and the code back when the hold runs out", async () => {
    await db.insert(promotions).values({ code: "TEN", type: "percent", value: 10 });
    const { order, variant } = await setup(1, "TEN");
    await expire(order.id);
    expect(await releaseExpiredOrders()).toBe(1);
    expect(await releaseExpiredOrders()).toBe(0);
    expect(await stockOf(variant.id)).toBe(1);
    expect((await db.select().from(promotions))[0].uses).toBe(0);
    expect(await orderOf(order.id)).toMatchObject({ status: "cancelled", refundDue: false });
  });

  it("revives a late-paid order when its items are still there", async () => {
    const { order, payment, variant } = await setup();
    await expire(order.id);
    await releaseExpiredOrders();
    await recordPaymentSuccess(payment, order.total, "LATE");
    expect(await orderOf(order.id)).toMatchObject({ status: "paid", refundDue: false });
    expect(await stockOf(variant.id)).toBe(0);
  });

  it("flags a refund when a late payment finds the items sold", async () => {
    const { order, payment, variant } = await setup();
    await expire(order.id);
    await releaseExpiredOrders();
    await placeOrder(await makeCart([variant.id]), null, details);
    await recordPaymentSuccess(payment, order.total, "LATE");
    expect(await orderOf(order.id)).toMatchObject({ status: "cancelled", refundDue: true });
    expect(await stockOf(variant.id)).toBe(0);
  });

  it("flags a refund when the same order is paid twice", async () => {
    const { order, payment } = await setup();
    const second = await makePayment(order.id, order.total);
    await recordPaymentSuccess(payment, order.total, "A");
    await recordPaymentSuccess(second, order.total, "B");
    expect(await orderOf(order.id)).toMatchObject({ status: "paid", refundDue: true });
  });

  it("does not let a late failure notice undo a success", async () => {
    const { order, payment } = await setup();
    await recordPaymentSuccess(payment, order.total, "A");
    await recordPaymentFailure(payment, "no");
    expect((await db.select().from(payments))[0].status).toBe("succeeded");
  });

  it("reads Safaricom's success and failure notices", async () => {
    const { order, payment } = await setup();
    await handleMpesaCallback(payment, { Body: { stkCallback: { ResultCode: 1032, ResultDesc: "cancelled" } } });
    expect((await db.select().from(payments))[0]).toMatchObject({ status: "failed", message: "The M-Pesa prompt was cancelled." });
    const again = await makePayment(order.id, order.total);
    await handleMpesaCallback(again, { Body: { stkCallback: { ResultCode: 0, CallbackMetadata: { Item: [
      { Name: "Amount", Value: order.total }, { Name: "MpesaReceiptNumber", Value: "NLJ7RT61SV" }, { Name: "PhoneNumber", Value: 254712345678 },
    ] } } } });
    expect((await orderOf(order.id)).status).toBe("paid");
    const rows = await db.select().from(payments).where(eq(payments.id, again));
    expect(rows[0].receipt).toBe("NLJ7RT61SV");
  });
});

describe("handling orders in the admin", () => {
  it("only allows sensible steps, and restocks a cancelled order", async () => {
    await db.insert(user).values({ id: "admin", name: "A", email: "a@example.com", role: "admin" });
    const { variant } = await makeProduct({ stock: 1 });
    const order = await placeOrder(await makeCart([variant.id]), null, details);
    await expect(changeOrderStatus(order.id, "shipped", "admin")).rejects.toThrow("cannot move");
    await expect(changeOrderStatus(order.id, "paid", "admin")).rejects.toThrow("cannot move");
    await recordPaymentSuccess(await makePayment(order.id, order.total), order.total, "A");
    await changeOrderStatus(order.id, "cancelled", "admin");
    expect(await orderOf(order.id)).toMatchObject({ status: "cancelled", refundDue: true });
    expect(await stockOf(variant.id)).toBe(1);
    const moves = await db.select().from(stockMovements).where(eq(stockMovements.variantId, variant.id));
    expect(moves.reduce((s, m) => s + m.delta, 0)).toBe(0);
  });
});

describe("sending an order with a rider", () => {
  const brian = { courier: "Brian", riderPhone: "254711111111", trackingNumber: "" };
  const packed = async (delivery: "nairobi" | "countrywide" = "nairobi") => {
    const { variant } = await makeProduct();
    const order = await placeOrder(await makeCart([variant.id]), null, { ...details, delivery });
    await recordPaymentSuccess(await makePayment(order.id, order.total), order.total, "A");
    await changeOrderStatus(order.id, "packed", "admin");
    return order.id;
  };

  it("makes a tracking number, and tells each side how to reach the other", async () => {
    const id = await packed();
    await changeOrderStatus(id, "shipped", "admin", brian);
    const order = await orderOf(id);
    expect(order).toMatchObject({ status: "shipped", courier: "Brian", riderPhone: "254711111111" });
    expect(order.trackingNumber).toMatch(/^KT-[2-9A-HJKMNP-Z]{8}$/);
    for (const text of ["Brian", "0711111111", order.trackingNumber!, `/orders/${order.token}`]) expect(customerMessage(order)).toContain(text);
    for (const text of ["Test Buyer", "0712345678", "Test Road 1", order.trackingNumber!]) expect(riderMessage(order, 1)).toContain(text);
    expect(riderMessage(order, 1)).not.toContain(order.token);
  });

  it("keeps the courier's own number, and needs a phone only for a Nairobi rider", async () => {
    const near = await packed();
    await expect(changeOrderStatus(near, "shipped", "admin", { ...brian, riderPhone: null })).rejects.toThrow("phone number");
    expect((await orderOf(near)).status).toBe("packed");
    const far = await packed("countrywide");
    await changeOrderStatus(far, "shipped", "admin", { courier: "Courier Ltd", riderPhone: null, trackingNumber: "WB-1" });
    expect(await orderOf(far)).toMatchObject({ status: "shipped", trackingNumber: "WB-1" });
  });

  it("changes the rider on the way but keeps the tracking number", async () => {
    const id = await packed();
    await expect(changeRider(id, brian)).rejects.toThrow("on the way");
    await changeOrderStatus(id, "shipped", "admin", brian);
    const { trackingNumber } = await orderOf(id);
    expect(await changeRider(id, brian)).toBeNull();
    await changeRider(id, { ...brian, courier: "Amina", riderPhone: "254722222222" });
    expect(await orderOf(id)).toMatchObject({ courier: "Amina", riderPhone: "254722222222", trackingNumber });
    const notes = (await db.select().from(orderEvents).where(eq(orderEvents.orderId, id))).map((e) => e.note).join();
    expect(notes).toContain("Amina");
    expect(notes).not.toContain("222222");
  });
});
