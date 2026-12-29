import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it, vi } from "vitest";
import * as adminActions from "@/actions/admin";
import * as ownerActions from "@/actions/owner";
import { db } from "@/db";
import { expenses, orders, products, purchases, staffInvites, suppliers, user, variants } from "@/db/schema";
import { getProduct } from "@/lib/catalogue";
import { expenseReport, expenseTotal } from "@/lib/expenses";
import { today } from "@/lib/format";
import { placeOrder, recordInPersonSale, recordPaymentSuccess } from "@/lib/orders";
import { acceptInvite, createInvite, findInvite, removeStaff } from "@/lib/staff";
import { supplierReport } from "@/lib/suppliers";
import { details, makeCart, makePayment, makeProduct, reset } from "./helpers";

const me = vi.hoisted(() => ({ role: "customer" as string | null }));
vi.mock("next/headers", () => ({ headers: async () => new Headers(), cookies: async () => ({ get: () => undefined }) }));
vi.mock("next/cache", () => ({ revalidatePath: () => {}, unstable_cache: (f: unknown) => f }));
vi.mock("next/navigation", () => ({
  notFound: () => { throw new Error("NOT_FOUND"); },
  redirect: (to: string) => { throw new Error(`REDIRECT ${to}`); },
}));
vi.mock("@/lib/auth", () => ({ auth: { api: { getSession: async () => (me.role ? { user: { id: "me", name: "Me", email: "me@example.com", role: me.role } } : null) } } }));

const form = (values: Record<string, unknown>) => { const f = new FormData(); for (const [k, v] of Object.entries(values)) f.set(k, String(v)); return f; };
const roleOf = async (id: string) => (await db.select().from(user).where(eq(user.id, id)))[0].role;
const daysAgo = (n: number) => new Date(Date.parse(today()) - n * 86_400_000).toISOString().slice(0, 10);
const paidOrder = async () => {
  const { variant } = await makeProduct({ stock: 5 });
  const order = await placeOrder(await makeCart([variant.id]), null, details);
  await recordPaymentSuccess(await makePayment(order.id, order.total), order.total, "R1");
  return { order, variant };
};

beforeEach(async () => {
  me.role = "customer";
  await reset();
  await db.insert(user).values([{ id: "me", name: "Me", email: "me@example.com" }, { id: "boss", name: "Boss", email: "boss@example.com", role: "admin" }]);
});

describe("who may do what", () => {
  const forStaff = ["adjustStock", "updateOrder", "updateRider", "resendConfirmation", "saveInPersonSale", "setHandled"];
  const all = Object.entries({ ...adminActions, ...ownerActions }) as [string, (...args: unknown[]) => Promise<unknown>][];
  /** Every action checks the person before anything else, so what it is given does not matter. */
  const blocked = (run: (...args: unknown[]) => Promise<unknown>) => run({}, new FormData()).then(() => "", (e: Error) => e.message);

  it("keeps staff out of everything except their daily work", async () => {
    me.role = "staff";
    expect(all.length).toBeGreaterThan(25);
    for (const [name, run] of all) expect([name, (await blocked(run)) === "NOT_FOUND"]).toEqual([name, !forStaff.includes(name)]);
  });

  it("keeps customers and visitors out of everything", async () => {
    for (const [name, run] of all) expect([name, await blocked(run)]).toEqual([name, "NOT_FOUND"]);
    me.role = null;
    for (const [name, run] of all) expect([name, await blocked(run)]).toEqual([name, "REDIRECT /login?next=/admin"]);
  });

  it("lets staff pack an order but not cancel it", async () => {
    const { order } = await paidOrder();
    const status = async () => (await db.select().from(orders).where(eq(orders.id, order.id)))[0].status;
    me.role = "staff";
    expect(await adminActions.updateOrder({}, form({ orderId: order.id, status: "cancelled" }))).toEqual({ error: "Only the owner can cancel an order." });
    expect(await status()).toBe("paid");
    expect((await adminActions.updateOrder({}, form({ orderId: order.id, status: "packed" }))).ok).toBe(true);
    expect(await status()).toBe("packed");
    me.role = "admin";
    expect((await adminActions.updateOrder({}, form({ orderId: order.id, status: "cancelled" }))).ok).toBe(true);
  });
});

describe("staff invitations", () => {
  it("lets one person in, once", async () => {
    await db.insert(user).values({ id: "late", name: "Late", email: "late@example.com" });
    const { token } = await createInvite("Me");
    expect(await findInvite(token)).toMatchObject({ name: "Me" });
    const tries = await Promise.allSettled([acceptInvite(token, "me"), acceptInvite(token, "late")]);
    expect(tries.filter((t) => t.status === "fulfilled")).toHaveLength(1);
    expect([await roleOf("me"), await roleOf("late")].sort()).toEqual(["customer", "staff"]);
    expect(await findInvite(token)).toBeNull();
  });

  it("does not work when it is too old or made up", async () => {
    const { token } = await createInvite("Me");
    await db.update(staffInvites).set({ expiresAt: new Date(Date.now() - 1000) });
    await expect(acceptInvite(token, "me")).rejects.toThrow("too old");
    await expect(acceptInvite("nonsense", "me")).rejects.toThrow("already used");
    expect(await roleOf("me")).toBe("customer");
  });

  it("neither changes nor removes the owner, and is not used up by them", async () => {
    const { token } = await createInvite("Me");
    await expect(acceptInvite(token, "boss")).rejects.toThrow("already");
    expect(await findInvite(token)).not.toBeNull();
    expect(await removeStaff("boss")).toBeNull();
    expect(await roleOf("boss")).toBe("admin");
    await acceptInvite(token, "me");
    expect(await removeStaff("me")).toEqual({ name: "Me" });
    expect(await roleOf("me")).toBe("customer");
  });
});

describe("expenses", () => {
  it("count from the day they were paid, within the period", async () => {
    me.role = "admin";
    const add = (more: object) => ownerActions.addExpense({}, form({ category: "rent", amount: 1000, spentOn: today(), note: "", ...more }));
    expect((await add({})).ok).toBe(true);
    expect((await add({ category: "transport", amount: 300, spentOn: daysAgo(6) })).ok).toBe(true);
    expect((await add({ amount: 5000, spentOn: daysAgo(7) })).ok).toBe(true);
    expect(await expenseTotal("7")).toBe(1300);
    expect(await expenseTotal("30")).toBe(6300);
    const r = await expenseReport("7");
    expect(r.total).toBe(1300);
    expect(r.byCategory.filter((c) => c.total)).toEqual([{ slot: 1, name: "Rent", total: 1000 }, { slot: 3, name: "Transport", total: 300 }]);
    await ownerActions.deleteExpense(r.list[0].id);
    expect(await expenseTotal("7")).toBe(300);
  });

  it("refuses a day to come, nothing at all and unknown kinds", async () => {
    me.role = "admin";
    for (const wrong of [{ spentOn: daysAgo(-1) }, { spentOn: "" }, { amount: 0 }, { amount: "" }, { amount: 1.5 }, { category: "holiday" }])
      expect((await ownerActions.addExpense({}, form({ category: "rent", amount: 1000, spentOn: today(), note: "", ...wrong }))).error).toBeTruthy();
    expect(await db.select().from(expenses)).toHaveLength(0);
  });
});

describe("suppliers", () => {
  it("adds up purchases, debts, stock and sales without mixing suppliers", async () => {
    me.role = "admin";
    const [a, b] = await db.insert(suppliers).values([{ name: "Achieng" }, { name: "Baraka" }]).returning();
    const buy = (more: object) => ownerActions.addPurchase({}, form({ supplierId: a.id, boughtOn: today(), what: "Bale", pieces: 10, amount: 5000, paid: "", ...more }));
    expect((await buy({})).ok).toBe(true);
    expect((await buy({ amount: 3000, paid: 1000, pieces: "" })).ok).toBe(true);
    expect((await buy({ supplierId: b.id, amount: 800, paid: 0 })).ok).toBe(true);
    expect((await buy({ paid: 6000 })).error).toContain("more than it cost");
    const one = await makeProduct({ price: 1000, cost: 400, stock: 3, sizes: ["S", "M"], supplierId: a.id });
    await makeProduct({ stock: 4, supplierId: a.id });
    const none = await makeProduct({ stock: 9 });
    await recordInPersonSale({ id: randomUUID(), method: "cash", receipt: "", name: "", phone: "", notes: "", soldAt: null, lines: [{ variantId: one.variant.id, price: 900, quantity: 2 }, { variantId: none.variant.id, price: 100, quantity: 1 }] }, "boss");
    const [first, second] = await supplierReport();
    expect(first).toMatchObject({ name: "Achieng", bought: 8000, owed: 2000, products: 2, inStock: 8, sold: 2, sales: 1800, profit: 1000, noCost: 0 });
    expect(second).toMatchObject({ name: "Baraka", bought: 800, owed: 800, products: 0, inStock: 0, sold: 0, profit: null });
    expect(await supplierReport(b.id)).toEqual([second]);
  });

  it("never takes more than is owed, even when it is sent twice", async () => {
    me.role = "admin";
    const [s] = await db.insert(suppliers).values({ name: "Achieng" }).returning();
    const [p] = await db.insert(purchases).values({ supplierId: s.id, boughtOn: today(), what: "Bale", amount: 1000, paid: 400 }).returning();
    const results = await Promise.all([1, 2].map(() => ownerActions.payPurchase({}, form({ purchaseId: p.id, pay: 600 }))));
    expect(results.filter((r) => r.ok)).toHaveLength(1);
    expect((await supplierReport())[0].owed).toBe(0);
  });

  it("are saved from the product page and never shown in the shop", async () => {
    me.role = "admin";
    const [s] = await db.insert(suppliers).values({ name: "Achieng" }).returning();
    const { product, variant } = await makeProduct({ stock: 2 });
    const save = adminActions.saveProduct({}, form({
      id: product.id, name: product.name, description: "", brand: "", categoryId: product.categoryId, department: "men", condition: "good", price: 1000, compareAtPrice: "", cost: "", supplierId: s.id,
      images: "[]", colourImages: "{}", active: "on", variants: JSON.stringify([{ id: variant.id, size: "M", colour: "", stock: 2, was: 2 }]),
    }));
    await expect(save).rejects.toThrow("REDIRECT /admin/products?saved=1");
    expect((await db.select().from(products))[0].supplierId).toBe(s.id);
    expect((await db.select().from(variants))[0].stock).toBe(2);
    expect(JSON.stringify(await getProduct(product.slug))).not.toMatch(/supplier/i);
  });
});
