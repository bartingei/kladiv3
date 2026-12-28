"use client";

import Image from "next/image";
import Link from "next/link";
import { useActionState, useRef } from "react";
import { saveForLater, setQuantity } from "@/actions/cart";
import { money, variantLabel } from "@/lib/format";
import { FormMessage } from "./form";
import { CloseIcon, HeartIcon, MinusIcon, PlusIcon, TrashIcon } from "./icons";

type Line = { variantId: number; slug: string; name: string; price: number; image: string | null; size: string; colour: string; quantity: number; stock: number };

export function CartLine({ line }: { line: Line }) {
  const [state, action, pending] = useActionState(setQuantity, {});
  const question = useRef<HTMLDialogElement>(null);
  const close = () => question.current?.close();
  const button = "knob";
  return (
    <li className="panel grid grid-cols-[5.5rem_1fr] gap-5 sm:grid-cols-[7.5rem_1fr]">
      <div className="well self-start">{line.image ? <Image src={line.image} alt="" fill sizes="112px" className="object-contain" /> : null}</div>
      <form action={action}>
        <input type="hidden" name="variantId" value={line.variantId} />
        <div className="flex justify-between gap-3">
          <h2 className="text-lg"><Link className="hover:underline" href={`/product/${line.slug}`}>{line.name}</Link></h2>
          <p className="shrink-0 font-bold tabular-nums">{money(line.price * line.quantity)}</p>
        </div>
        <p className="text-sm text-muted">{variantLabel(line)}</p>
        {line.stock === 0 ? <p className="mt-1 font-semibold text-red">Sold out. Remove it to check out.</p> : line.quantity > line.stock ? <p className="mt-1 font-semibold text-red">Only {line.stock} left.</p> : null}
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <div className="inline-flex items-center gap-2">
            <button className={button} name="quantity" value={line.quantity - 1} disabled={pending || line.quantity <= 1} aria-label={`One less ${line.name}`}><MinusIcon size={13} /></button>
            <span className="min-w-8 text-center font-semibold tabular-nums" aria-live="polite">{line.quantity}</span>
            <button className={button} name="quantity" value={line.quantity + 1} disabled={pending || line.quantity >= line.stock} aria-label={`One more ${line.name}`}><PlusIcon size={13} /></button>
          </div>
          <button type="button" onClick={() => question.current?.showModal()} aria-haspopup="dialog" disabled={pending} className="knob text-red!" aria-label={`Remove ${line.name}`} title="Remove"><TrashIcon size={18} /></button>
        </div>
        <FormMessage state={state} />
      </form>
      <dialog ref={question} aria-label={`Remove ${line.name} from cart`} onClick={(e) => { if (e.target === e.currentTarget) close(); }} className="m-auto w-[min(32rem,calc(100vw-2rem))] rounded-lg bg-ground p-0 text-ink shadow-float backdrop:bg-ink/60">
        <div className="grid gap-4 p-6">
          <div className="flex items-start justify-between gap-4"><h2 className="text-xl">Remove from cart</h2><button type="button" onClick={close} aria-label="Close" className="-mr-3 -mt-3 grid size-11 shrink-0 place-items-center"><CloseIcon size={18} /></button></div>
          <p>Do you really want to remove {line.name} from your cart?</p>
          <div className="grid gap-3 sm:grid-cols-2">
            <form action={saveForLater} onSubmit={close}><input type="hidden" name="variantId" value={line.variantId} /><button className="btn w-full border border-gold-dark bg-transparent text-gold-dark! hover:bg-gold-dark hover:text-white!"><HeartIcon /> Save for later</button></form>
            <form action={action} onSubmit={close}><input type="hidden" name="variantId" value={line.variantId} /><button name="quantity" value="0" className="btn w-full bg-red hover:bg-[#a51f1f]"><TrashIcon /> Remove item</button></form>
          </div>
        </div>
      </dialog>
    </li>
  );
}
