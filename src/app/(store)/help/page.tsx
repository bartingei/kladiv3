import type { Metadata } from "next";
import Link from "next/link";
import { conditions, deliveryOptions, samples, shop } from "@/config/shop";
import { money } from "@/lib/format";

export const metadata: Metadata = { title: "Delivery, payment and returns", description: "Delivery fees, how to pay with M-Pesa or card, what our condition grades mean, and returns.", alternates: { canonical: "/help" } };

export default function HelpPage() {
  return (
    <div className="wrap py-10">
      <div className="prose">
        <h1 className="page-title">Delivery, payment and returns</h1>
        <h2 id="delivery">Delivery</h2>
        <ul>{deliveryOptions.map((d) => <li key={d.id}><strong>{d.label}</strong>: {d.fee ? money(d.fee) : "free"}. {d.note}{samples ? `, in ${samples.deliveryTimes[d.id]}` : ""}.</li>)}<li><strong>Pickup stations</strong>: coming soon. For now we deliver to you.</li></ul>
        {samples ? <p className="text-muted">These fees and times are samples until the shop opens.</p> : null}
        <p>You can follow your order from the link in your confirmation email, or on the <Link className="link" href="/track">tracking page</Link>.</p>
        <h2 id="payment">Payment</h2>
        <p>With M-Pesa, you get a prompt on your phone and enter your PIN there. With a card, you pay on a secure page. Paystack handles both. We never see your PIN or your card number.</p>
        <p>We hold your pieces for {shop.holdMinutes} minutes after you order. If the payment has not arrived by then, the order is cancelled and the pieces go back in the shop.</p>
        <h2 id="conditions">What the conditions mean</h2>
        <ul>{Object.values(conditions).map((c) => <li key={c.label}><strong>{c.label}</strong>: {c.note}</li>)}</ul>
        <h2 id="returns">Returns</h2>
        <p>If a piece is not as described, or the wrong piece arrives, <Link className="link" href="/contact">contact us</Link> with your order number and a photo and we will put it right.</p>
        {samples ? <><ul>{samples.returns.map((rule) => <li key={rule}>{rule}</li>)}</ul><p className="text-muted">This returns policy is a sample until the shop opens.</p></> : null}
      </div>
    </div>
  );
}
