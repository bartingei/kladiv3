"use client";

import { startTransition, useActionState, useState } from "react";
import { checkout } from "@/actions/checkout";
import { deliveryOptions } from "@/config/shop";
import { money } from "@/lib/format";
import type { PaymentMethod } from "@/lib/payments";
import { Field, FormMessage } from "./form";

export const methodLabels: Record<PaymentMethod, { label: string; note: string }> = {
  mpesa: { label: "M-Pesa", note: "You get a prompt on your phone. Enter your PIN to pay." },
  card: { label: "Card", note: "Visa or Mastercard, on Paystack's secure page." },
  demo: { label: "Test payment", note: "No money moves. Only for trying out the shop." },
};

const box = "flex items-start gap-3 border-2 border-line p-3 has-checked:border-ink has-checked:bg-ground";

export function CheckoutForm({ methods, defaults, subtotal, discount, freeDelivery }: {
  methods: PaymentMethod[]; defaults: { name: string; email: string }; subtotal: number; discount: number; freeDelivery: boolean;
}) {
  const [state, dispatch, pending] = useActionState(checkout, {});
  const [deliveryId, setDelivery] = useState<string>(deliveryOptions[0].id);
  const option = deliveryOptions.find((d) => d.id === deliveryId)!;
  const fee = freeDelivery ? 0 : option.fee;
  return (
    <form action={dispatch} className="grid gap-8 lg:grid-cols-[1.6fr_1fr] lg:gap-14"
      onSubmit={(e) => { e.preventDefault(); const data = new FormData(e.currentTarget); startTransition(() => dispatch(data)); }}>
      <div className="grid gap-8">
        <fieldset className="panel grid gap-4">
          <legend className="display float-left mb-1 w-full text-2xl">Your details</legend>
          <Field id="name" label="Full name" autoComplete="name" required defaultValue={defaults.name} />
          <Field id="phone" label="Phone number" type="tel" autoComplete="tel" inputMode="tel" required placeholder="0712 345 678" hint="For delivery, and for the M-Pesa prompt if you pay that way." />
          <Field id="email" label="Email" type="email" autoComplete="email" required defaultValue={defaults.email} hint="We send your order confirmation here." />
        </fieldset>
        <fieldset className="panel grid gap-3">
          <legend className="display float-left mb-1 w-full text-2xl">Delivery</legend>
          {deliveryOptions.map((d) => (
            <label key={d.id} className={box}>
              <input type="radio" name="delivery" value={d.id} checked={deliveryId === d.id} onChange={() => setDelivery(d.id)} className="mt-1 size-5 accent-ink" />
              <span className="flex-1"><strong>{d.label}</strong><br /><span className="text-sm text-muted">{d.note}</span></span>
              <span className="font-semibold">{freeDelivery || !d.fee ? "Free" : money(d.fee)}</span>
            </label>
          ))}
          {option.needsAddress ? <label className="label mt-2">{option.id === "countrywide" ? "Town and courier office" : "Area, street and building"}<textarea name="address" required minLength={5} maxLength={500} autoComplete="street-address" className="field mt-1" /></label> : null}
          <label className="label">Anything we should know? (optional)<input name="notes" maxLength={500} className="field mt-1" /></label>
        </fieldset>
        <fieldset className="panel grid gap-3">
          <legend className="display float-left mb-1 w-full text-2xl">Payment</legend>
          {methods.length ? methods.map((m, i) => (
            <label key={m} className={box}>
              <input type="radio" name="method" value={m} defaultChecked={i === 0} className="mt-1 size-5 accent-ink" />
              <span><strong>{methodLabels[m].label}</strong><br /><span className="text-sm text-muted">{methodLabels[m].note}</span></span>
            </label>
          )) : <p className="text-red">Payments are not set up yet, so orders cannot be placed.</p>}
        </fieldset>
      </div>
      <aside className="panel self-start lg:sticky lg:top-6" aria-label="Total">
        <dl className="grid grid-cols-[1fr_auto] gap-y-2 tabular-nums">
          <dt>Subtotal</dt><dd>{money(subtotal)}</dd>
          {discount ? <><dt>Discount</dt><dd>-{money(discount)}</dd></> : null}
          <dt>Delivery</dt><dd>{fee ? money(fee) : "Free"}</dd>
          <dt className="mt-2 text-2xl font-bold">Total</dt><dd className="mt-2 text-2xl font-bold">{money(subtotal - discount + fee)}</dd>
        </dl>
        <button className="btn btn-buy mt-5 w-full text-lg" disabled={pending || !methods.length}>{pending ? "Placing your order…" : "Place order and pay"}</button>
        <FormMessage state={state} />
        <p className="mt-3 text-sm text-muted">By ordering you accept our <a className="link" href="/terms" target="_blank">terms</a>. We use your details as described in our <a className="link" href="/privacy" target="_blank">privacy notice</a>.</p>
      </aside>
    </form>
  );
}
