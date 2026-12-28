"use client";

import { useActionState } from "react";
import { setQuantity } from "@/actions/cart";
import { CartIcon, MinusIcon, PlusIcon, TrashIcon } from "./icons";

const step = "grid size-11 place-items-center transition-colors hover:bg-ink/15 disabled:opacity-50";

/** Minus, how many are in the cart, and plus. Going below one takes the piece out. */
export function Counter({ variantId, name, quantity, stock, option }: { variantId: number; name: string; quantity: number; stock: number; option?: string }) {
  const [state, dispatch, pending] = useActionState(setQuantity, {});
  return (
    <form action={dispatch}>
      <input type="hidden" name="variantId" value={variantId} />
      <div className="flex items-center justify-between overflow-hidden rounded-md bg-green font-bold text-white shadow-soft">
        <button className={step} name="quantity" value={quantity - 1} disabled={pending} aria-label={`One less ${name}`}>{quantity > 1 ? <MinusIcon size={13} /> : <TrashIcon size={14} />}</button>
        <span className="flex items-center gap-1.5 tabular-nums" aria-live="polite"><CartIcon /> {quantity}<span className="sr-only"> in your cart</span>{option ? <span className="text-sm font-medium">{option}</span> : null}</span>
        <button className={step} name="quantity" value={quantity + 1} disabled={pending || quantity >= stock} aria-label={`One more ${name}`}><PlusIcon size={13} /></button>
      </div>
      {state.error ? <p role="alert" className="mt-2 text-sm text-red">{state.error}</p> : null}
    </form>
  );
}
