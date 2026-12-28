"use client";

import Image from "next/image";
import Link from "next/link";
import { useActionState } from "react";
import { setQuantity } from "@/actions/cart";
import { money, variantLabel } from "@/lib/format";
import { FormMessage } from "./form";
import { MinusIcon, PlusIcon, TrashIcon } from "./icons";

type Line = { variantId: number; slug: string; name: string; price: number; images: string[]; size: string; colour: string; quantity: number; stock: number };

export function CartLine({ line }: { line: Line }) {
  const [state, action, pending] = useActionState(setQuantity, {});
  const button = "grid size-11 place-items-center rounded-sm bg-gold-dark text-xl font-bold text-white hover:bg-[rgb(135,100,12)] disabled:bg-[#d8cfae] disabled:text-ink";
  return (
    <li className="panel grid grid-cols-[5.5rem_1fr] gap-5 sm:grid-cols-[7.5rem_1fr]">
      <div className="relative aspect-square self-start overflow-hidden rounded-md">{line.images[0] ? <Image src={line.images[0]} alt="" fill sizes="112px" className="object-cover" /> : null}</div>
      <form action={action}>
        <input type="hidden" name="variantId" value={line.variantId} />
        <div className="flex justify-between gap-3">
          <h2 className="text-lg"><Link className="hover:underline" href={`/product/${line.slug}`}>{line.name}</Link></h2>
          <p className="shrink-0 font-bold tabular-nums">{money(line.price * line.quantity)}</p>
        </div>
        <p className="text-sm text-muted">{variantLabel(line)}</p>
        {line.stock === 0 ? <p className="mt-1 font-semibold text-red">Sold out. Remove it to check out.</p> : line.quantity > line.stock ? <p className="mt-1 font-semibold text-red">Only {line.stock} left.</p> : null}
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <div className="inline-flex items-center gap-1">
            <button className={button} name="quantity" value={line.quantity - 1} disabled={pending || line.quantity <= 1} aria-label={`One less ${line.name}`}><MinusIcon size={13} /></button>
            <span className="min-w-8 text-center font-semibold tabular-nums" aria-live="polite">{line.quantity}</span>
            <button className={button} name="quantity" value={line.quantity + 1} disabled={pending || line.quantity >= line.stock} aria-label={`One more ${line.name}`}><PlusIcon size={13} /></button>
          </div>
          <button name="quantity" value="0" disabled={pending} className="inline-flex min-h-11 items-center gap-1.5 rounded-sm bg-red px-3 font-bold text-white hover:bg-[#a31f1f]" aria-label={`Remove ${line.name}`}><TrashIcon /> Remove</button>
        </div>
        <FormMessage state={state} />
      </form>
    </li>
  );
}
