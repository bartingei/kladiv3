"use client";

import Link from "next/link";
import { useActionState } from "react";
import { addToCart, setQuantity } from "@/actions/cart";
import type { FormState } from "@/lib/errors";
import { CartIcon, MinusIcon, PlusIcon } from "./icons";

const step = "grid size-11 place-items-center text-xl transition-colors hover:bg-ink/15 disabled:opacity-50";

/** The green button on a product card. Once the piece is in the cart it becomes a minus and plus, as on the original site. */
export function CardButton({ variantId, slug, name, stock, quantity }: { variantId: number | null; slug: string; name: string; stock: number; quantity: number }) {
  const [state, dispatch, pending] = useActionState<FormState, FormData>((old, form) => (form.has("quantity") ? setQuantity(old, form) : addToCart(old, form)), {});
  if (!stock) return <p className="grid min-h-11 place-items-center rounded-md pressed font-bold uppercase text-muted">Sold out</p>;
  if (!variantId) return <Link href={`/product/${slug}`} aria-label={`Choose a size of ${name}`} className="btn btn-buy btn-small w-full"><CartIcon /> Choose size</Link>;
  return (
    <form action={dispatch}>
      <input type="hidden" name="variantId" value={variantId} />
      {quantity ? (
        <div className="flex items-center justify-between overflow-hidden rounded-md bg-green shadow-soft font-bold text-white">
          <button className={step} name="quantity" value={quantity - 1} disabled={pending} aria-label={`One less ${name}`}><MinusIcon size={13} /></button>
          <span className="flex items-center gap-1.5" aria-live="polite"><CartIcon /> {quantity}<span className="sr-only"> in your cart</span></span>
          <button className={step} name="quantity" value={quantity + 1} disabled={pending || quantity >= stock} aria-label={`One more ${name}`}><PlusIcon size={13} /></button>
        </div>
      ) : <button className="btn btn-buy btn-small w-full" disabled={pending} aria-label={`Add ${name} to cart`}><CartIcon /> {pending ? "Adding…" : "Add to cart"}</button>}
      {state.error ? <p role="alert" className="mt-2 text-sm text-red">{state.error}</p> : null}
    </form>
  );
}
