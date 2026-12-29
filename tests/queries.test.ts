import { asc, eq, inArray } from "drizzle-orm";
import { Client } from "pg";
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { db, pool } from "@/db";
import { stockMovements, user, variants, wishlistItems } from "@/db/schema";
import { loadCart } from "@/lib/cart";
import { everythingInStock, filterOptions, parseFilters, recommend, searchProducts, wishedProducts } from "@/lib/catalogue";
import { changeOrderStatus, placeOrder } from "@/lib/orders";
import { details, makeCart, makeProduct, reset } from "./helpers";

/** How many times the database is asked something while `work` runs. */
async function count(work: () => Promise<unknown>) {
  const spy = vi.spyOn(Client.prototype, "query");
  try {
    await work();
    return spy.mock.calls.length;
  } finally {
    spy.mockRestore();
  }
}
const add = async (n: number) => { const made = []; for (let i = 0; i < n; i++) made.push(await makeProduct({ sizes: ["S", "M"], stock: 5 })); return made; };

beforeEach(reset);
afterAll(() => pool.end());

describe("the number of queries stays the same, however many products there are", () => {
  it("for every list of products", async () => {
    await db.insert(user).values({ id: "u1", name: "Ann", email: "ann@example.com" });
    const wish = (made: Awaited<ReturnType<typeof add>>) => db.insert(wishlistItems).values(made.map((m) => ({ userId: "u1", productId: m.product.id })));
    const few = await add(2);
    await wish(few);
    const lists = {
      home: () => everythingInStock(), shop: () => searchProducts(parseFilters({})), filters: () => filterOptions(null),
      wishList: () => wishedProducts("u1"), suggestions: () => recommend([few[0].product.id], 10),
    };
    const measure = async () => { const out: Record<string, number> = {}; for (const [name, list] of Object.entries(lists)) out[name] = await count(list); return out; };
    const before = await measure();
    await wish(await add(12));
    expect(await measure()).toEqual(before);
    expect(before).toEqual({ home: 1, shop: 2, filters: 2, wishList: 1, suggestions: 1 });
  });

  it("for the cart, for placing an order and for cancelling it", async () => {
    const cost = async (n: number) => {
      const ids = (await add(n)).map((m) => m.variant.id);
      const cart = await makeCart(ids);
      const reading = await count(() => loadCart(cart));
      let order!: Awaited<ReturnType<typeof placeOrder>>;
      const placing = await count(async () => { order = await placeOrder(cart, null, details); });
      const stock = () => db.select({ stock: variants.stock }).from(variants).where(inArray(variants.id, ids)).orderBy(asc(variants.id));
      expect((await stock()).map((v) => v.stock)).toEqual(ids.map(() => 4));
      const cancelling = await count(() => changeOrderStatus(order.id, "cancelled", "admin"));
      expect((await stock()).map((v) => v.stock)).toEqual(ids.map(() => 5));
      expect(await db.select().from(stockMovements).where(eq(stockMovements.orderId, order.id))).toHaveLength(2 * n);
      return { reading, placing, cancelling };
    };
    expect(await cost(12)).toEqual(await cost(2));
  });
});
