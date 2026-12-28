"use client";

import Image from "next/image";
import Link from "next/link";
import { useActionState } from "react";
import { setQuantity } from "@/actions/cart";
import { money, variantLabel } from "@/lib/format";
import { FormMessage } from "./form";

type Line = { variantId: number; slug: string; name: string; price: number; images: string[]; size: string; colour: string; quantity: number; stock: number };

export function CartLine({ line }: { line: Line }) {
  const [state, action, pending] = useActionState(setQuantity, {});
  const button = "grid size-11 place-items-center text-xl font-bold hover:bg-ground disabled:opacity-40";
  return (
    <li className="grid grid-cols-[5.5rem_1fr] gap-4 border-b border-line py-4 last:border-0 sm:grid-cols-[7rem_1fr]">
      <div className="relative aspect-[4/5] bg-white">{line.images[0] ? <Image src={line.images[0]} alt="" fill sizes="112px" className="object-contain p-1" /> : null}</div>
      <form action={action}>
        <input type="hidden" name="variantId" value={line.variantId} />
        <div className="flex justify-between gap-3">
          <h2 className="text-xl"><Link className="hover:underline" href={`/product/${line.slug}`}>{line.name}</Link></h2>
          <p className="shrink-0 font-bold tabular-nums">{money(line.price * line.quantity)}</p>
        </div>
        <p className="text-sm text-muted">{variantLabel(line)}</p>
        {line.stock === 0 ? <p className="mt-1 font-semibold text-red">Sold out. Remove it to check out.</p> : line.quantity > line.stock ? <p className="mt-1 font-semibold text-red">Only {line.stock} left.</p> : null}
        <div className="mt-2 flex items-center gap-4">
          <div className="inline-flex items-center border border-line bg-white">
            <button className={button} name="quantity" value={line.quantity - 1} disabled={pending || line.quantity <= 1} aria-label={`One less ${line.name}`}>−</button>
            <span className="min-w-8 text-center font-semibold tabular-nums" aria-live="polite">{line.quantity}</span>
            <button className={button} name="quantity" value={line.quantity + 1} disabled={pending || line.quantity >= line.stock} aria-label={`One more ${line.name}`}>+</button>
          </div>
          <button name="quantity" value="0" disabled={pending} className="link min-h-11" aria-label={`Remove ${line.name}`}>Remove</button>
        </div>
        <FormMessage state={state} />
      </form>
    </li>
  );
}
