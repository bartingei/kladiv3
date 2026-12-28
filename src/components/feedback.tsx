import Link from "next/link";
import type { ReactNode } from "react";
import { removeOwn, submitComment, submitOrderRating, submitReview } from "@/actions/customer";
import { shop } from "@/config/shop";
import { formatDate } from "@/lib/format";
import type { orderFeedback, ProductFeedback } from "@/lib/reviews";
import { ActionForm } from "./form";
import { CheckIcon, StarPicker, Stars } from "./icons";

type Comment = ProductFeedback["comments"][number]["replies"][number];
type Entry = Pick<Comment, "name" | "byShop" | "mine" | "status" | "createdAt">;

/** Who wrote it and when. Anything by an admin says it comes from the shop. */
function Byline({ entry, children }: { entry: Entry; children?: ReactNode }) {
  return (
    <p className="flex flex-wrap items-center gap-x-2 text-sm text-muted">
      <strong className="text-ink">{entry.byShop ? shop.name : entry.name}</strong>
      {entry.byShop ? <span className="font-bold text-gold-dark">The shop</span> : null}
      {children}
      <span>{formatDate(entry.createdAt)}</span>
      {entry.status !== "published" ? <span className="font-bold text-gold-dark">{entry.status === "pending" ? "Waiting for the shop to check it. Only you can see it." : "Not shown in the shop. Only you can see it."}</span> : null}
    </p>
  );
}

export function CommentForm({ productId, reviewId, parentId, label, submit }: { productId: number; reviewId?: number; parentId?: number; label: string; submit: string }) {
  return (
    <ActionForm action={submitComment} submit={submit} buttonClass="btn btn-line justify-self-start" className="grid gap-3" resetOnSuccess>
      <input type="hidden" name="productId" value={productId} />
      {reviewId ? <input type="hidden" name="reviewId" value={reviewId} /> : null}
      {parentId ? <input type="hidden" name="parentId" value={parentId} /> : null}
      <label className="label">{label}<textarea name="body" required maxLength={1000} className="field mt-1" /></label>
    </ActionForm>
  );
}

const DeleteOwn = ({ kind, id }: { kind: "review" | "comment"; id: number }) => (
  <form action={removeOwn.bind(null, kind, id)}><button className="link min-h-11 text-sm">Delete my {kind}</button></form>
);

function Replies({ replies, canReply, productId, reviewId, parentId }: { replies: Comment[]; canReply: boolean; productId: number; reviewId?: number; parentId?: number }) {
  return (
    <>
      {replies.length ? (
        <ul className="mt-4 grid gap-4 border-l-2 border-gold-dark pl-4">
          {replies.map((r) => <li key={r.id}><Byline entry={r} /><p className="mt-1 whitespace-pre-line wrap-anywhere">{r.body}</p>{r.mine ? <DeleteOwn kind="comment" id={r.id} /> : null}</li>)}
        </ul>
      ) : null}
      {canReply ? <details className="mt-2"><summary className="link inline-flex min-h-11 items-center text-sm">Reply</summary><CommentForm productId={productId} reviewId={reviewId} parentId={parentId} label="Your reply" submit="Send reply" /></details> : null}
    </>
  );
}

function ReviewForm({ productId, review }: { productId: number; review?: { rating: number; body: string } }) {
  return (
    <ActionForm action={submitReview} submit={review ? "Save my review" : "Send review"} buttonClass="btn btn-line justify-self-start" className="grid gap-3">
      <input type="hidden" name="productId" value={productId} />
      <StarPicker name="rating" value={review?.rating} />
      <label className="label">Your review<textarea name="body" required maxLength={2000} defaultValue={review?.body} className="field mt-1" /></label>
    </ActionForm>
  );
}

export function Feedback({ product, feedback, user }: {
  product: { id: number; slug: string; ratingAverage: number; ratingCount: number }; feedback: ProductFeedback; user: { id: string } | null;
}) {
  const { reviews, comments, spread } = feedback;
  const mine = reviews.find((r) => r.mine);
  const login = (what: string, anchor: string) => (
    <p><Link className="btn btn-line" href={`/login?next=${encodeURIComponent(`/product/${product.slug}#${anchor}`)}`}>Login to {what}</Link></p>
  );
  return (
    <>
      <section id="reviews" className="wrap mt-12 grid items-start gap-6 lg:grid-cols-[1fr_1.4fr]" aria-labelledby="reviews-title">
        <div className="grid gap-5">
          <h2 id="reviews-title">Reviews</h2>
          {product.ratingCount ? (
            <div>
              <p className="flex items-center gap-3"><span className="text-3xl font-bold">{product.ratingAverage.toFixed(1)}</span><Stars value={product.ratingAverage} size={20} /><span className="text-muted">{product.ratingCount} {product.ratingCount === 1 ? "review" : "reviews"}</span></p>
              <ul className="mt-3 grid max-w-sm gap-1.5 text-sm">
                {spread.map(({ stars, count }) => (
                  <li key={stars} className="grid grid-cols-[3.75rem_1fr_2rem] items-center gap-2">
                    <span>{stars} {stars === 1 ? "star" : "stars"}</span>
                    <span className="pressed h-2.5 overflow-hidden rounded-full"><span className="block h-full rounded-full bg-gold" style={{ width: `${(count / product.ratingCount) * 100}%` }} /></span>
                    <span className="text-right tabular-nums">{count}</span>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
          {!user ? login("leave a review", "reviews") : mine ? (
            <details><summary className="link inline-flex min-h-11 items-center">Change or delete my review</summary><ReviewForm productId={product.id} review={mine} /><DeleteOwn kind="review" id={mine.id} /></details>
          ) : <ReviewForm productId={product.id} />}
        </div>
        {reviews.length ? (
          <ul className="grid gap-5">
            {reviews.map((r) => (
              <li key={r.id} className="panel">
                <Stars value={r.rating} />
                <Byline entry={r}>{r.bought ? <span className="inline-flex items-center gap-1 font-bold text-green-dark"><CheckIcon size={12} /> Bought this</span> : null}</Byline>
                <p className="mt-2 whitespace-pre-line wrap-anywhere">{r.body}</p>
                <Replies replies={r.replies} canReply={Boolean(user) && r.status === "published"} productId={product.id} reviewId={r.id} />
              </li>
            ))}
          </ul>
        ) : <p>No reviews yet.</p>}
      </section>

      <section id="comments" className="wrap mt-12 grid items-start gap-6 lg:grid-cols-[1fr_1.4fr]" aria-labelledby="comments-title">
        <div className="grid gap-5">
          <h2 id="comments-title">Comments and questions</h2>
          {user ? <CommentForm productId={product.id} label="Your comment or question" submit="Send comment" /> : login("leave a comment", "comments")}
        </div>
        {comments.length ? (
          <ul className="grid gap-5">
            {comments.map((c) => (
              <li key={c.id} className="panel">
                <Byline entry={c} /><p className="mt-2 whitespace-pre-line wrap-anywhere">{c.body}</p>
                {c.mine ? <DeleteOwn kind="comment" id={c.id} /> : null}
                <Replies replies={c.replies} canReply={Boolean(user) && c.status === "published"} productId={product.id} parentId={c.id} />
              </li>
            ))}
          </ul>
        ) : <p>No comments yet.</p>}
      </section>
    </>
  );
}

/** Asks how a delivered order went. Only the shop sees the answer. */
export function RateOrder({ token, feedback: { given, pieces } }: { token: string; feedback: NonNullable<Awaited<ReturnType<typeof orderFeedback>>> }) {
  const form = (
    <ActionForm action={submitOrderRating} submit={given ? "Save my rating" : "Send rating"} buttonClass="btn btn-line justify-self-start" className="grid gap-3">
      <input type="hidden" name="token" value={token} />
      <StarPicker name="rating" value={given?.rating} />
      <label className="label">Anything we should know? (optional)<textarea name="body" maxLength={2000} defaultValue={given?.body} className="field mt-1" /></label>
    </ActionForm>
  );
  return (
    <section id="rate" className="panel mt-6 grid gap-4" aria-labelledby="rate-title">
      <h2 id="rate-title" className="mb-0!">{given ? "Thank you for your rating" : "How was your order?"}</h2>
      {given ? (
        <div>
          <Stars value={given.rating} size={22} />
          {given.body ? <p className="mt-2 whitespace-pre-line wrap-anywhere">{given.body}</p> : null}
          <details><summary className="link inline-flex min-h-11 items-center">Change my rating</summary>{form}</details>
        </div>
      ) : <><p>Rate the whole experience: ordering, delivery and service. Only the shop sees this.</p>{form}</>}
      {pieces.length ? (
        <div className="border-t border-line pt-4">
          <h3>Review what you bought</h3>
          <p className="text-muted">Reviews show on the page of the piece and need an account.</p>
          <ul className="mt-2">{pieces.map((p) => <li key={p.id}><Link className="link inline-flex min-h-11 items-center" href={`/product/${p.slug}#reviews`}>Review {p.name}</Link></li>)}</ul>
        </div>
      ) : null}
    </section>
  );
}
