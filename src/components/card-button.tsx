"use client";

import { useActionState } from "react";
import { addToCart } from "@/actions/cart";
import { Counter } from "./counter";
import { CartIcon } from "./icons";
import { ProductLink } from "./product-link";

export type CardLine = { variantId: number; quantity: number; stock: number; size: string; colour: string };

/** The green button on a product card. Once a piece is in the cart it becomes a counter with minus and plus. */
export function CardButton({ variantId, href, name, stock, lines }: { variantId: number | null; href: string; name: string; stock: number; lines: CardLine[] }) {
  const [state, dispatch, pending] = useActionState(addToCart, {});
  if (lines.length) {
    return (
      <div className="grid gap-2">
        {lines.map((l) => <Counter key={l.variantId} variantId={l.variantId} name={name} quantity={l.quantity} stock={l.stock} option={variantId ? undefined : [l.size, l.colour].filter((o) => o && o !== "One size").join(", ")} />)}
      </div>
    );
  }
  if (!stock) return <p className="pressed grid min-h-11 place-items-center rounded-md font-bold text-muted">Sold out</p>;
  if (!variantId) return <ProductLink href={href} aria-label={`Choose options for ${name}`} className="btn btn-buy btn-small w-full px-1!"><CartIcon className="max-sm:hidden" /> Choose options</ProductLink>;
  return (
    <form action={dispatch}>
      <input type="hidden" name="variantId" value={variantId} />
      <button className="btn btn-buy btn-small w-full px-1!" disabled={pending} aria-label={`Add ${name} to cart`}><CartIcon /> {pending ? "Adding…" : "Add to cart"}</button>
      {state.error ? <p role="alert" className="mt-2 text-sm text-red">{state.error}</p> : null}
    </form>
  );
}
