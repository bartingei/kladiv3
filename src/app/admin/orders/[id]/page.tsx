import { eq } from "drizzle-orm";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { markRefunded, resendConfirmation, updateOrder } from "@/actions/admin";
import { ActionForm, Field } from "@/components/form";
import { deliveryOptions, shop } from "@/config/shop";
import { db } from "@/db";
import { orders } from "@/db/schema";
import { orderUrl } from "@/lib/email";
import { formatDate, money, orderNumber, variantLabel } from "@/lib/format";
import { findOrderByToken, nextStatuses, statusLabels, type OrderStatus } from "@/lib/orders";
import { requireAdmin } from "@/lib/session";
import { whatsappLink } from "@/lib/whatsapp";

export const metadata: Metadata = { title: "Order" };
const actions: Partial<Record<OrderStatus, string>> = { packed: "Mark as packed", shipped: "Mark as sent", delivered: "Mark as delivered", cancelled: "Cancel order and restock" };
const paymentStatus = { pending: "Waiting", succeeded: "Received", failed: "Failed" };

export default async function AdminOrderPage({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const [row] = await db.select({ token: orders.token }).from(orders).where(eq(orders.id, id));
  const { order, items, events, payments } = (row && (await findOrderByToken(row.token))) ?? notFound();
  const number = orderNumber(order.number);
  const chat = whatsappLink(`Hello ${order.name}, this is ${shop.name} about your order ${number} (${statusLabels[order.status].toLowerCase()}). You can follow it here: ${orderUrl(order.token)}`, order.phone);
  return (
    <>
      <h1 className="text-4xl">Order {number}</h1>
      <p className="mt-1 text-muted">{statusLabels[order.status]}. Placed {formatDate(order.createdAt, true)}.</p>
      {order.refundDue ? <form action={markRefunded} className="mt-4 flex flex-wrap items-center justify-between gap-3 bg-red-soft p-4"><input type="hidden" name="orderId" value={order.id} /><p className="text-red"><strong>Refund due.</strong> Send the money back with M-Pesa or Paystack, then mark it here.</p><button className="btn btn-line btn-small">I have refunded it</button></form> : null}
      <div className="mt-5 grid items-start gap-4 xl:grid-cols-[1.5fr_1fr]">
        <div className="grid gap-4">
          <section className="panel overflow-x-auto">
            <h2 className="text-2xl">Pieces</h2>
            <table className="table mt-2"><thead><tr><th>Piece</th><th>Option</th><th>Count</th><th>Amount</th></tr></thead>
              <tbody>{items.map((i) => <tr key={i.id}><td>{i.name}</td><td>{variantLabel(i)}</td><td>{i.quantity}</td><td className="whitespace-nowrap">{money(i.price * i.quantity)}</td></tr>)}</tbody>
              <tfoot>
                {order.discount ? <tr><td colSpan={3}>Discount ({order.promoCode})</td><td>-{money(order.discount)}</td></tr> : null}
                <tr><td colSpan={3}>Delivery</td><td>{money(order.deliveryFee)}</td></tr><tr className="font-bold"><td colSpan={3}>Total</td><td>{money(order.total)}</td></tr>
              </tfoot>
            </table>
          </section>
          <section className="panel overflow-x-auto"><h2 className="text-2xl">Payments</h2>
            {payments.length ? <table className="table mt-2"><thead><tr><th>When</th><th>How</th><th>Result</th><th>Receipt</th><th>Amount</th></tr></thead><tbody>{payments.map((p) => <tr key={p.id}><td>{formatDate(p.createdAt, true)}</td><td>{{ mpesa: "M-Pesa", card: "Card", demo: "Test" }[p.provider]}</td><td>{paymentStatus[p.status]}{p.message ? `: ${p.message}` : ""}</td><td>{p.receipt}</td><td className="whitespace-nowrap">{money(p.amount)}</td></tr>)}</tbody></table> : <p className="mt-2">None yet.</p>}
          </section>
          <section className="panel"><h2 className="text-2xl">History</h2><ul className="mt-2 grid gap-1">{events.map((e) => <li key={e.id}><span className="text-muted">{formatDate(e.createdAt, true)}</span> {statusLabels[e.status]}{e.note ? `. ${e.note}` : ""}</li>)}</ul></section>
        </div>
        <div className="grid gap-4">
          <section className="panel">
            <h2 className="text-2xl">Customer</h2>
            <p className="mt-2">{order.name}<br /><a className="link" href={`tel:+${order.phone}`}>+{order.phone}</a><br /><a className="link break-all" href={`mailto:${order.email}`}>{order.email}</a></p>
            <p className="mt-3"><strong>{deliveryOptions.find((d) => d.id === order.delivery)?.label ?? order.delivery}</strong><br /><span className="whitespace-pre-line">{order.address}</span></p>
            {order.notes ? <p className="mt-3">Note: {order.notes}</p> : null}
            {chat ? <a className="btn btn-line btn-small mt-4" href={chat} target="_blank" rel="noopener">Message on WhatsApp</a> : null}
          </section>
          {nextStatuses[order.status].length ? (
            <section className="panel grid gap-5"><h2 className="text-2xl">Next step</h2>
              {nextStatuses[order.status].map((s) => (
                <ActionForm key={s} action={updateOrder} submit={actions[s]} buttonClass={`btn w-full ${s === "cancelled" ? "btn-line" : "btn-buy"}`} className="grid gap-3">
                  <input type="hidden" name="orderId" value={order.id} /><input type="hidden" name="status" value={s} />
                  {s === "shipped" ? <><Field id="courier" label="Courier or rider" maxLength={60} /><Field id="trackingNumber" label="Tracking number (optional)" maxLength={60} /></> : null}
                </ActionForm>
              ))}
              <p className="text-sm text-muted">The customer gets an email when the order is sent or cancelled.</p>
            </section>
          ) : null}
          {order.paidAt && order.status !== "cancelled" ? (
            <section className="panel"><p className="mb-3">{order.confirmationSentAt ? `Confirmation email sent ${formatDate(order.confirmationSentAt, true)}.` : "The confirmation email has not been sent."}</p>
              <ActionForm action={resendConfirmation} submit={order.confirmationSentAt ? "Send it again" : "Send it now"} buttonClass="btn btn-line btn-small"><input type="hidden" name="orderId" value={order.id} /></ActionForm></section>
          ) : null}
        </div>
      </div>
    </>
  );
}
