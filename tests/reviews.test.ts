import { eq } from "drizzle-orm";
import { beforeEach, expect, it } from "vitest";
import { db } from "@/db";
import { comments, orders, products, reviews, user } from "@/db/schema";
import { changeOrderStatus, placeOrder, recordPaymentSuccess } from "@/lib/orders";
import { addComment, deleteComment, deleteReview, orderFeedback, ordersToRate, productFeedback, rateOrder, recalculateRating, saveReview } from "@/lib/reviews";
import { details, makeCart, makePayment, makeProduct, reset } from "./helpers";

beforeEach(async () => {
  await reset();
  await db.insert(user).values([
    { id: "u1", name: "Amina Test", email: "a@example.com" }, { id: "u2", name: "Brian Test", email: "b@example.com" }, { id: "boss", name: "Boss", email: "c@example.com", role: "admin" },
  ]);
});
const publish = async (productId: number) => {
  await db.update(reviews).set({ status: "published" });
  await db.update(comments).set({ status: "published" });
  await recalculateRating(productId);
};
const rating = async (id: number) => (await db.select({ average: products.ratingAverage, count: products.ratingCount }).from(products).where(eq(products.id, id)))[0];

it("lets anyone with an account review, and marks who paid for the piece", async () => {
  const { product, variant } = await makeProduct();
  await saveReview("u1", { productId: product.id, rating: 5, body: "Lovely" });
  await saveReview("u2", { productId: product.id, rating: 2, body: "Too small" });
  const order = await placeOrder(await makeCart([variant.id]), "u1", details);
  expect((await productFeedback(product.id, "u1")).reviews).toMatchObject([{ name: "Amina", mine: true, bought: false, status: "pending" }]);
  await recordPaymentSuccess(await makePayment(order.id, order.total), order.total, "R");
  expect((await productFeedback(product.id, null)).reviews).toEqual([]);
  await publish(product.id);
  const shown = await productFeedback(product.id, null);
  expect(shown.reviews.map((r) => [r.name, r.bought]).sort()).toEqual([["Amina", true], ["Brian", false]]);
  expect(shown.spread.map((s) => s.count)).toEqual([1, 0, 0, 1, 0]);
  expect(JSON.stringify(shown)).not.toMatch(/u1|Test|example\.com/);
  expect(await rating(product.id)).toEqual({ average: 3.5, count: 2 });
});

it("keeps one review per person, checks a changed one again, and only lets the writer delete it", async () => {
  const { product } = await makeProduct();
  await saveReview("u1", { productId: product.id, rating: 5, body: "Lovely" });
  await publish(product.id);
  await saveReview("u1", { productId: product.id, rating: 1, body: "It tore" });
  expect(await db.select().from(reviews)).toMatchObject([{ rating: 1, body: "It tore", status: "pending" }]);
  expect(await rating(product.id)).toEqual({ average: 0, count: 0 });
  await publish(product.id);
  const [{ id }] = await db.select().from(reviews);
  await deleteReview("u2", id);
  expect(await rating(product.id)).toEqual({ average: 1, count: 1 });
  await deleteReview("u1", id);
  expect(await rating(product.id)).toEqual({ average: 0, count: 0 });
});

it("puts replies under reviews and comments, and refuses replies to anything that is not shown", async () => {
  const { product } = await makeProduct();
  const other = await makeProduct();
  await saveReview("u1", { productId: product.id, rating: 4, body: "Good" });
  await addComment("u2", { productId: product.id, body: "Is it lined?" }, "pending");
  const [review] = await db.select().from(reviews);
  const [question] = await db.select().from(comments);
  await expect(addComment("u2", { productId: product.id, reviewId: review.id, body: "Same" }, "pending")).rejects.toThrow("no longer reply");
  await expect(addComment("u1", { productId: product.id, parentId: question.id, body: "Yes" }, "pending")).rejects.toThrow("no longer reply");
  await publish(product.id);
  await expect(addComment("u1", { productId: other.product.id, parentId: question.id, body: "Yes" }, "pending")).rejects.toThrow("no longer reply");
  await addComment("boss", { productId: product.id, parentId: question.id, body: "Yes, it is" }, "published");
  await addComment("u2", { productId: product.id, reviewId: review.id, body: "Same" }, "pending");
  const seen = await productFeedback(product.id, null);
  expect(seen.comments).toMatchObject([{ body: "Is it lined?", replies: [{ body: "Yes, it is", byShop: true }] }]);
  expect(seen.reviews[0].replies).toEqual([]);
  expect((await productFeedback(product.id, "u2")).reviews[0].replies).toMatchObject([{ body: "Same", status: "pending" }]);
  const answer = seen.comments[0].replies[0].id;
  await expect(addComment("u1", { productId: product.id, parentId: answer, body: "Thanks" }, "pending")).rejects.toThrow("no longer reply");
  await deleteComment("u1", question.id);
  expect(await db.select().from(comments)).toHaveLength(3);
  await deleteComment("u2", question.id);
  expect(await db.select().from(comments)).toMatchObject([{ body: "Same" }]);
});

it("asks for a rating of a delivered order, guests included, and only then", async () => {
  const { product, variant } = await makeProduct({ stock: 2 });
  const guest = await placeOrder(await makeCart([variant.id]), null, { ...details, email: "A@example.com" });
  const order = await placeOrder(await makeCart([variant.id]), "u1", details);
  for (const o of [guest, order]) await recordPaymentSuccess(await makePayment(o.id, o.total), o.total, "R");
  await changeOrderStatus(guest.id, "packed", "boss");
  await expect(rateOrder(guest.token, 5, "")).rejects.toThrow("once it is delivered");
  expect(await orderFeedback(guest.id)).toBeNull();
  expect(await ordersToRate("u1")).toEqual([]);
  for (const o of [guest, order]) await db.update(orders).set({ status: "packed" }).where(eq(orders.id, o.id));
  for (const o of [guest, order]) await changeOrderStatus(o.id, "delivered", "boss");
  expect(await ordersToRate("u1")).toMatchObject([{ token: order.token }]);
  expect(await orderFeedback(guest.id)).toMatchObject({ given: null, pieces: [{ slug: product.slug }] });
  await rateOrder(guest.token, 2, "Late");
  await rateOrder(guest.token, 4, "Late, but nice");
  await rateOrder(order.token, 5, "");
  expect((await orderFeedback(guest.id))?.given).toMatchObject({ rating: 4, body: "Late, but nice" });
  expect(await ordersToRate("u1")).toEqual([]);
  await expect(rateOrder("nope", 5, "")).rejects.toThrow();
});

it("counts a guest order as bought only once the address is confirmed", async () => {
  const { product, variant } = await makeProduct();
  const order = await placeOrder(await makeCart([variant.id]), null, { ...details, email: "B@example.com" });
  await recordPaymentSuccess(await makePayment(order.id, order.total), order.total, "R");
  await saveReview("u2", { productId: product.id, rating: 5, body: "Great" });
  const bought = async () => (await productFeedback(product.id, "u2")).reviews[0].bought;
  expect(await bought()).toBe(false);
  await db.update(user).set({ emailVerified: true }).where(eq(user.id, "u2"));
  expect(await bought()).toBe(true);
});
