"use client";

import Image from "next/image";
import { useState } from "react";
import { saveInPersonSale } from "@/actions/admin";
import { ActionForm, Field } from "@/components/form";
import { TrashIcon } from "@/components/icons";
import { money } from "@/lib/format";

type Piece = { id: number; name: string; option: string; sku: string; stock: number; price: number; image: string | null };
/** `piece` is null for something that is not in the shop. Empty number boxes are NaN. */
type Line = { key: number; piece: Piece | null; name: string; cost: number; price: number; quantity: number };

const methods = { cash: "Cash", mpesa: "M-Pesa", card: "Card" };
const SHOWN = 8;
const box = (n: number) => (Number.isNaN(n) ? "" : n);

export function SaleForm({ saleId, pieces }: { saleId: string; pieces: Piece[] }) {
  // Kept for as long as this form is open, so pressing Save twice cannot record the sale twice.
  const [id] = useState(saleId);
  const [lines, setLines] = useState<Line[]>([]);
  const [nextKey, setNextKey] = useState(0);
  const [search, setSearch] = useState("");
  const [method, setMethod] = useState("");
  const change = (key: number, part: Partial<Line>) => setLines((all) => all.map((l) => (l.key === key ? { ...l, ...part } : l)));
  const add = (piece: Piece | null) => {
    setLines([...lines, { key: nextKey, piece, name: "", cost: NaN, price: piece?.price ?? NaN, quantity: 1 }]);
    setNextKey(nextKey + 1);
    setSearch("");
  };
  const words = search.toLowerCase().split(/\s+/).filter(Boolean);
  const found = words.length
    ? pieces.filter((p) => !lines.some((l) => l.piece?.id === p.id) && words.every((w) => `${p.name} ${p.option} ${p.sku}`.toLowerCase().includes(w)))
    : [];
  const total = lines.reduce((sum, l) => sum + (l.price * l.quantity || 0), 0);

  return (
    <ActionForm action={saveInPersonSale} submit={lines.length ? `Save sale of ${money(total)}` : "Save sale"} buttonClass="btn btn-buy justify-self-start" className="mt-5 grid max-w-4xl gap-4">
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="lines" value={JSON.stringify(lines.map((l) => (l.piece
        ? { variantId: l.piece.id, price: l.price, quantity: l.quantity }
        : { variantId: null, name: l.name, cost: Number.isNaN(l.cost) ? null : l.cost, price: l.price, quantity: l.quantity })))} />
      <section className="panel">
        <h2>What did you sell?</h2>
        <label className="label">Find a piece in stock
          <input type="search" value={search} onChange={(e) => setSearch(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); if (found.length === 1) add(found[0]); } }} placeholder="Name, size, colour or stock code" autoComplete="off" className="field mt-1" />
        </label>
        <div aria-live="polite">
          {words.length ? (
            <ul className="mt-3 grid gap-2">
              {found.slice(0, SHOWN).map((p) => (
                <li key={p.id}><button type="button" onClick={() => add(p)} className="option flex min-h-14 w-full items-center gap-3 px-3 py-2 text-left">
                  <span className="relative block size-11 shrink-0">{p.image ? <Image src={p.image} alt="" fill sizes="44px" className="object-contain mix-blend-multiply" /> : null}</span>
                  <span className="min-w-0 flex-1"><span className="font-semibold">{p.name}</span><span className="block text-sm text-muted">{p.option}, {p.stock} in stock</span></span>
                  <span className="shrink-0 font-semibold text-price">{money(p.price)}</span>
                </button></li>
              ))}
              {found.length > SHOWN ? <li className="text-sm text-muted">{found.length - SHOWN} more. Type more of the name, size or colour.</li> : null}
              {found.length ? null : <li className="text-muted">Nothing else in stock matches.</li>}
            </ul>
          ) : null}
        </div>
        {lines.length ? (
          <ul className="mt-5 grid gap-4 border-t border-line pt-4">
            {lines.map((l) => {
              const what = l.piece ? `${l.piece.name}, ${l.piece.option}` : l.name || "other piece";
              return (
                <li key={l.key} className="grid gap-3 border-b border-line pb-4">
                  <div className="flex items-start justify-between gap-3">
                    {l.piece ? <p><strong>{l.piece.name}</strong><span className="block text-sm text-muted">{l.piece.option}, {l.piece.stock} in stock. Shop price {money(l.piece.price)}.</span></p>
                      : <label className="label flex-1">What is it?<input value={l.name} required minLength={2} maxLength={120} onChange={(e) => change(l.key, { name: e.target.value })} className="field mt-1" /></label>}
                    <button type="button" className={`knob shrink-0 ${l.piece ? "" : "mt-6"}`} aria-label={`Remove ${what}`} onClick={() => setLines(lines.filter((x) => x.key !== l.key))}><TrashIcon /></button>
                  </div>
                  <div className="grid grid-cols-2 items-end gap-3 sm:grid-cols-4">
                    <label className="label">Count<input type="number" min={1} max={l.piece?.stock ?? 1000} required value={box(l.quantity)} onChange={(e) => change(l.key, { quantity: e.target.valueAsNumber })} className="field mt-1" /></label>
                    <label className="label">Sold for, each<input type="number" min={1} required value={box(l.price)} onChange={(e) => change(l.key, { price: e.target.valueAsNumber })} className="field mt-1" /></label>
                    {l.piece ? null : <label className="label col-span-2">Buying cost, each (optional)<input type="number" min={0} value={box(l.cost)} onChange={(e) => change(l.key, { cost: e.target.valueAsNumber })} className="field mt-1" /></label>}
                  </div>
                </li>
              );
            })}
          </ul>
        ) : null}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <button type="button" className="btn btn-line btn-small" onClick={() => add(null)}>Add something not in the shop</button>
          <p className="text-xl font-bold" aria-live="polite">Total {money(total)}</p>
        </div>
      </section>
      <section className="panel grid gap-4 sm:grid-cols-2">
        <h2 className="sm:col-span-2">Payment</h2>
        <fieldset className="sm:col-span-2"><legend className="label">How did they pay?</legend>
          <div className="grid grid-cols-3 gap-3">
            {Object.entries(methods).map(([k, v]) => <label key={k} className="option grid min-h-12 place-items-center px-2 font-semibold"><input type="radio" name="method" value={k} required checked={method === k} onChange={() => setMethod(k)} className="sr-only" />{v}</label>)}
          </div>
        </fieldset>
        {method && method !== "cash" ? <div className="sm:col-span-2"><Field id="receipt" label={method === "mpesa" ? "M-Pesa code (optional)" : "Card receipt number (optional)"} maxLength={60} autoComplete="off" /></div> : <input type="hidden" name="receipt" value="" />}
        <Field id="name" label="Customer name (optional)" maxLength={100} autoComplete="off" />
        <Field id="phone" label="Customer phone (optional)" type="tel" maxLength={30} autoComplete="off" />
        <Field id="soldAt" label="When (optional)" type="datetime-local" hint="Leave it empty if you sold it just now." />
        <Field id="notes" label="Note (optional)" maxLength={500} autoComplete="off" />
      </section>
    </ActionForm>
  );
}
