"use client";

import Link from "next/link";
import { startTransition, useActionState, useEffect, useRef, useState } from "react";
import { addToCart } from "@/actions/cart";
import { RECENT_COOKIE, parseRecent } from "@/lib/recent";
import { FormMessage } from "./form";
import { CartIcon } from "./icons";
import { Swatch } from "./swatch";

type Variant = { id: number; size: string; colour: string; stock: number };

function Choice({ legend, values, value, onPick, available }: { legend: string; values: string[]; value: string | null; onPick: (v: string) => void; available: (v: string) => boolean }) {
  return (
    <fieldset>
      <legend className="mb-2 font-bold">{legend}{value ? `: ${value}` : ""}</legend>
      <div className="flex flex-wrap gap-2">
        {values.map((v) => (
          <label key={v} className={`inline-flex min-h-12 min-w-12 items-center justify-center rounded-md border px-3 has-checked:border-gold-dark has-checked:bg-gold-dark has-checked:text-white has-checked:z-10 has-focus-visible:z-20 has-focus-visible:outline-2 has-focus-visible:outline-offset-2 relative ${available(v) ? "border-line" : "border-line text-muted line-through"}`}>
            <input type="radio" name={legend} value={v} checked={value === v} onChange={() => onPick(v)} className="sr-only" />
            {legend === "Colour" ? <Swatch colour={v} /> : null}{v}{available(v) ? null : <span className="sr-only"> (sold out)</span>}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export function BuyBox({ variants, name, price }: { variants: Variant[]; name: string; price: string }) {
  const [state, dispatch, pending] = useActionState(addToCart, {});
  const main = useRef<HTMLButtonElement>(null);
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
  const only = buyable.length === 1 ? buyable[0] : null;
  const [size, setSize] = useState<string | null>(only?.size ?? (sizes.length === 1 ? sizes[0] : null));
  const [colour, setColour] = useState<string | null>(only ? only.colour || null : colours.length === 1 ? colours[0] : null);
  const chosen = variants.find((v) => v.size === size && (colours.length ? v.colour === colour : true));
  if (!buyable.length) return <p className="rounded-md bg-ground p-4 text-center font-bold uppercase">Sold out</p>;
  const missing = !size ? "Choose a size" : colours.length && !colour ? "Choose a colour" : null;
  return (
    <form ref={form} id="buy" action={dispatch} className="grid gap-5" onSubmit={(e) => { e.preventDefault(); const data = new FormData(e.currentTarget); startTransition(() => dispatch(data)); }}>
      {sizes.length === 1 && sizes[0] === "One size" ? <p>One size</p> : (
        <Choice legend="Size" values={sizes} value={size} onPick={setSize} available={(s) => buyable.some((v) => v.size === s && (!colour || v.colour === colour))} />
      )}
      {colours.length > 1 ? (
        <Choice legend="Colour" values={colours} value={colour} onPick={setColour} available={(c) => buyable.some((v) => v.colour === c && (!size || v.size === size))} />
      ) : colours.length ? <p className="flex items-center"><Swatch colour={colours[0]} />{colours[0]}</p> : null}
      <input type="hidden" name="variantId" value={chosen?.id ?? ""} />
      <div>
        <button ref={main} className="btn btn-buy w-full" disabled={pending || !!missing || !chosen?.stock}>
          {pending ? "Adding…" : missing ?? (chosen?.stock ? <><CartIcon /> Add to cart</> : "Sold out in this option")}
        </button>
        {chosen && chosen.stock > 0 && chosen.stock <= 2 ? <p className="mt-2 text-red">{chosen.stock === 1 ? "Only one of these." : "Only two of these left."}</p> : null}
        <FormMessage state={state} />
        {state.ok ? <Link href="/cart" className="btn btn-line mt-2 w-full">Go to cart</Link> : null}
      </div>
      {mainSeen ? null : (
        <div className="buy-bar glass fixed inset-x-0 bottom-0 z-20 flex items-center justify-between gap-4 px-5 py-3 lg:hidden">
          <p className="min-w-0"><span className="block truncate text-sm">{name}</span><strong className="text-price">{price}</strong></p>
          {missing
            ? <button type="button" className="btn btn-buy shrink-0" onClick={() => form.current?.scrollIntoView({ block: "center" })}>{missing}</button>
            : <button className="btn btn-buy shrink-0" disabled={pending || !chosen?.stock}><CartIcon /> {pending ? "Adding…" : "Add to cart"}</button>}
        </div>
      )}
    </form>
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
