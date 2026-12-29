import { and, asc, desc, eq, exists, gt, gte, ilike, inArray, isNotNull, lte, ne, notInArray, or, sql, type SQL } from "drizzle-orm";
import { cache } from "react";
import { conditions, departments, type Condition, type Department } from "@/config/shop";
import { db } from "@/db";
import { categories, orderItems, orders, products, variants, wishlistItems } from "@/db/schema";

/** Everything is on one page. This only stops one page from growing without end. */
export const PAGE_SIZE = 500;
export const sorts = {
  newest: "Newest first",
  "price-low": "Price: low to high",
  "price-high": "Price: high to low",
  popular: "Best selling",
  rating: "Best rated",
} as const;
export type Sort = keyof typeof sorts;

export type Filters = {
  q: string; category: string | null; department: Department[]; size: string[]; colour: string[]; condition: Condition[];
  min: number | null; max: number | null; sale: boolean; stock: "in" | "out" | null; sort: Sort; page: number;
};
export type RawParams = Record<string, string | string[] | undefined>;

const list = (value: string | string[] | undefined) => (value === undefined ? [] : [value].flat()).filter(Boolean).slice(0, 20);
const first = (value: string | string[] | undefined) => list(value)[0];
const number = (value: string | string[] | undefined) => {
  const n = Number.parseInt(first(value) ?? "", 10);
  return Number.isFinite(n) && n >= 0 && n < 10_000_000 ? n : null;
};

export function parseFilters(params: RawParams, category: string | null = null): Filters {
  const sort = first(params.sort) ?? "";
  return {
    q: (first(params.q) ?? "").trim().slice(0, 80),
    category: category ?? first(params.category) ?? null,
    department: list(params.department).filter((d): d is Department => Object.hasOwn(departments, d)),
    size: list(params.size),
    colour: list(params.colour),
    condition: list(params.condition).filter((c): c is Condition => Object.hasOwn(conditions, c)),
    min: number(params.min),
    max: number(params.max),
    sale: first(params.sale) === "1",
    stock: params.stock === "in" || params.stock === "out" ? params.stock : null,
    sort: Object.hasOwn(sorts, sort) ? (sort as Sort) : "newest",
    page: Math.min(Math.max(number(params.page) ?? 1, 1), 500),
  };
}

export const activeFilterCount = (f: Filters) =>
  f.department.length + f.size.length + f.colour.length + f.condition.length + (f.min !== null || f.max !== null ? 1 : 0) + (f.sale ? 1 : 0) + (f.stock ? 1 : 0);

/**
 * The sizes, colours and stock of every product, worked out in one pass over the options. Lists join it once (`withOptions`),
 * so no product looks up its own options.
 */
const options = db.select({
  productId: variants.productId,
  stock: sql<number>`sum(${variants.stock})`.as("options_stock"),
  sizes: sql<string[]>`array_agg(distinct ${variants.size}) filter (where ${variants.stock} > 0)`.as("options_sizes"),
  colours: sql<string[]>`array_agg(distinct ${variants.colour} order by ${variants.colour}) filter (where ${variants.stock} > 0 and ${variants.colour} <> '')`.as("options_colours"),
  onlyVariantId: sql<number | null>`case when count(*) filter (where ${variants.stock} > 0) = 1 then min(${variants.id}) filter (where ${variants.stock} > 0) end`.as("options_only"),
}).from(variants).where(eq(variants.archived, false)).groupBy(variants.productId).as("options");
const withOptions = eq(options.productId, products.id);
const inStock = sql<number>`coalesce(${options.stock}, 0)`.mapWith(Number);
/** Pieces sold per product. Postgres leaves this out when the list is not sorted by it. */
const sold = db.select({ productId: orderItems.productId, pieces: sql<number>`sum(${orderItems.quantity})`.as("sold_pieces") })
  .from(orderItems).innerJoin(orders, eq(orders.id, orderItems.orderId)).where(and(isNotNull(orders.paidAt), ne(orders.status, "cancelled"))).groupBy(orderItems.productId).as("sold");
const onSale = sql`${products.compareAtPrice} > ${products.price}`;

const cardFields = {
  id: products.id, slug: products.slug, name: products.name, brand: products.brand, price: products.price,
  compareAtPrice: products.compareAtPrice, images: products.images, colourImages: products.colourImages, department: products.department, condition: products.condition,
  ratingAverage: products.ratingAverage, ratingCount: products.ratingCount, stock: inStock,
  sizes: sql<string[]>`coalesce(${options.sizes}, '{}')`,
  colours: sql<string[]>`coalesce(${options.colours}, '{}')`,
  /** The option to put in the cart straight from the card, when there is only one to choose. */
  onlyVariantId: options.onlyVariantId,
};
export type ProductCard = {
  id: number; slug: string; name: string; brand: string | null; price: number; compareAtPrice: number | null; images: string[]; colourImages: Record<string, string>; department: Department;
  condition: Condition; ratingAverage: number; ratingCount: number; stock: number; sizes: string[]; colours: string[]; onlyVariantId: number | null;
};

function conditionsFor(f: Filters): SQL[] {
  const where: SQL[] = [eq(products.active, true)];
  for (const word of f.q.split(/\s+/).filter(Boolean).slice(0, 6)) {
    // "jackets" should find "jacket".
    const stem = word.length > 3 ? word.replace(/s$/i, "") : word;
    const like = `%${stem.replace(/[\\%_]/g, "\\$&")}%`;
    where.push(or(ilike(products.name, like), ilike(products.brand, like), ilike(products.description, like), ilike(categories.name, like),
      exists(db.select({ x: sql`1` }).from(variants).where(and(eq(variants.productId, products.id), ilike(variants.colour, like)))))!);
  }
  if (f.category) where.push(eq(categories.slug, f.category));
  if (f.department.length) {
    // Unisex pieces belong in the women's and men's lists too.
    const wanted: Department[] = f.department.some((d) => d === "women" || d === "men") ? [...f.department, "unisex"] : f.department;
    where.push(inArray(products.department, wanted));
  }
  if (f.condition.length) where.push(inArray(products.condition, f.condition));
  if (f.min !== null) where.push(gte(products.price, f.min));
  if (f.max !== null) where.push(lte(products.price, f.max));
  if (f.sale) where.push(onSale);
  if (f.stock) where.push(f.stock === "in" ? sql`${inStock} > 0` : sql`${inStock} = 0`);
  if (f.size.length || f.colour.length)
    where.push(exists(db.select({ x: sql`1` }).from(variants).where(and(
      eq(variants.productId, products.id), gt(variants.stock, 0), eq(variants.archived, false),
      f.size.length ? inArray(variants.size, f.size) : undefined,
      f.colour.length ? inArray(variants.colour, f.colour) : undefined,
    ))));
  return where;
}

export async function searchProducts(f: Filters) {
  const where = and(...conditionsFor(f));
  const order = {
    newest: [desc(products.createdAt)],
    "price-low": [asc(products.price)],
    "price-high": [desc(products.price)],
    popular: [sql`coalesce(${sold.pieces}, 0) desc`],
    rating: [desc(products.ratingAverage), desc(products.ratingCount)],
  }[f.sort];
  const [items, [{ total }]] = await Promise.all([
    db.select(cardFields).from(products).innerJoin(categories, eq(categories.id, products.categoryId)).leftJoin(options, withOptions)
      .leftJoin(sold, eq(sold.productId, products.id)).where(where)
      // Sold-out pieces go last, whatever the sort.
      .orderBy(sql`(${inStock} > 0) desc`, ...order, desc(products.id)).limit(PAGE_SIZE).offset((f.page - 1) * PAGE_SIZE),
    db.select({ total: sql<number>`count(*)`.mapWith(Number) }).from(products)
      .innerJoin(categories, eq(categories.id, products.categoryId)).leftJoin(options, withOptions).where(where),
  ]);
  return { items: items as ProductCard[], total, pages: Math.max(1, Math.ceil(total / PAGE_SIZE)) };
}

const sizeOrder = ["XS", "S", "M", "L", "XL", "XXL"];
export const sortSizes = (sizes: string[]) =>
  [...sizes].sort((a, b) => {
    const [x, y] = [sizeOrder.indexOf(a), sizeOrder.indexOf(b)];
    if (x !== -1 || y !== -1) return (x === -1 ? 99 : x) - (y === -1 ? 99 : y);
    return a.localeCompare(b, "en", { numeric: true });
  });

/** Sizes and colours that can be bought now, and how many pieces are in stock or sold out, for the filter list. */
export async function filterOptions(category: string | null) {
  const inCategory = and(eq(products.active, true), category ? eq(categories.slug, category) : undefined);
  const [rows, [availability]] = await Promise.all([
    db.selectDistinct({ size: variants.size, colour: variants.colour }).from(variants)
    .innerJoin(products, eq(products.id, variants.productId)).innerJoin(categories, eq(categories.id, products.categoryId))
    .where(and(eq(products.active, true), eq(variants.archived, false), gt(variants.stock, 0), category ? eq(categories.slug, category) : undefined)),
    db.select({ in: sql<number>`count(*) filter (where ${inStock} > 0)`.mapWith(Number), out: sql<number>`count(*) filter (where ${inStock} = 0)`.mapWith(Number) })
      .from(products).innerJoin(categories, eq(categories.id, products.categoryId)).leftJoin(options, withOptions).where(inCategory),
  ]);
  return {
    availability,
    sizes: sortSizes([...new Set(rows.map((r) => r.size))]),
    colours: [...new Set(rows.map((r) => r.colour).filter(Boolean))].sort(),
  };
}

export const getCategories = cache(async () =>
  db.select({ id: categories.id, slug: categories.slug, name: categories.name,
    count: sql<number>`(select count(*) from ${products} p where p.category_id = "categories"."id" and p.active)`.mapWith(Number),
  }).from(categories).orderBy(asc(categories.position), asc(categories.name)));

const listProducts = (where: SQL | undefined, order: SQL[], limit: number) =>
  db.select(cardFields).from(products).leftJoin(options, withOptions).where(and(eq(products.active, true), sql`${inStock} > 0`, where))
    .orderBy(...order, desc(products.id)).limit(limit) as Promise<ProductCard[]>;

/** Everything that can be bought now, with the featured pieces first. */
export const everythingInStock = () => newArrivals(PAGE_SIZE);
export const newArrivals = (limit: number) => listProducts(undefined, [desc(products.featured), desc(products.createdAt)], limit);

/** Pieces added in the last seven days that can still be bought. */
export async function newThisWeek(limit: number) {
  const recent = sql`${products.createdAt} > now() - interval '7 days'`;
  const [items, [{ total }]] = await Promise.all([
    listProducts(recent, [desc(products.createdAt)], limit),
    db.select({ total: sql<number>`count(*)`.mapWith(Number) }).from(products).leftJoin(options, withOptions).where(and(eq(products.active, true), sql`${inStock} > 0`, recent)),
  ]);
  return { items, total };
}
export const saleProducts = (limit: number) => listProducts(onSale, [desc(sql`${products.compareAtPrice} - ${products.price}`)], limit);
export const productsByIds = (ids: number[]) => (ids.length ? listProducts(inArray(products.id, ids), [], 24) : Promise.resolve([]));

export async function lowestPrice() {
  const [row] = await db.select({ price: sql<number | null>`min(${products.price})` }).from(products).where(eq(products.active, true));
  return row.price;
}

export const getProduct = cache(async (slug: string) => {
  const [row] = await db.select({ product: products, category: categories }).from(products)
    .innerJoin(categories, eq(categories.id, products.categoryId)).where(and(eq(products.slug, slug), eq(products.active, true)));
  if (!row) return null;
  const options = await db.select().from(variants).where(and(eq(variants.productId, row.product.id), eq(variants.archived, false)));
  const order = sortSizes(options.map((o) => o.size));
  options.sort((a, b) => order.indexOf(a.size) - order.indexOf(b.size) || a.colour.localeCompare(b.colour));
  // The buying cost and the supplier stay in the admin.
  return { ...row.product, cost: undefined, costEstimated: undefined, supplierId: undefined, category: row.category, variants: options };
});
export type ProductDetail = NonNullable<Awaited<ReturnType<typeof getProduct>>>;

/**
 * Recommendations: pieces that other customers bought in the same order come first, then pieces that share the
 * category, the department and a similar price. Only things that can be bought now are suggested.
 */
export async function recommend(seedIds: number[], limit: number): Promise<ProductCard[]> {
  if (!seedIds.length) return [];
  const seeds = sql.join(seedIds.map((id) => sql`${id}`), sql`, `);
  // Each score is worked out once for all products and then joined, not looked up again for every product.
  const together = db.$with("together").as(db.select({ id: sql<number>`a.product_id`.as("together_id"), orders: sql<number>`count(distinct a.order_id)`.as("together_orders") })
    .from(sql`${orderItems} b join ${orderItems} a on a.order_id = b.order_id join ${orders} o on o.id = a.order_id and o.paid_at is not null`)
    .where(sql`b.product_id in (${seeds})`).groupBy(sql`a.product_id`));
  const similar = db.$with("similar").as(db.select({
    id: sql<number>`p.id`.as("similar_id"),
    score: sql<number>`max(
      case when s.category_id = p.category_id then 3 else 0 end
      + case when s.department = p.department then 2 when 'unisex' in (s.department, p.department) then 1 else 0 end
      + case when p.price between s.price * 0.6 and s.price * 1.6 then 1 else 0 end)`.as("similar_score"),
  }).from(sql`${products} p cross join ${products} s`).where(sql`s.id in (${seeds})`).groupBy(sql`p.id`));
  return db.with(together, similar).select(cardFields).from(products).leftJoin(options, withOptions)
    .leftJoin(together, eq(together.id, products.id)).leftJoin(similar, eq(similar.id, products.id))
    .where(and(eq(products.active, true), sql`${inStock} > 0`, notInArray(products.id, seedIds)))
    .orderBy(sql`coalesce(${together.orders}, 0) * 4 + coalesce(${similar.score}, 0) desc`, desc(products.createdAt), desc(products.id)).limit(limit) as Promise<ProductCard[]>;
}

/** Sold-out pieces stay on a wish list, marked as sold out. */
export const wishedProducts = (userId: string) =>
  db.select(cardFields).from(wishlistItems).innerJoin(products, eq(products.id, wishlistItems.productId)).leftJoin(options, withOptions)
    .where(and(eq(wishlistItems.userId, userId), eq(products.active, true))).orderBy(desc(wishlistItems.createdAt)) as Promise<ProductCard[]>;
