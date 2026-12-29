import { eq } from "drizzle-orm";
import type { Metadata } from "next";
import Image from "next/image";
import { notFound } from "next/navigation";
import { markRefunded, resendConfirmation, undoInPersonSale, updateOrder, updateRider } from "@/actions/admin";
import { ActionForm, Field } from "@/components/form";
import { CallIcon, Stars, WhatsAppIcon } from "@/components/icons";
import { deliveryOptions, shop } from "@/config/shop";
import { db } from "@/db";
import { orders } from "@/db/schema";
import { orderUrl, rateUrl } from "@/lib/email";
import { formatDate, money, orderNumber, paymentNames, variantLabel } from "@/lib/format";
import { findOrderByToken, nextStatuses, orderLabel, orderProfit, statusLabels, type OrderStatus } from "@/lib/orders";
import { orderFeedback } from "@/lib/reviews";
import { customerMessage, phoneText, riderMessage, riderPhoneNeeded } from "@/lib/rider";
import { isAdmin, requireStaff } from "@/lib/session";
import { whatsappLink } from "@/lib/whatsapp";

export const metadata: Metadata = { title: "Order" };
const actions: Partial<Record<OrderStatus, string>> = { packed: "Mark as packed", shipped: "Mark as sent", delivered: "Mark as delivered", cancelled: "Cancel order and restock" };
const paymentStatus = { pending: "Waiting", succeeded: "Received", failed: "Failed" };

export default async function AdminOrderPage({ params }: { params: Promise<{ id: string }> }) {
  const owner = isAdmin(await requireStaff());
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const [row] = await db.select({ token: orders.token }).from(orders).where(eq(orders.id, id));
  const { order, items, events, payments } = (row && (await findOrderByToken(row.token))) ?? notFound();
  const number = orderNumber(order.number);
  const inPerson = order.channel === "in_person";
  const profit = orderProfit(order, items);
  const chat = inPerson ? null : whatsappLink(`Hello ${order.name}, this is ${shop.name} about your order ${number} (${statusLabels[order.status].toLowerCase()}). You can follow it here: ${orderUrl(order.token)}`, order.phone);
  const feedback = await orderFeedback(order.id);
  const ask = feedback && !feedback.given ? whatsappLink(`Hello ${order.name}, your ${shop.name} order ${number} was delivered. How did it go? You can rate it here, without an account: ${rateUrl(order.token)}`, order.phone) : null;
  // Cancelling gives money back, so that is for the owner.
  const next = nextStatuses[order.status].filter((s) => owner || s !== "cancelled");
  const phoneNeeded = riderPhoneNeeded(order.delivery);
  const riderFields = (
    <>
      <Field id="courier" label="Rider or courier" defaultValue={order.courier ?? ""} maxLength={60} required />
      <Field id="riderPhone" label={phoneNeeded ? "Rider's phone" : "Rider's phone (optional)"} type="tel" defaultValue={order.riderPhone ? phoneText(order.riderPhone) : ""} maxLength={30} required={phoneNeeded} hint="The customer sees this number until the order is delivered." />
      <Field id="trackingNumber" label={order.trackingNumber ? "Tracking number" : "Courier's own tracking number (optional)"} defaultValue={order.trackingNumber ?? ""} maxLength={60} hint={order.trackingNumber ? undefined : "Leave it empty and the shop makes one."} />
    </>
  );
  const toCustomer = whatsappLink(customerMessage(order), order.phone);
  const toRider = order.riderPhone ? whatsappLink(riderMessage(order, items.reduce((sum, i) => sum + i.quantity, 0)), order.riderPhone) : null;
  return (
    <>
      <h1>Order {number}</h1>
      <p className="mt-1 text-muted">{orderLabel(order)}. {inPerson ? "Sold" : "Placed"} {formatDate(order.createdAt, true)}.</p>
      {order.refundDue ? <form action={markRefunded} className="mt-4 flex flex-wrap items-center justify-between gap-3 bg-red-soft p-4"><input type="hidden" name="orderId" value={order.id} /><p className="text-red"><strong>Refund due.</strong> {owner ? "Send the money back with M-Pesa or Paystack, then mark it here." : "The owner sends the money back."}</p>{owner ? <button className="btn btn-line btn-small">I have refunded it</button> : null}</form> : null}
      <div className="mt-5 grid items-start gap-4 xl:grid-cols-[1.5fr_1fr]">
        <div className="grid gap-4">
          <section className="panel overflow-x-auto">
            <h2>Pieces</h2>
            <table className="table mt-2"><thead><tr><th>Piece</th><th>Option</th><th>Count</th>{owner ? <th>Buying cost</th> : null}<th>Amount</th></tr></thead>
              <tbody>{items.map((i) => <tr key={i.id}><td><span className="flex min-w-44 items-center gap-3"><span className="well block size-14 shrink-0 rounded-sm">{i.image ? <Image src={i.image} alt="" fill sizes="56px" className="object-contain p-1!" /> : null}</span>{i.name}</span></td><td>{variantLabel(i)}</td><td>{i.quantity}</td>{owner ? <td className="whitespace-nowrap">{i.cost === null ? <span className="text-muted">Not known</span> : money(i.cost * i.quantity)}</td> : null}<td className="whitespace-nowrap">{money(i.price * i.quantity)}</td></tr>)}</tbody>
              <tfoot>
                {order.discount ? <tr><td colSpan={owner ? 4 : 3}>Discount ({order.promoCode})</td><td>-{money(order.discount)}</td></tr> : null}
                {inPerson ? null : <tr><td colSpan={owner ? 4 : 3}>Delivery</td><td>{money(order.deliveryFee)}</td></tr>}<tr className="font-medium"><td colSpan={owner ? 4 : 3}>Total</td><td>{money(order.total)}</td></tr>
                {owner && order.paidAt && order.status !== "cancelled" ? <tr><td colSpan={owner ? 4 : 3}>Profit on pieces</td><td className="whitespace-nowrap">{profit === null ? <span className="text-muted">Not known</span> : money(profit)}</td></tr> : null}
              </tfoot>
            </table>
          </section>
          <section className="panel overflow-x-auto"><h2>Payments</h2>
            {payments.length ? <table className="table mt-2"><thead><tr><th>When</th><th>How</th><th>Result</th><th>Receipt</th><th>Amount</th></tr></thead><tbody>{payments.map((p) => <tr key={p.id}><td>{formatDate(p.createdAt, true)}</td><td>{paymentNames[p.provider]}</td><td>{paymentStatus[p.status]}{p.refundedAt ? `, given back ${formatDate(p.refundedAt)}` : ""}{p.message ? `: ${p.message}` : ""}</td><td>{p.receipt}</td><td className="whitespace-nowrap">{money(p.amount)}</td></tr>)}</tbody></table> : <p className="mt-2">None yet.</p>}
          </section>
          <section className="panel"><h2>History</h2><ul className="mt-2 grid gap-1">{events.map((e) => <li key={e.id}><span className="text-muted">{formatDate(e.createdAt, true)}</span> {statusLabels[e.status]}{e.note ? `. ${e.note}` : ""}</li>)}</ul></section>
        </div>
        <div className="grid gap-4">
          {feedback ? (
            <section className="panel"><h2>Customer&apos;s rating</h2>
              {feedback.given ? <><Stars value={feedback.given.rating} size={20} /><p className="text-sm text-muted">{formatDate(feedback.given.at)}</p>{feedback.given.body ? <p className="mt-2 whitespace-pre-line wrap-anywhere">{feedback.given.body}</p> : null}</> : <p>Not rated yet. The customer is asked on the order page.</p>}
              {ask ? <a className="btn btn-line btn-small mt-4" href={ask} target="_blank" rel="noopener">Ask on WhatsApp</a> : null}
            </section>
          ) : null}
          <section className="panel">
            <h2>Customer</h2>
            <p className="mt-2">{order.name}{order.phone ? <><br /><a className="link" href={`tel:+${order.phone}`}>+{order.phone}</a></> : null}{order.otherPhone ? <><br /><a className="link" href={`tel:+${order.otherPhone}`}>+{order.otherPhone}</a></> : null}{order.email ? <><br /><a className="link break-all" href={`mailto:${order.email}`}>{order.email}</a></> : null}</p>
            {inPerson ? null : <p className="mt-3"><strong>{deliveryOptions.find((d) => d.id === order.delivery)?.label ?? order.delivery}</strong><br /><span className="whitespace-pre-line">{order.address}</span></p>}
            {order.notes ? <p className="mt-3">Note: {order.notes}</p> : null}
            {chat ? <a className="btn btn-line btn-small mt-4" href={chat} target="_blank" rel="noopener">Message on WhatsApp</a> : null}
          </section>
          {owner && inPerson && order.status !== "cancelled" ? (
            <section className="panel"><h2>Returned or a mistake?</h2>
              <p className="mb-3">Give the customer their {money(order.total)} back first. Then cancel the sale here: its pieces go back in stock, and it no longer counts in your sales and profit.</p>
              <ActionForm action={undoInPersonSale} submit="Cancel sale and restock" buttonClass="btn btn-line w-full"><input type="hidden" name="orderId" value={order.id} /></ActionForm>
            </section>
          ) : null}
          {order.status === "shipped" ? (
            <section className="panel grid gap-3"><h2>Delivery</h2>
              <p>{order.courier ? <>With <strong>{order.courier}</strong>{order.riderPhone ? <>, <a className="link" href={`tel:+${order.riderPhone}`}>{phoneText(order.riderPhone)}</a></> : null}.<br /></> : null}{order.trackingNumber ? <>Tracking number: <strong>{order.trackingNumber}</strong></> : null}</p>
              {toRider ? <a className="btn btn-line" href={toRider} target="_blank" rel="noopener"><WhatsAppIcon /> Send the rider the customer&apos;s details</a> : null}
              {toCustomer ? <a className="btn btn-line" href={toCustomer} target="_blank" rel="noopener"><WhatsAppIcon /> Send the customer the rider&apos;s details</a> : null}
              {order.riderPhone ? <a className="btn btn-line" href={`tel:+${order.riderPhone}`}><CallIcon /> Call the rider</a> : null}
              <p className="text-sm text-muted">WhatsApp opens with the message already typed. You only press send.</p>
              <details><summary className="link cursor-pointer py-2.5">Change the rider or number</summary>
                <ActionForm action={updateRider} submit="Save delivery details" buttonClass="btn btn-line w-full" className="mt-2 grid gap-3"><input type="hidden" name="orderId" value={order.id} />{riderFields}</ActionForm>
              </details>
            </section>
          ) : null}
          {next.length ? (
            <section className="panel grid gap-5"><h2>Next step</h2>
              {next.map((s) => (
                <ActionForm key={s} action={updateOrder} submit={actions[s]} buttonClass={`btn w-full ${s === "cancelled" ? "btn-line" : "btn-buy"}`} className="grid gap-3">
                  <input type="hidden" name="orderId" value={order.id} /><input type="hidden" name="status" value={s} />
                  {s === "shipped" ? riderFields : null}
                </ActionForm>
              ))}
              <p className="text-sm text-muted">The customer gets an email when the order is sent or cancelled.</p>
            </section>
          ) : null}
          {order.paidAt && !inPerson && order.status !== "cancelled" ? (
            <section className="panel"><p className="mb-3">{order.confirmationSentAt ? `Confirmation email sent ${formatDate(order.confirmationSentAt, true)}.` : "The confirmation email has not been sent."}</p>
              <ActionForm action={resendConfirmation} submit={order.confirmationSentAt ? "Send it again" : "Send it now"} buttonClass="btn btn-line btn-small"><input type="hidden" name="orderId" value={order.id} /></ActionForm></section>
          ) : null}
        </div>
      </div>
    </>
  );
}
