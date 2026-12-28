"use client";

import Image from "next/image";
import { startTransition, useActionState, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { applyCode, removeCode } from "@/actions/cart";
import { checkout } from "@/actions/checkout";
import { countyNames, deliveryFor, joinAddress } from "@/lib/delivery";
import { money, normalisePhone, variantLabel } from "@/lib/format";
import type { PaymentMethod } from "@/lib/payments";
import { Field, FormMessage } from "./form";
import { CardIcon, CheckIcon, EditIcon, PhoneIcon, PinIcon, TruckIcon, VoucherIcon } from "./icons";
import { PickupMap } from "./pickup-map";

export const methodLabels: Record<PaymentMethod, { label: string; note: string }> = {
  mpesa: { label: "M-Pesa", note: "You get a prompt on your phone. Enter your PIN to pay." },
  card: { label: "Card", note: "Visa or Mastercard, on Paystack's secure page." },
  demo: { label: "Test payment", note: "No money moves. Only for trying out the shop." },
};

/** What to do while the shop uses Paystack's test mode. */
const testHints: Partial<Record<PaymentMethod, string>> = {
  mpesa: "This is a test shop, so M-Pesa only works with the number 0710 000 000. Your own number gets no prompt until the shop takes real payments. No money moves.",
  card: "This is a test shop. On the next page, use the card 4084 0840 8408 4081 with any later date and the CVV 408. Never type a real card here.",
};
export const testMpesaNumber = "0710000000";

export function TestHint({ method }: { method: PaymentMethod }) {
  return testHints[method] ? <p className="pressed rounded-md p-3 text-sm">{testHints[method]}</p> : null;
}

type Line = { variantId: number; name: string; price: number; image: string | null; size: string; colour: string; quantity: number };
type Details = { firstName: string; lastName: string; email: string; phone: string; otherPhone: string; county: string; address: string; notes: string };
const box = "option flex items-start gap-3 p-3";
const methodIcons: Record<PaymentMethod, ReactNode> = { mpesa: <PhoneIcon />, card: <CardIcon />, demo: <CardIcon /> };

function PhoneField({ id, label, required = false, defaultValue, value, onChange, problem }: { id: string; label: string; required?: boolean; defaultValue?: string; value?: string; onChange?: (value: string) => void; problem?: string }) {
  return (
    <div>
      <label className="label" htmlFor={id}>{label}</label>
      <div className="flex items-center gap-2">
        <span className="pressed grid min-h-[2.875rem] place-items-center rounded-md px-3 font-semibold">+254</span>
        <input id={id} name={id} type="tel" inputMode="tel" autoComplete={required ? "tel-national" : "off"} required={required} defaultValue={defaultValue} value={value} onChange={onChange && ((e) => onChange(e.target.value))} placeholder="712 345 678" className="field" aria-invalid={!!problem} aria-describedby={problem ? `${id}-problem` : undefined} />
      </div>
      {problem ? <p id={`${id}-problem`} role="alert" className="mt-1 text-sm text-red">{problem}</p> : null}
    </div>
  );
}

function StepTitle({ n, done, muted, children }: { n: number; done?: boolean; muted?: boolean; children: ReactNode }) {
  return <h2 className={`flex items-center gap-3 text-xl ${muted ? "text-muted" : ""}`}><span className={`grid size-8 place-items-center rounded-full text-base ${done ? "bg-green text-white" : muted ? "pressed" : "bg-gold text-ink"}`}>{done ? <CheckIcon size={14} /> : n}</span>{children}</h2>;
}

function Voucher({ code }: { code: string | null }) {
  const [state, dispatch, pending] = useActionState(applyCode, {});
  if (code) return <div className="flex items-center justify-between gap-3"><p>Code <strong>{code}</strong> is used.</p><form action={removeCode}><button className="link min-h-11">Remove</button></form></div>;
  return (
    <form action={dispatch}>
      <label className="label" htmlFor="code">Discount code</label>
      <div className="flex gap-2"><input id="code" name="code" className="field uppercase" autoComplete="off" autoCapitalize="characters" maxLength={40} /><button className="btn btn-line shrink-0" disabled={pending}>Apply</button></div>
      <FormMessage state={state} />
    </form>
  );
}

/** Two steps, as on Jumia: how it gets to you, then how you pay. The order can be confirmed once both are filled in. */
export function CheckoutForm({ lines, methods, defaults, subtotal, discount, promoCode, freeDelivery, holdMinutes, testPayments }: {
  lines: Line[]; methods: PaymentMethod[]; defaults: Omit<Details, "notes">; subtotal: number; discount: number; promoCode: string | null; freeDelivery: boolean; holdMinutes: number; testPayments: boolean;
}) {
  const [state, dispatch, pending] = useActionState(checkout, {});
  // Until the page's code has loaded, saving would only reload the page, lose the details and put them in its address.
  const ready = useSyncExternalStore(() => () => {}, () => true, () => false);
  const [tab, setTab] = useState<"door" | "pickup">("door");
  const [details, setDetails] = useState<Details>({ ...defaults, notes: "" });
  const [saved, setSaved] = useState(false);
  const [phoneProblems, setPhoneProblems] = useState<{ phone?: string; otherPhone?: string }>({});
  const [method, setMethod] = useState<PaymentMethod | undefined>(methods[0]);
  const [payPhone, setPayPhone] = useState(testPayments ? testMpesaNumber.slice(1) : null);
  const payment = useRef<HTMLElement>(null);
  const [county, setCounty] = useState(defaults.county);
  const option = county ? deliveryFor(county) : null;
  const fee = freeDelivery || !option ? 0 : option.fee;
  const count = lines.reduce((sum, l) => sum + l.quantity, 0);

  function save(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const next = Object.fromEntries(new FormData(e.currentTarget)) as unknown as Details;
    const wrong = "Type a Kenyan mobile number, like 712 345 678.";
    const problems = { phone: normalisePhone(next.phone) ? undefined : wrong, otherPhone: !next.otherPhone.trim() || normalisePhone(next.otherPhone) ? undefined : wrong };
    setPhoneProblems(problems);
    if (problems.phone || problems.otherPhone) return document.getElementById(problems.phone ? "phone" : "otherPhone")?.focus();
    setDetails(next);
    setCounty(next.county);
    setSaved(true);
    requestAnimationFrame(() => payment.current?.focus());
  }
  function confirm() {
    const form = new FormData();
    const { firstName, lastName, ...rest } = details;
    for (const [key, value] of Object.entries({ ...rest, name: `${firstName} ${lastName}`.trim(), method: method ?? "", ...(method === "mpesa" ? { payPhone: payPhone ?? details.phone } : {}) })) form.set(key, value);
    startTransition(() => dispatch(form));
  }
  const tabClass = "min-h-12 border-b-[3px] border-transparent px-3 font-bold text-muted aria-selected:border-gold-dark aria-selected:text-gold-dark sm:px-5";
  return (
    <div className="grid items-start gap-6 lg:grid-cols-[1fr_21rem]">
      <div className="grid min-w-0 gap-6">
        <section className="panel" aria-label="Delivery details">
          <div className="flex items-center justify-between gap-3"><StepTitle n={1} done={saved}>Delivery details</StepTitle>{saved ? <button type="button" className="link inline-flex min-h-11 items-center gap-2" onClick={() => setSaved(false)}><EditIcon size={13} /> Change</button> : null}</div>
          {saved ? (
            <div className="mt-4 flex gap-3">
              <TruckIcon size={20} className="mt-1 shrink-0 text-gold-dark" />
              <p className="min-w-0"><strong>{details.firstName} {details.lastName}</strong>, +{normalisePhone(details.phone)}<br /><span className="break-words">{joinAddress(details.address, details.county)}</span><br /><span className="text-sm text-muted">{option?.label}, {fee ? money(fee) : "free"}. We write to {details.email}.</span></p>
            </div>
          ) : (
            <>
              <div role="tablist" aria-label="How to get your order" className="mb-5 mt-3 flex border-b border-line">
                <button type="button" role="tab" id="tab-pickup" aria-controls="way" aria-selected={tab === "pickup"} onClick={() => setTab("pickup")} className={tabClass}>Pickup stations</button>
                <button type="button" role="tab" id="tab-door" aria-controls="way" aria-selected={tab === "door"} onClick={() => setTab("door")} className={tabClass}>Door delivery</button>
              </div>
              <div id="way" role="tabpanel" aria-labelledby={`tab-${tab}`}>
                {tab === "pickup" ? (
                  <div className="grid justify-items-center gap-3 px-2 py-6 text-center">
                    <span className="raised grid size-16 place-items-center rounded-full text-2xl text-gold-dark"><PinIcon /></span>
                    <h3>Pickup stations are coming soon</h3>
                    <p className="max-w-md text-muted">We do not have any yet. You can look around the map, and use door delivery for this order.</p>
                    <div className="mt-2 flex flex-wrap justify-center gap-3"><PickupMap onUseDoor={() => setTab("door")} /><button type="button" className="btn btn-buy" onClick={() => setTab("door")}><TruckIcon /> Use door delivery</button></div>
                  </div>
                ) : (
                  <form onSubmit={save} className="grid gap-4 sm:grid-cols-2">
                    <Field id="firstName" label="First name" autoComplete="given-name" required maxLength={50} defaultValue={details.firstName} />
                    <Field id="lastName" label="Last name" autoComplete="family-name" required maxLength={49} defaultValue={details.lastName} />
                    <PhoneField id="phone" label="Phone number" required defaultValue={details.phone} problem={phoneProblems.phone} />
                    <PhoneField id="otherPhone" label="Additional phone (optional)" defaultValue={details.otherPhone} problem={phoneProblems.otherPhone} />
                    <div className="sm:col-span-2"><Field id="email" label="Email" type="email" autoComplete="email" required maxLength={200} defaultValue={details.email} hint="We send your order confirmation here." /></div>
                    <div className="sm:col-span-2">
                      <label className="label" htmlFor="county">County</label>
                      <select id="county" name="county" required disabled={!ready} value={county} onChange={(e) => setCounty(e.target.value)} className="field">
                        <option value="" disabled>Choose your county</option>
                        {countyNames.map((name) => <option key={name}>{name}</option>)}
                      </select>
                      <p aria-live="polite" className="mt-2 flex items-start gap-2"><TruckIcon className="mt-1 shrink-0 text-gold-dark" />{option ? <span><strong>{option.label}, {fee ? money(fee) : "free"}.</strong> {option.note}.</span> : <span className="text-muted">Your county decides the delivery fee.</span>}</p>
                    </div>
                    <label className="label mb-0! sm:col-span-2">{option?.id === "countrywide" ? "Town and courier office" : "Area, street and building"}<textarea name="address" required minLength={5} maxLength={500} autoComplete="street-address" defaultValue={details.address} className="field mt-1 min-h-20!" /></label>
                    <div className="sm:col-span-2"><Field id="notes" label="Anything we should know? (optional)" maxLength={500} defaultValue={details.notes} /></div>
                    <button className="btn btn-buy sm:col-span-2" disabled={!ready}>Save delivery details</button>
                  </form>
                )}
              </div>
            </>
          )}
        </section>

        <section ref={payment} tabIndex={-1} className="panel scroll-mt-24 outline-none" aria-label="Payment method">
          <StepTitle n={2} muted={!saved}>Payment method</StepTitle>
          {saved ? (
            <div className="mt-4 grid gap-5">
              {methods.length ? (
                <fieldset className="grid gap-3"><legend className="sr-only">How do you want to pay?</legend>
                  {methods.map((m) => (
                    <label key={m} className={box}>
                      <input type="radio" name="method" value={m} checked={method === m} onChange={() => setMethod(m)} className="mt-1 size-5 shrink-0 accent-gold-dark" />
                      <span><strong className="inline-flex items-center gap-2">{methodIcons[m]} {methodLabels[m].label}</strong><br /><span className="text-sm text-muted">{methodLabels[m].note}</span></span>
                    </label>
                  ))}
                </fieldset>
              ) : <p className="text-red">Payments are not set up yet, so orders cannot be placed.</p>}
              {method === "mpesa" ? <PhoneField id="payPhone" label="M-Pesa number to pay with" value={payPhone ?? details.phone} onChange={setPayPhone} /> : null}
              {testPayments && method ? <TestHint method={method} /> : null}
              <Voucher code={promoCode} />
            </div>
          ) : null}
        </section>
      </div>

      <aside className="panel lg:sticky lg:top-20" aria-label="Order summary">
        <h2 className="text-left! text-xl!">Order summary</h2>
        <ul className="mb-4 grid gap-3 border-b border-line pb-4">
          {lines.map((l) => (
            <li key={l.variantId} className="grid grid-cols-[3.5rem_1fr_auto] items-center gap-3">
              <span className="well block rounded-sm">{l.image ? <Image src={l.image} alt="" fill sizes="56px" className="object-contain p-1!" /> : null}</span>
              <span><strong className="block leading-tight">{l.name}</strong><span className="text-sm text-muted">{variantLabel(l)}{l.quantity > 1 ? ` × ${l.quantity}` : ""}</span></span>
              <span className="whitespace-nowrap tabular-nums">{money(l.price * l.quantity)}</span>
            </li>
          ))}
        </ul>
        <dl className="grid grid-cols-[1fr_auto] gap-y-2 tabular-nums [&>dd]:text-right">
          <dt>{count} {count === 1 ? "item" : "items"}</dt><dd>{money(subtotal)}</dd>
          {discount ? <><dt>Discount</dt><dd>-{money(discount)}</dd></> : null}
          <dt>Delivery</dt><dd>{fee ? money(fee) : option || freeDelivery ? "Free" : "Choose your county"}</dd>
          <dt className="mt-2 text-lg font-bold">Total</dt><dd className="mt-2 text-lg font-bold">{money(subtotal - discount + fee)}</dd>
        </dl>
        {saved || promoCode ? null : <p className="mt-3 flex items-center gap-2 text-sm text-muted"><VoucherIcon className="shrink-0 text-gold-dark" /> You can add a discount code when you choose how to pay.</p>}
        <button type="button" onClick={confirm} className="btn btn-buy mt-4 w-full" disabled={pending || !saved || !method}>{pending ? "Placing your order…" : "Confirm order"}</button>
        {saved ? null : <p className="mt-2 text-center text-sm text-muted">Complete the steps to go on.</p>}
        <FormMessage state={state} />
        <p className="mt-3 text-sm text-muted">We hold your pieces for {holdMinutes} minutes while you pay. By ordering you accept our <a className="link" href="/terms" target="_blank">terms</a> and <a className="link" href="/privacy" target="_blank">privacy notice</a>.</p>
      </aside>
    </div>
  );
}
