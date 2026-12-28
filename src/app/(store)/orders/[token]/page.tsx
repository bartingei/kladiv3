import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PayAgain, PaymentWatcher } from "@/components/payment-panel";
import { deliveryOptions, shop } from "@/config/shop";
import { formatDate, money, orderNumber, variantLabel } from "@/lib/format";
import { findOrderByToken, statusLabels, type OrderStatus } from "@/lib/orders";
import { availableMethods, refreshPayments } from "@/lib/payments";
import { orderSnapshot } from "@/lib/snapshot";
import { whatsappLink } from "@/lib/whatsapp";

export const metadata: Metadata = { title: "Your order", robots: { index: false, follow: false }, referrer: "no-referrer" };

const steps: OrderStatus[] = ["paid", "packed", "shipped", "delivered"];

export default async function OrderPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  let found = (await findOrderByToken(token)) ?? notFound();
  if (found.payments.some((p) => p.status === "pending")) {
    // Someone coming back from the card page should see the result straight away.
    await refreshPayments(found.order.id);
    found = (await findOrderByToken(token)) ?? notFound();
  }
  const { order, items, events, payments } = found;
  const number = orderNumber(order.number);
  const last = payments.at(-1);
  const pending = order.status === "pending_payment";
  const waiting = pending && last?.status === "pending";
  const reached = steps.indexOf(order.status);
  const chat = whatsappLink(`Hello ${shop.name}, I am asking about order ${number}.`);
  const receipt = payments.find((p) => p.status === "succeeded")?.receipt;
  return (
    <div className="wrap max-w-4xl py-8">
      <p className="text-muted">Order {number}, placed {formatDate(order.createdAt, true)}</p>
      <h1 className="mt-1 text-5xl">
        {pending ? (waiting ? "Finish the payment" : "Pay for your order") : { paid: "Thank you, your order is paid", packed: "Your order is packed", shipped: "Your order is on the way", delivered: "Your order was delivered", cancelled: "This order was cancelled", pending_payment: "" }[order.status]}
      </h1>

      {pending ? (
        <section className="panel mt-6 grid gap-4" aria-label="Payment">
          <PaymentWatcher token={token} snapshot={orderSnapshot(order, payments)} />
          {waiting ? (
            last.provider === "mpesa"
              ? <p className="text-lg"><strong>Check your phone.</strong> Enter your M-Pesa PIN to pay {money(order.total)}. This page updates by itself.</p>
              : <p className="text-lg">We are waiting for the card payment of {money(order.total)}. This page updates by itself.</p>
          ) : <p className="text-lg">{last?.message ? <strong className="text-red">{last.message} </strong> : null}{money(order.total)} to pay.</p>}
          <PayAgain token={token} methods={availableMethods()} phone={`0${order.phone.slice(3)}`} waiting={waiting} />
          <p className="text-sm text-muted">Your pieces are held until {new Intl.DateTimeFormat("en-KE", { timeZone: shop.timeZone, timeStyle: "short" }).format(order.expiresAt)}.</p>
        </section>
      ) : null}
      {order.refundDue ? <p className="mt-6 bg-red-soft p-4 text-red">We owe you a refund on this order and will contact you on {`0${order.phone.slice(3)}`}.</p> : null}
      {order.status === "cancelled" && !order.refundDue ? <p className="mt-4">The pieces are back in the shop. <Link className="link" href="/shop">Keep shopping</Link></p> : null}

      {reached >= 0 ? (
        <ol className="mt-8 grid gap-px bg-line sm:grid-cols-4" aria-label="Progress">
          {steps.map((s, i) => (
            <li key={s} aria-current={i === reached ? "step" : undefined} className={`display px-4 py-3 text-xl ${i <= reached ? "bg-green text-white" : "bg-white text-muted"}`}>
              {statusLabels[s]}<span className="sr-only">{i <= reached ? " (done)" : " (not yet)"}</span>
            </li>
          ))}
        </ol>
      ) : null}
      {order.trackingNumber || order.courier ? <p className="mt-4 text-lg">{order.courier ? <>Courier: <strong>{order.courier}</strong>. </> : null}{order.trackingNumber ? <>Tracking number: <strong>{order.trackingNumber}</strong>.</> : null}</p> : null}

      <div className="mt-8 grid gap-8 md:grid-cols-[1.5fr_1fr]">
        <section aria-labelledby="pieces">
          <h2 id="pieces" className="text-2xl">Pieces</h2>
          <ul className="mt-2">
            {items.map((i) => (
              <li key={i.id} className="grid grid-cols-[4rem_1fr_auto] items-center gap-4 border-b border-line py-3">
                <span className="relative block aspect-[4/5] bg-white">{i.image ? <Image src={i.image} alt="" fill sizes="64px" className="object-contain p-1" /> : null}</span>
                <span><strong>{i.name}</strong><br /><span className="text-sm text-muted">{variantLabel(i)}{i.quantity > 1 ? `, ${i.quantity} pieces` : ""}</span></span>
                <span className="tabular-nums">{money(i.price * i.quantity)}</span>
              </li>
            ))}
          </ul>
          <dl className="mt-3 grid grid-cols-[1fr_auto] gap-y-1 tabular-nums">
            {order.discount ? <><dt>Discount{order.promoCode ? ` (${order.promoCode})` : ""}</dt><dd>-{money(order.discount)}</dd></> : null}
            <dt>Delivery</dt><dd>{order.deliveryFee ? money(order.deliveryFee) : "Free"}</dd>
            <dt className="text-lg font-bold">Total</dt><dd className="text-lg font-bold">{money(order.total)}</dd>
            {receipt ? <><dt className="text-muted">Payment receipt</dt><dd className="text-muted">{receipt}</dd></> : null}
          </dl>
        </section>
        <div className="grid content-start gap-6">
          <section><h2 className="text-2xl">Delivery</h2><p className="mt-1">{deliveryOptions.find((d) => d.id === order.delivery)?.label}</p>{order.address ? <p className="whitespace-pre-line">{order.address}</p> : null}</section>
          <section><h2 className="text-2xl">History</h2><ul className="mt-1 grid gap-2">{events.toReversed().map((e) => <li key={e.id}><span className="text-sm text-muted">{formatDate(e.createdAt, true)}</span><br />{e.note || statusLabels[e.status]}</li>)}</ul></section>
          {chat ? <a href={chat} target="_blank" rel="noopener" className="btn btn-line">Ask about this order on WhatsApp</a> : null}
          <p className="text-sm text-muted">Save this page&apos;s address to come back, or use <Link className="link" href="/track">Track an order</Link>.</p>
        </div>
      </div>
    </div>
  );
}
