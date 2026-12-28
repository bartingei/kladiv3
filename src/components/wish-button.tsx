"use client";

import { useOptimistic } from "react";
import { toggleWish } from "@/actions/customer";
import { HeartIcon } from "./icons";

export function WishButton({ productId, slug, name, wished, withLabel = false }: { productId: number; slug: string; name: string; wished: boolean; withLabel?: boolean }) {
  const [on, setOn] = useOptimistic(wished);
  return (
    <form action={async () => { setOn(!on); await toggleWish(productId, slug); }}>
      <button aria-pressed={on} aria-label={`Wish list: ${name}`} className={withLabel ? "btn btn-line w-full" : `grid size-11 place-items-center rounded-full bg-white/80 hover:text-gold-dark ${on ? "text-gold-dark" : "text-ink"}`}>
        <HeartIcon filled={on} />
        {withLabel ? (on ? "On your wish list" : "Add to wish list") : null}
      </button>
    </form>
  );
}
