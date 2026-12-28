"use client";

import Link from "next/link";
import { startTransition, useActionState, useEffect, useRef, useState } from "react";
import { addToCart } from "@/actions/cart";
import { RECENT_COOKIE, parseRecent } from "@/lib/recent";
import { Counter } from "./counter";
import { FormMessage } from "./form";
import { CartIcon } from "./icons";
import { Swatch } from "./swatch";

export type Variant = { id: number; size: string; colour: string; stock: number };

function Choice({ legend, values, value, onPick, available, dots = false }: { legend: string; values: string[]; value: string | null; onPick: (v: string) => void; available: (v: string) => boolean; dots?: boolean }) {
  return (
    <fieldset>
      <legend className="mb-2 font-bold">{legend}{value ? <span className="font-normal">: {value}</span> : null}</legend>
      <div className="flex flex-wrap gap-3">
        {values.map((v) => {
          const on = available(v);
          return (
            <label key={v} title={on ? v : `${v} (sold out)`} className={`option inline-flex min-h-12 min-w-12 items-center justify-center ${dots ? "" : "px-3"} ${on ? "" : "cursor-not-allowed! text-muted line-through shadow-none!"}`}>
              <input type="radio" name={legend} value={v} checked={value === v} disabled={!on} onChange={() => onPick(v)} className="sr-only" />
              {dots ? <span className={`relative ${on ? "" : "opacity-40 after:absolute after:inset-x-[-4px] after:top-1/2 after:h-0.5 after:-rotate-45 after:bg-ink"}`}><Swatch colour={v} large /></span> : v}
              {dots ? <span className="sr-only">{v}</span> : null}{on ? null : <span className="sr-only"> (sold out)</span>}
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}

export function BuyBox({ variants, name, price, colour, onColour, inCart }: { variants: Variant[]; name: string; price: string; colour: string | null; onColour: (c: string) => void; inCart: Record<number, number> }) {
  const [state, dispatch, pending] = useActionState(addToCart, {});
  const main = useRef<HTMLDivElement>(null);
  const form = useRef<HTMLFormElement>(null);
  const [mainSeen, setMainSeen] = useState(true);
  useEffect(() => {
    if (!main.current) return;
    const watcher = new IntersectionObserver(([entry]) => setMainSeen(entry.isIntersecting), { rootMargin: "-56px 0px 0px" });
    watcher.observe(main.current);
    return () => watcher.disconnect();
  }, []);
  const sizes = [...new Set(variants.map((v) => v.size))];
  const colours = [...new Set(variants.map((v) => v.colour))].filter(Boolean);
  const buyable = variants.filter((v) => v.stock > 0);
  const buyableSizes = [...new Set(buyable.map((v) => v.size))];
  const [picked, setSize] = useState<string | null>(buyableSizes.length === 1 ? buyableSizes[0] : null);
  // A size that is not left in the chosen colour stops being chosen.
  const size = picked && (!colour || buyable.some((v) => v.size === picked && v.colour === colour)) ? picked : null;
  const chosen = variants.find((v) => v.size === size && (colours.length ? v.colour === colour : true));
  if (!buyable.length) return <p className="bg-ground rounded-md p-4 text-center font-bold">Sold out</p>;
  const missing = colours.length && !colour ? "Choose a colour" : !size ? "Choose a size" : null;
  const quantity = chosen ? (inCart[chosen.id] ?? 0) : 0;
  return (
    <div className="grid gap-5">
      <form ref={form} id="buy" action={dispatch} className="grid gap-5" onSubmit={(e) => { e.preventDefault(); const data = new FormData(e.currentTarget); startTransition(() => dispatch(data)); }}>
        {colours.length ? <Choice legend="Colour" dots values={colours} value={colour} onPick={onColour} available={(c) => buyable.some((v) => v.colour === c)} /> : null}
        {sizes.length === 1 && sizes[0] === "One size" ? <p>One size</p> : (
          <Choice legend="Size" values={sizes} value={size} onPick={setSize} available={(s) => buyable.some((v) => v.size === s && (!colour || v.colour === colour))} />
        )}
        <input type="hidden" name="variantId" value={chosen?.id ?? ""} />
      </form>
      <div ref={main}>
        {quantity && chosen ? (
          <div className="grid gap-3 sm:grid-cols-2"><Counter variantId={chosen.id} name={name} quantity={quantity} stock={chosen.stock} /><Link href="/cart" className="btn btn-line">Go to cart</Link></div>
        ) : (
          <button form="buy" className="btn btn-buy w-full" disabled={pending || !!missing || !chosen?.stock}>{pending ? "Adding…" : missing ?? <><CartIcon /> Add to cart</>}</button>
        )}
        {chosen && chosen.stock > 0 && chosen.stock <= 2 ? <p className="mt-2 text-sm font-semibold text-red">{chosen.stock === 1 ? "Only one of these." : "Only two of these left."}</p> : null}
        <FormMessage state={state.error || quantity ? state : {}} />
      </div>
      {mainSeen ? null : (
        <div className="buy-bar glass fixed inset-x-0 bottom-0 z-20 flex items-center justify-between gap-4 px-5 py-3 lg:hidden">
          <p className="min-w-0"><span className="block truncate text-sm">{name}</span><strong className="text-price">{price}</strong></p>
          {missing
            ? <button type="button" className="btn btn-buy shrink-0" onClick={() => form.current?.scrollIntoView({ block: "center" })}>{missing}</button>
            : quantity ? <Link href="/cart" className="btn btn-buy shrink-0"><CartIcon /> Go to cart</Link>
            : <button form="buy" className="btn btn-buy shrink-0" disabled={pending || !chosen?.stock}><CartIcon /> {pending ? "Adding…" : "Add to cart"}</button>}
        </div>
      )}
    </div>
  );
}

/** Remembers in the visitor's own browser what they looked at, for the suggestions on the home page. */
export function RememberView({ id }: { id: number }) {
  useEffect(() => {
    const now = document.cookie.split("; ").find((c) => c.startsWith(`${RECENT_COOKIE}=`))?.split("=")[1];
    const next = [id, ...parseRecent(now).filter((n) => n !== id)].slice(0, 8).join(".");
    document.cookie = `${RECENT_COOKIE}=${next}; path=/; max-age=2592000; samesite=lax`;
  }, [id]);
  return null;
}
