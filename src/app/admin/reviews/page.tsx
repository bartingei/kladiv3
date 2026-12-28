import { desc, eq, sql } from "drizzle-orm";
import type { Metadata } from "next";
import Link from "next/link";
import { moderateComment, moderateReview } from "@/actions/admin";
import { CommentForm } from "@/components/feedback";
import { Stars } from "@/components/icons";
import { db } from "@/db";
import { comments, orderRatings, orders, products, reviews, user } from "@/db/schema";
import { formatDate, orderNumber } from "@/lib/format";
import { boughtIt } from "@/lib/reviews";
import { requireAdmin } from "@/lib/session";

export const metadata: Metadata = { title: "Reviews and comments" };
const labels = { pending: "Waiting", published: "Shown", hidden: "Hidden" };

function Decide({ status, set }: { status: keyof typeof labels; set: (status: "published" | "hidden") => () => Promise<void> }) {
  return (
    <div className="flex gap-3">
      {status !== "published" ? <form action={set("published")}><button className="btn btn-buy btn-small">Show in shop</button></form> : null}
      {status !== "hidden" ? <form action={set("hidden")}><button className="btn btn-line btn-small">Hide</button></form> : null}
    </div>
  );
}
const Reply = (target: { productId: number; reviewId?: number; parentId?: number }) => (
  <details className="mt-2"><summary className="link inline-flex min-h-11 items-center">Reply as the shop</summary><CommentForm {...target} label="Your reply" submit="Post reply" /></details>
);

export default async function ReviewsPage() {
  await requireAdmin();
  const [reviewList, commentList, orderList, [overall]] = await Promise.all([
    db.select({ id: reviews.id, productId: reviews.productId, rating: reviews.rating, body: reviews.body, status: reviews.status, at: reviews.createdAt, product: products.name, slug: products.slug, name: user.name, bought: boughtIt })
      .from(reviews).innerJoin(products, eq(products.id, reviews.productId)).innerJoin(user, eq(user.id, reviews.userId))
      .orderBy(sql`${reviews.status} = 'pending' desc`, desc(reviews.id)).limit(200),
    db.select({ id: comments.id, productId: comments.productId, reviewId: comments.reviewId, parentId: comments.parentId, body: comments.body, status: comments.status, at: comments.createdAt, product: products.name, slug: products.slug, name: user.name, 
      answers: sql<string | null>`coalesce((select r.body from ${reviews} r where r.id = ${comments.reviewId}), (select c.body from ${comments} c where c.id = ${comments.parentId}))` })
      .from(comments).innerJoin(products, eq(products.id, comments.productId)).innerJoin(user, eq(user.id, comments.userId))
      .orderBy(sql`${comments.status} = 'pending' desc`, desc(comments.id)).limit(200),
    db.select({ id: orders.id, number: orders.number, name: orders.name, rating: orderRatings.rating, body: orderRatings.body, at: orderRatings.createdAt })
      .from(orderRatings).innerJoin(orders, eq(orders.id, orderRatings.orderId)).orderBy(desc(orderRatings.createdAt)).limit(200),
    db.select({ average: sql<number>`coalesce(avg(${orderRatings.rating}), 0)`.mapWith(Number), count: sql<number>`count(*)`.mapWith(Number) }).from(orderRatings),
  ]);
  return (
    <>
      <h1>Reviews and comments</h1>
      <h2 className="mt-6">Reviews</h2>
      <ul className="mt-4 grid gap-5">{reviewList.map((r) => (
        <li key={r.id} className="panel">
          <p className="flex flex-wrap items-center gap-3"><Stars value={r.rating} /><Link className="link font-bold" href={`/product/${r.slug}#reviews`}>{r.product}</Link><span className="text-muted">{r.name}, {formatDate(r.at)}. {r.bought ? "Bought this" : "Did not buy this here"}. {labels[r.status]}</span></p>
          <p className="my-2 whitespace-pre-line wrap-anywhere">{r.body}</p>
          <Decide status={r.status} set={(status) => moderateReview.bind(null, r.id, status)} />
          {r.status === "published" ? <Reply productId={r.productId} reviewId={r.id} /> : null}
        </li>
      ))}</ul>
      {reviewList.length ? null : <p>No reviews yet.</p>}
      <h2 id="comments" className="mt-10">Comments and questions</h2>
      <ul className="mt-4 grid gap-5">{commentList.map((c) => (
        <li key={c.id} className="panel">
          <p className="flex flex-wrap items-center gap-3"><Link className="link font-bold" href={`/product/${c.slug}#comments`}>{c.product}</Link><span className="text-muted">{c.name}, {formatDate(c.at)}. {labels[c.status]}</span></p>
          {c.answers ? <p className="mt-1 line-clamp-2 text-sm text-muted wrap-anywhere">Reply to: {c.answers}</p> : null}
          <p className="my-2 whitespace-pre-line wrap-anywhere">{c.body}</p>
          <Decide status={c.status} set={(status) => moderateComment.bind(null, c.id, status)} />
          {c.status === "published" && !c.reviewId && !c.parentId ? <Reply productId={c.productId} parentId={c.id} /> : null}
        </li>
      ))}</ul>
      {commentList.length ? null : <p>No comments yet.</p>}
      <h2 id="orders" className="mt-10">Delivered orders</h2>
      <p className="mt-1 text-muted">What customers say about ordering, delivery and service. Only admins see this.</p>
      {overall.count ? <p className="mt-3 flex items-center gap-3"><span className="text-3xl font-bold">{overall.average.toFixed(1)}</span><Stars value={overall.average} size={20} /><span className="text-muted">{overall.count} {overall.count === 1 ? "rating" : "ratings"}</span></p> : <p className="mt-3">No ratings yet.</p>}
      <ul className="mt-4 grid gap-5">{orderList.map((o) => (
        <li key={o.id} className="panel">
          <p className="flex flex-wrap items-center gap-3"><Stars value={o.rating} /><Link className="link font-bold" href={`/admin/orders/${o.id}`}>Order {orderNumber(o.number)}</Link><span className="text-muted">{o.name}, {formatDate(o.at)}</span></p>
          {o.body ? <p className="mt-2 whitespace-pre-line wrap-anywhere">{o.body}</p> : null}
        </li>
      ))}</ul>
    </>
  );
}
