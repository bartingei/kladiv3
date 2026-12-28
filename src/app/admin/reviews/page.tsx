import { desc, eq, sql } from "drizzle-orm";
import type { Metadata } from "next";
import { moderateReview } from "@/actions/admin";
import { Stars } from "@/components/icons";
import { db } from "@/db";
import { products, reviews, user } from "@/db/schema";
import { formatDate } from "@/lib/format";
import { requireAdmin } from "@/lib/session";

export const metadata: Metadata = { title: "Reviews" };
const labels = { pending: "Waiting", published: "Shown", hidden: "Hidden" };

export default async function ReviewsPage() {
  await requireAdmin();
  const list = await db.select({ id: reviews.id, rating: reviews.rating, body: reviews.body, status: reviews.status, at: reviews.createdAt, product: products.name, name: user.name })
    .from(reviews).innerJoin(products, eq(products.id, reviews.productId)).innerJoin(user, eq(user.id, reviews.userId))
    .orderBy(sql`${reviews.status} = 'pending' desc`, desc(reviews.id)).limit(200);
  return (
    <>
      <h1 className="text-4xl">Reviews</h1>
      <ul className="mt-5 grid gap-3">{list.map((r) => (
        <li key={r.id} className="panel"><p className="flex flex-wrap items-center gap-3"><Stars value={r.rating} /><strong>{r.product}</strong><span className="text-muted">{r.name}, {formatDate(r.at)}. {labels[r.status]}</span></p><p className="my-2 whitespace-pre-line">{r.body}</p>
          <div className="flex gap-3">{r.status !== "published" ? <form action={moderateReview.bind(null, r.id, "published")}><button className="btn btn-buy btn-small">Show in shop</button></form> : null}{r.status !== "hidden" ? <form action={moderateReview.bind(null, r.id, "hidden")}><button className="btn btn-line btn-small">Hide</button></form> : null}</div></li>
      ))}</ul>
      {list.length ? null : <p>No reviews yet. Customers can review a piece once they have bought it.</p>}
    </>
  );
}
