import { beforeEach, describe, expect, it } from "vitest";
import { db } from "@/db";
import { variants } from "@/db/schema";
import { everythingInStock, filterOptions, getCategories, newArrivals, parseFilters, recommend, reviewState, searchProducts } from "@/lib/catalogue";
import { placeOrder, recordPaymentSuccess } from "@/lib/orders";
import { eq } from "drizzle-orm";
import { user } from "@/db/schema";
import { details, makeCart, makePayment, makeProduct, reset } from "./helpers";

const names = async (params: Record<string, string | string[]>, category?: string) =>
  (await searchProducts(parseFilters(params, category ?? null))).items.map((i) => i.name);

beforeEach(async () => { await reset(); });

describe("search, filters and sorting", () => {
  beforeEach(async () => {
    await makeProduct({ name: "Denim Jacket", price: 2500, sizes: ["M", "L"] });
    await makeProduct({ name: "Wool Coat", price: 5500, compareAtPrice: 7000, sizes: ["L"], condition: "excellent" });
    await makeProduct({ name: "Pleated Skirt", price: 1600, category: "Skirts", department: "women", sizes: ["S"] });
    await makeProduct({ name: "Beanie", price: 800, category: "Hats", department: "unisex", stock: 0 });
  });

  it("finds plurals and category names, and treats wildcards as plain text", async () => {
    expect(await names({ q: "denim jackets" })).toEqual(["Denim Jacket"]);
    expect(await names({ q: "hats" })).toEqual(["Beanie"]);
    expect(await names({ q: "%" })).toEqual([]);
  });
  it("filters by size in stock, price, sale, condition and category", async () => {
    expect((await names({ size: "L" })).sort()).toEqual(["Denim Jacket", "Wool Coat"]);
    expect(await names({ size: "M", max: "3000" })).toEqual(["Denim Jacket"]);
    expect(await names({ sale: "1" })).toEqual(["Wool Coat"]);
    expect(await names({ stock: "out" })).toEqual(["Beanie"]);
    expect((await names({ stock: "in" })).length).toBe(3);
    expect((await filterOptions(null)).availability).toEqual({ in: 3, out: 1 });
    expect(await names({ condition: "excellent" })).toEqual(["Wool Coat"]);
    expect(await names({}, "skirts")).toEqual(["Pleated Skirt"]);
  });
  it("includes unisex pieces for women, and lists sold-out pieces last", async () => {
    expect(await names({ department: "women" })).toEqual(["Pleated Skirt", "Beanie"]);
    expect(await names({ sort: "price-low" })).toEqual(["Pleated Skirt", "Denim Jacket", "Wool Coat", "Beanie"]);
  });
  it("reports stock and counts correctly outside of search", async () => {
    const arrivals = await newArrivals(10);
    expect(arrivals).toHaveLength(3);
    expect(arrivals.find((p) => p.name === "Denim Jacket")).toMatchObject({ stock: 2, sizes: ["L", "M"] });
    expect((await getCategories()).find((c) => c.slug === "jackets")?.count).toBe(2);
  });
  it("lists every product on one page, with only the colours that are in stock", async () => {
    for (let i = 0; i < 30; i++) await makeProduct();
    const { items, pages } = await searchProducts(parseFilters({}));
    expect([items.length, pages]).toEqual([34, 1]);
    const { product, variant } = await makeProduct({ name: "Two Tone" });
    await db.update(variants).set({ colour: "Navy" }).where(eq(variants.id, variant.id));
    await db.insert(variants).values({ productId: product.id, size: "M", colour: "White", sku: "gone", stock: 0 });
    expect((await everythingInStock()).find((p) => p.name === "Two Tone")).toMatchObject({ colours: ["Navy"] });
  });
  it("ignores nonsense in the address", () => {
    expect(parseFilters({ sort: "constructor", department: "toString", min: "-5", page: "x" })).toMatchObject({ sort: "newest", department: [], min: null, page: 1 });
  });
});

it("recommends what was bought together first, and never the item itself or sold-out pieces", async () => {
  const seed = await makeProduct({ name: "Seed", stock: 5 });
  await makeProduct({ name: "Similar" });
  await makeProduct({ name: "Gone", stock: 0 });
  const partner = await makeProduct({ name: "Partner", category: "Hats", department: "women", price: 9000, stock: 9 });
  for (let i = 0; i < 2; i++) {
    const order = await placeOrder(await makeCart([seed.variant.id, partner.variant.id]), null, details);
    await recordPaymentSuccess(await makePayment(order.id, order.total), order.total, "R");
  }
  expect((await recommend([seed.product.id], 5)).map((p) => p.name)).toEqual(["Partner", "Similar"]);
});

it("lets only paying customers review", async () => {
  await db.insert(user).values({ id: "u1", name: "U", email: "u@example.com" });
  const { product, variant } = await makeProduct();
  expect(await reviewState("u1", product.id)).toBe("not-bought");
  const order = await placeOrder(await makeCart([variant.id]), "u1", details);
  expect(await reviewState("u1", product.id)).toBe("not-bought");
  await recordPaymentSuccess(await makePayment(order.id, order.total), order.total, "R");
  expect(await reviewState("u1", product.id)).toBe("can-review");
  expect((await db.select().from(variants).where(eq(variants.id, variant.id)))[0].stock).toBe(0);
});
