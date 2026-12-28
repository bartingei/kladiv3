"use client";

import Link from "next/link";
import { startTransition, useActionState, useEffect, useState } from "react";
import { addToCart } from "@/actions/cart";
import { RECENT_COOKIE, parseRecent } from "@/lib/recent";
import { FormMessage } from "./form";

type Variant = { id: number; size: string; colour: string; stock: number };

function Choice({ legend, values, value, onPick, available }: { legend: string; values: string[]; value: string | null; onPick: (v: string) => void; available: (v: string) => boolean }) {
  return (
    <fieldset>
      <legend className="mb-2 font-semibold">{legend}{value ? `: ${value}` : ""}</legend>
      <div className="flex flex-wrap gap-2">
        {values.map((v) => (
          <label key={v} className={`inline-flex min-h-12 min-w-12 items-center justify-center border-2 px-3 font-semibold has-checked:border-ink has-checked:bg-ink has-checked:text-white has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-gold ${available(v) ? "border-line bg-white" : "border-line text-muted line-through"}`}>
            <input type="radio" name={legend} value={v} checked={value === v} onChange={() => onPick(v)} className="sr-only" />
            {v}{available(v) ? null : <span className="sr-only"> (sold out)</span>}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export function BuyBox({ variants }: { variants: Variant[] }) {
  const [state, dispatch, pending] = useActionState(addToCart, {});
  const sizes = [...new Set(variants.map((v) => v.size))];
  const colours = [...new Set(variants.map((v) => v.colour))].filter(Boolean);
  const buyable = variants.filter((v) => v.stock > 0);
  const only = buyable.length === 1 ? buyable[0] : null;
  const [size, setSize] = useState<string | null>(only?.size ?? (sizes.length === 1 ? sizes[0] : null));
  const [colour, setColour] = useState<string | null>(only ? only.colour || null : colours.length === 1 ? colours[0] : null);
  const chosen = variants.find((v) => v.size === size && (colours.length ? v.colour === colour : true));
  if (!buyable.length) return <p className="display bg-white p-4 text-2xl">Sold out</p>;
  const missing = !size ? "Choose a size" : colours.length && !colour ? "Choose a colour" : null;
  return (
    <form action={dispatch} className="grid gap-5" onSubmit={(e) => { e.preventDefault(); const data = new FormData(e.currentTarget); startTransition(() => dispatch(data)); }}>
      {sizes.length === 1 && sizes[0] === "One size" ? <p className="font-semibold">One size</p> : (
        <Choice legend="Size" values={sizes} value={size} onPick={setSize} available={(s) => buyable.some((v) => v.size === s && (!colour || v.colour === colour))} />
      )}
      {colours.length > 1 ? (
        <Choice legend="Colour" values={colours} value={colour} onPick={setColour} available={(c) => buyable.some((v) => v.colour === c && (!size || v.size === size))} />
      ) : colours.length ? <p><span className="font-semibold">Colour:</span> {colours[0]}</p> : null}
      <input type="hidden" name="variantId" value={chosen?.id ?? ""} />
      <div>
        <button className="btn btn-buy w-full text-lg" disabled={pending || !!missing || !chosen?.stock}>
          {pending ? "Adding…" : missing ?? (chosen?.stock ? "Add to cart" : "Sold out in this option")}
        </button>
        {chosen && chosen.stock > 0 && chosen.stock <= 2 ? <p className="mt-2 font-semibold text-red">{chosen.stock === 1 ? "Only one of these." : "Only two of these left."}</p> : null}
        <FormMessage state={state} />
        {state.ok ? <Link href="/cart" className="btn btn-line mt-2 w-full">Go to cart</Link> : null}
      </div>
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
