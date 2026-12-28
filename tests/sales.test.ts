import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it } from "vitest";
import { db } from "@/db";
import { orderItems, orders, payments, products, promotions, stockMovements, user, variants } from "@/db/schema";
import { profitReport, salesReport } from "@/lib/analytics";
import { getProduct } from "@/lib/catalogue";
import {
  cancelInPersonSale, changeOrderStatus, markOrderRefunded, orderProfit, placeOrder, recordInPersonSale, recordPaymentSuccess, type InPersonSale,
} from "@/lib/orders";
import { listPayments } from "@/lib/payment-list";
import { details, makeCart, makePayment, makeProduct, reset } from "./helpers";

const stockOf = async (id: number) => (await db.select().from(variants).where(eq(variants.id, id)))[0].stock;
const orderOf = async (id: string) => (await db.select().from(orders).where(eq(orders.id, id)))[0];
const sale = (lines: InPersonSale["lines"], more: Partial<InPersonSale> = {}): InPersonSale =>
  ({ id: randomUUID(), lines, method: "cash", receipt: "", name: "", phone: "", notes: "", soldAt: null, ...more });
const buy = async (variantId: number, quantity = 1, code?: string) => {
  const order = await placeOrder(await makeCart([variantId], quantity, code), null, details);
  await recordPaymentSuccess(await makePayment(order.id, order.total), order.total, "ONLINE1");
  return order;
};

beforeEach(async () => {
  await reset();
  await db.insert(user).values({ id: "admin", name: "A", email: "a@example.com", role: "admin" });
});

describe("in-person sales", () => {
  it("takes the stock, keeps the price that was agreed and records the cash", async () => {
    const { variant } = await makeProduct({ price: 1500, cost: 600, stock: 3 });
    const order = await recordInPersonSale(sale([{ variantId: variant.id, price: 1200, quantity: 2 }]), "admin");
    expect(order).toMatchObject({ channel: "in_person", status: "delivered", total: 2400, deliveryFee: 0, name: "Walk-in customer" });
    expect(order.paidAt).not.toBeNull();
    expect(await stockOf(variant.id)).toBe(1);
    const items = await db.select().from(orderItems).where(eq(orderItems.orderId, order.id));
    expect(items).toMatchObject([{ price: 1200, cost: 600, quantity: 2 }]);
    expect(orderProfit(order, items)).toBe(1200);
    expect(await db.select().from(payments)).toMatchObject([{ provider: "cash", status: "succeeded", amount: 2400 }]);
    expect(await db.select().from(stockMovements)).toMatchObject([{ delta: -2, reason: "Sold in person", userId: "admin" }]);
  });

  it("records the same form once, even when it is sent twice", async () => {
    const { variant } = await makeProduct({ stock: 5 });
    const once = sale([{ variantId: variant.id, price: 1000, quantity: 1 }]);
    await recordInPersonSale(once, "admin");
    await recordInPersonSale(once, "admin");
    expect(await stockOf(variant.id)).toBe(4);
    expect(await db.select().from(orders)).toHaveLength(1);
  });

  it("never sells the last piece both online and in person", async () => {
    const { variant } = await makeProduct({ stock: 1 });
    const cart = await makeCart([variant.id]);
    const results = await Promise.allSettled([
      placeOrder(cart, null, details), ...Array.from({ length: 5 }, () => recordInPersonSale(sale([{ variantId: variant.id, price: 1000, quantity: 1 }]), "admin")),
    ]);
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    expect(await stockOf(variant.id)).toBe(0);
  });

  it("saves nothing when one of the pieces is short", async () => {
    const a = await makeProduct({ stock: 5 });
    const b = await makeProduct({ stock: 1 });
    await expect(recordInPersonSale(sale([{ variantId: a.variant.id, price: 10, quantity: 1 }, { variantId: b.variant.id, price: 10, quantity: 2 }]), "admin")).rejects.toThrow("Only 1 of");
    expect(await stockOf(a.variant.id)).toBe(5);
    expect(await db.select().from(orders)).toHaveLength(0);
  });

  it("takes pieces that are not in the shop, and a date in the past", async () => {
    const soldAt = new Date(Date.now() - 3 * 86_400_000);
    await recordInPersonSale(sale([{ variantId: null, name: "Scarf", cost: 50, price: 200, quantity: 1 }], { method: "mpesa", receipt: "ABC", soldAt }), "admin");
    const { list } = await listPayments({ channel: "in_person" }, 1);
    expect(list).toMatchObject([{ provider: "mpesa", receipt: "ABC", at: soldAt }]);
    expect((await profitReport("7")).list).toMatchObject([{ productId: null, name: "Scarf", profit: 150 }]);
  });

  it("puts everything back when a sale is cancelled, once", async () => {
    const { variant } = await makeProduct({ stock: 2, cost: 100 });
    const order = await recordInPersonSale(sale([{ variantId: variant.id, price: 900, quantity: 2 }]), "admin");
    await cancelInPersonSale(order.id, "admin");
    await expect(cancelInPersonSale(order.id, "admin")).rejects.toThrow("already cancelled");
    expect(await stockOf(variant.id)).toBe(2);
    expect(await orderOf(order.id)).toMatchObject({ status: "cancelled", refundDue: false });
    expect(await listPayments({}, 1)).toMatchObject({ received: 1800, returned: 1800 });
    expect((await salesReport("7")).now).toMatchObject({ revenue: 0, profit: 0, inPerson: 0 });
  });

  it("does not cancel online orders this way", async () => {
    const { variant } = await makeProduct();
    const order = await buy(variant.id);
    await expect(cancelInPersonSale(order.id, "admin")).rejects.toThrow("not an in-person sale");
  });
});

describe("profit", () => {
  it("takes the discount off, leaves delivery out, and leaves out pieces without a buying cost", async () => {
    await db.insert(promotions).values({ code: "TEN", type: "percent", value: 10 });
    const known = await makeProduct({ price: 1000, cost: 400, stock: 5 });
    const unknown = await makeProduct({ price: 700, stock: 5 });
    await buy(known.variant.id, 2, "TEN");
    await buy(unknown.variant.id);
    await recordInPersonSale(sale([{ variantId: known.variant.id, price: 900, quantity: 1 }]), "admin");
    const r = await profitReport("30");
    // Online: 1,800 less 800. In person: 900 less 400.
    expect(r.total).toMatchObject({ pieces: 4, sales: 3400, knownSales: 2700, cost: 1200, profit: 1500, noCost: 1 });
    expect(r.list).toMatchObject([{ productId: known.product.id, pieces: 3, profit: 1500 }, { productId: unknown.product.id, profit: null, noCost: 1 }]);
    expect(r.stock).toMatchObject({ pieces: 6, noCost: 4, cost: 800, price: 2000 });
    expect((await salesReport("30")).now).toMatchObject({ profit: 1500, noCost: 1, inPerson: 900, inPersonOrders: 1, orders: 3 });
  });

  it("keeps the cost of a sale when the cost changes later", async () => {
    const { product, variant } = await makeProduct({ price: 1000, cost: 400 });
    await buy(variant.id);
    await db.update(products).set({ cost: 900 }).where(eq(products.id, product.id));
    expect((await profitReport("7")).total.profit).toBe(600);
  });

  it("gives the charts matching numbers", async () => {
    const { product, variant } = await makeProduct({ price: 1000, cost: 400, stock: 3 });
    await db.update(products).set({ costEstimated: true }).where(eq(products.id, product.id));
    const order = await buy(variant.id);
    await changeOrderStatus(order.id, "packed", "admin");
    await changeOrderStatus(order.id, "delivered", "admin");
    await recordInPersonSale(sale([{ variantId: variant.id, price: 900, quantity: 1 }, { variantId: null, name: "Scarf", cost: null, price: 100, quantity: 1 }]), "admin");
    const r = await salesReport("7");
    expect(r.byDay).toHaveLength(7);
    expect(r.byDay.at(-1)).toMatchObject({ revenue: 2250, orders: 2, profit: 1100, pieces: 3, inPerson: 1000 });
    expect(r.top).toMatchObject([{ name: product.name, sales: 1900, profit: 1100, pieces: 2 }, { name: "Scarf", profit: null, noCost: 1 }]);
    expect(r.byCategory).toMatchObject([{ slot: 1, name: "Jackets", sales: 1900 }, { slot: null, name: "Other", sales: 100 }]);
    expect(r.funnel).toEqual({ placed: 1, paid: 1, sent: 1, delivered: 1 });
    expect(r.times.reduce((s, t) => s + t.orders, 0)).toBe(2);
    expect(r.stock).toEqual({ fine: 0, low: 1, out: 0 });
    expect(r.now.estimated).toBe(2);
    expect(await profitReport("7")).toMatchObject({ estimatedProducts: 1, total: { estimated: 2 } });
  });

  it("never gives the buying cost to the shop pages", async () => {
    const { product } = await makeProduct({ cost: 400 });
    expect(JSON.stringify(await getProduct(product.slug))).not.toContain("cost");
  });

  it("works with no sales at all", async () => {
    expect(await profitReport("7")).toMatchObject({ total: { sales: 0, profit: null }, list: [] });
    expect(await listPayments({}, 1)).toMatchObject({ received: 0, returned: 0, list: [] });
  });
});

describe("the list of payments", () => {
  it("filters, and counts only money that arrived", async () => {
    const { variant } = await makeProduct({ price: 1000, stock: 5 });
    const order = await buy(variant.id);
    await makePayment(order.id, 1250);
    await recordInPersonSale(sale([{ variantId: variant.id, price: 800, quantity: 1 }], { name: "Achieng" }), "admin");
    const all = await listPayments({}, 1);
    expect(all.list).toHaveLength(3);
    expect(all).toMatchObject({ received: 2050, count: 2 });
    expect((await listPayments({ method: "cash" }, 1)).list).toMatchObject([{ amount: 800, name: "Achieng" }]);
    expect((await listPayments({ q: "online1" }, 1)).list).toHaveLength(1);
    expect((await listPayments({ q: "K00001" }, 1)).list).toHaveLength(2);
    expect((await listPayments({ result: "pending" }, 1)).list).toHaveLength(1);
    expect((await listPayments({ days: 1, channel: "online" }, 1)).received).toBe(1250);
  });

  it("marks only the money that went back", async () => {
    const { variant } = await makeProduct({ price: 1000, stock: 5 });
    const twice = await buy(variant.id);
    await recordPaymentSuccess(await makePayment(twice.id, twice.total), twice.total, "SECOND");
    await markOrderRefunded(twice.id);
    expect(await listPayments({}, 1)).toMatchObject({ received: 2500, returned: 1250 });
    expect((await orderOf(twice.id)).refundDue).toBe(false);
    await changeOrderStatus(twice.id, "cancelled", "admin");
    await markOrderRefunded(twice.id);
    expect(await listPayments({ result: "refunded" }, 1)).toMatchObject({ received: 2500, returned: 2500 });
  });
});
