import { and, asc, desc, eq, isNull, notExists, or, sql } from "drizzle-orm";
import { db } from "@/db";
import { comments, orderItems, orderRatings, orders, products, reviews, user } from "@/db/schema";
import { UserError } from "./errors";

/** Whether the writer of a review paid for this product, also as a guest with the address they have confirmed. Those reviews say so. Needs `user` in the query. */
export const boughtIt = sql<boolean>`exists (select 1 from ${orderItems} i join ${orders} o on o.id = i.order_id
  where i.product_id = "reviews"."product_id" and (o.user_id = "user"."id" or ("user"."email_verified" and lower(o.email) = lower("user"."email"))) and o.paid_at is not null and o.status <> 'cancelled')`;
const byShop = sql<boolean>`${user.role} = 'admin'`;
const firstName = (name: string) => name.trim().split(/\s+/)[0];

/** Published reviews and comments of one product, with the visitor's own ones that are not shown to others yet. */
export async function productFeedback(productId: number, userId: string | null) {
  const visible = (table: typeof reviews | typeof comments) => and(eq(table.productId, productId), or(eq(table.status, "published"), userId ? eq(table.userId, userId) : undefined));
  const [allReviews, allComments, counts] = await Promise.all([
    db.select({ id: reviews.id, userId: reviews.userId, rating: reviews.rating, body: reviews.body, status: reviews.status, createdAt: reviews.createdAt, name: user.name, byShop, bought: boughtIt })
      .from(reviews).innerJoin(user, eq(user.id, reviews.userId)).where(visible(reviews))
      .orderBy(sql`${reviews.userId} = ${userId ?? ""} desc`, desc(reviews.createdAt)).limit(100),
    db.select({ id: comments.id, userId: comments.userId, reviewId: comments.reviewId, parentId: comments.parentId, body: comments.body, status: comments.status, createdAt: comments.createdAt, name: user.name, byShop })
      .from(comments).innerJoin(user, eq(user.id, comments.userId)).where(visible(comments)).orderBy(asc(comments.id)).limit(500),
    db.select({ rating: reviews.rating, count: sql<number>`count(*)`.mapWith(Number) }).from(reviews)
      .where(and(eq(reviews.productId, productId), eq(reviews.status, "published"))).groupBy(reviews.rating),
  ]);
  // Account ids stay on the server.
  const clean = <T extends { userId: string; name: string }>({ userId: writer, name, ...rest }: T) => ({ ...rest, name: firstName(name), mine: writer === userId });
  const replies = allComments.map(clean);
  return {
    reviews: allReviews.map((r) => ({ ...clean(r), replies: replies.filter((c) => c.reviewId === r.id) })),
    comments: replies.filter((c) => !c.reviewId && !c.parentId).reverse().map((c) => ({ ...c, replies: replies.filter((r) => r.parentId === c.id) })),
    /** How many published reviews gave 5, 4, 3, 2 and 1 stars. */
    spread: [5, 4, 3, 2, 1].map((stars) => ({ stars, count: counts.find((c) => c.rating === stars)?.count ?? 0 })),
  };
}
export type ProductFeedback = Awaited<ReturnType<typeof productFeedback>>;

export async function recalculateRating(productId: number) {
  const [row] = await db.select({
    average: sql<number>`coalesce(avg(${reviews.rating}), 0)`.mapWith(Number), count: sql<number>`count(*)`.mapWith(Number),
  }).from(reviews).where(and(eq(reviews.productId, productId), eq(reviews.status, "published")));
  await db.update(products).set({ ratingAverage: row.average, ratingCount: row.count }).where(eq(products.id, productId));
}

async function requireProduct(productId: number) {
  const [product] = await db.select({ id: products.id }).from(products).where(and(eq(products.id, productId), eq(products.active, true)));
  if (!product) throw new UserError("This piece is no longer in the shop.");
}

/** Each customer has one review per product. Writing again changes it, and the shop checks it again. */
export async function saveReview(userId: string, { productId, rating, body }: { productId: number; rating: number; body: string }) {
  await requireProduct(productId);
  await db.insert(reviews).values({ productId, userId, rating, body })
    .onConflictDoUpdate({ target: [reviews.productId, reviews.userId], set: { rating, body, status: "pending", createdAt: new Date() } });
  await recalculateRating(productId);
}

export async function deleteReview(userId: string, id: number) {
  const [row] = await db.delete(reviews).where(and(eq(reviews.id, id), eq(reviews.userId, userId))).returning();
  if (row) await recalculateRating(row.productId);
}

export async function addComment(userId: string, input: { productId: number; reviewId?: number; parentId?: number; body: string }, status: "pending" | "published") {
  const { productId, reviewId, parentId, body } = input;
  await requireProduct(productId);
  if (reviewId && parentId) throw new UserError("Reply to one thing at a time.");
  if (reviewId || parentId) {
    const [target] = reviewId
      ? await db.select({ id: reviews.id }).from(reviews).where(and(eq(reviews.id, reviewId), eq(reviews.productId, productId), eq(reviews.status, "published")))
      : await db.select({ id: comments.id }).from(comments).where(and(eq(comments.id, parentId!), eq(comments.productId, productId), eq(comments.status, "published"), isNull(comments.parentId), isNull(comments.reviewId)));
    if (!target) throw new UserError("You can no longer reply to this.");
  }
  await db.insert(comments).values({ productId, userId, reviewId, parentId, body, status });
}

export const deleteComment = (userId: string, id: number) => db.delete(comments).where(and(eq(comments.id, id), eq(comments.userId, userId)));

/* ---------- Rating a delivered order ---------- */

const canRate = and(eq(orders.status, "delivered"), eq(orders.channel, "online"));

/** What the customer said about an order, and which of its pieces are still in the shop to review. Null until it is delivered. */
export async function orderFeedback(orderId: string) {
  const [order] = await db.select({ rating: orderRatings.rating, body: orderRatings.body, at: orderRatings.createdAt }).from(orders)
    .leftJoin(orderRatings, eq(orderRatings.orderId, orders.id)).where(and(eq(orders.id, orderId), canRate));
  if (!order) return null;
  const pieces = await db.selectDistinct({ id: products.id, name: products.name, slug: products.slug }).from(orderItems)
    .innerJoin(products, eq(products.id, orderItems.productId)).where(and(eq(orderItems.orderId, orderId), eq(products.active, true)));
  return { given: order.rating === null ? null : { rating: order.rating, body: order.body ?? "", at: order.at! }, pieces };
}

/** The link of an order is its key, so guests can rate too. Sending it again changes the answer. */
export async function rateOrder(token: string, rating: number, body: string) {
  const [order] = await db.select({ id: orders.id }).from(orders).where(and(eq(orders.token, token), canRate));
  if (!order) throw new UserError("You can rate an order once it is delivered.");
  await db.insert(orderRatings).values({ orderId: order.id, rating, body })
    .onConflictDoUpdate({ target: orderRatings.orderId, set: { rating, body, createdAt: new Date() } });
}

/** The delivered orders this customer has not rated yet, newest first. */
export const ordersToRate = (userId: string) =>
  db.select({ token: orders.token, number: orders.number }).from(orders)
    .where(and(eq(orders.userId, userId), canRate, notExists(db.select({ x: sql`1` }).from(orderRatings).where(eq(orderRatings.orderId, orders.id)))))
    .orderBy(desc(orders.createdAt)).limit(3);
