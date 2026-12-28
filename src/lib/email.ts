import { Resend } from "resend";
import { shop } from "@/config/shop";
import type { orderItems, orders } from "@/db/schema";
import { money, orderNumber, variantLabel } from "./format";

const escape = (text: string) =>
  text.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

type Email = { to: string; subject: string; html: string; text: string };

/** Sends through Resend. Without a key, the email is printed to the server log instead. */
export async function sendEmail(email: Email): Promise<boolean> {
  const key = process.env.RESEND_API_KEY;
  const from = process.env.EMAIL_FROM;
  if (!key || !from) {
    if (process.env.NODE_ENV !== "test") console.info(`[email not sent: no RESEND_API_KEY or EMAIL_FROM] ${email.subject}\n${email.text}`);
    return false;
  }
  try {
    const { error } = await new Resend(key).emails.send({ from, ...email, ...(shop.supportEmail ? { replyTo: shop.supportEmail } : {}) });
    if (error) console.error("Email failed", error.name, error.message);
    return !error;
  } catch (error) {
    console.error("Email failed", error);
    return false;
  }
}

function layout(heading: string, body: string, button?: { label: string; href: string }) {
  return `<!doctype html><html><body style="margin:0;background:#f5f5f5;font-family:Arial,Helvetica,sans-serif;color:#111111">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="100%" style="max-width:560px;background:#ffffff" cellpadding="0" cellspacing="0">
<tr><td style="background:#333333;color:#dfa513;padding:18px 24px;font-size:24px;font-weight:bold;text-transform:uppercase">${escape(shop.name)}</td></tr>
<tr><td style="padding:24px;font-size:16px;line-height:1.5"><h1 style="font-size:22px;margin:0 0 12px">${escape(heading)}</h1>${body}
${button ? `<p style="margin:24px 0 8px"><a href="${escape(button.href)}" style="background:#20a559;border-radius:8px;text-transform:uppercase;color:#ffffff;padding:12px 20px;text-decoration:none;font-weight:bold;display:inline-block">${escape(button.label)}</a></p>` : ""}
</td></tr></table></td></tr></table></body></html>`;
}

export function simpleEmail(to: string, subject: string, paragraph: string, button?: { label: string; href: string }): Email {
  return {
    to,
    subject,
    html: layout(subject, `<p>${escape(paragraph)}</p>`, button),
    text: `${paragraph}${button ? `\n\n${button.label}: ${button.href}` : ""}`,
  };
}

type Order = typeof orders.$inferSelect;
type Item = typeof orderItems.$inferSelect;
export const orderUrl = (token: string) => `${shop.url}/orders/${token}`;

/** Where a customer rates a delivered order. It works without an account. */
export const rateUrl = (token: string) => `${orderUrl(token)}#rate`;

export const ratingEmail = (order: Order) =>
  simpleEmail(order.email, `How was order ${orderNumber(order.number)}?`, `Hi ${order.name}, your order was delivered. Tell us how it went. It takes a minute, and you do not need an account.`, { label: "Rate your order", href: rateUrl(order.token) });

export function orderConfirmationEmail(order: Order, items: Item[]): Email {
  const number = orderNumber(order.number);
  const rows: [string, string][] = [
    ["Subtotal", money(order.subtotal)],
    ...(order.discount ? ([["Discount", `-${money(order.discount)}`]] as [string, string][]) : []),
    ["Delivery", order.deliveryFee ? money(order.deliveryFee) : "Free"],
    ["Total paid", money(order.total)],
  ];
  const cell = "padding:8px 0;border-bottom:1px solid #dddddd";
  const html = `<p>Hi ${escape(order.name)}, we have your payment and we are getting order ${number} ready.</p>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="font-size:15px">
${items.map((i) => `<tr><td style="${cell}">${escape(i.name)}<br><span style="color:#555555">${escape(variantLabel(i))} × ${i.quantity}</span></td><td align="right" style="${cell}">${money(i.price * i.quantity)}</td></tr>`).join("")}
${rows.map(([k, v], n) => `<tr><td style="padding:6px 0${n === rows.length - 1 ? ";font-weight:bold" : ""}">${k}</td><td align="right" style="padding:6px 0${n === rows.length - 1 ? ";font-weight:bold" : ""}">${v}</td></tr>`).join("")}
</table>${order.address ? `<p>Going to: ${escape(order.address)}</p>` : ""}`;
  const text = [
    `Hi ${order.name}, we have your payment and we are getting order ${number} ready.`,
    "",
    ...items.map((i) => `${i.quantity} x ${i.name} (${variantLabel(i)}): ${money(i.price * i.quantity)}`),
    "",
    ...rows.map(([k, v]) => `${k}: ${v}`),
    "",
    `Track your order: ${orderUrl(order.token)}`,
  ].join("\n");
  return {
    to: order.email,
    subject: `Order ${number} confirmed`,
    html: layout(`Order ${number} confirmed`, html, { label: "Track your order", href: orderUrl(order.token) }),
    text,
  };
}
