import { createHmac, randomUUID, timingSafeEqual } from "node:crypto";
import { and, eq, isNull, lt, or } from "drizzle-orm";
import { shop } from "@/config/shop";
import { db } from "@/db";
import { payments } from "@/db/schema";
import { UserError } from "./errors";
import { orderNumber } from "./format";
import { recordPaymentFailure, recordPaymentSuccess, type Order } from "./orders";

export type PaymentMethod = "mpesa" | "card" | "demo";

const env = process.env;
const mpesaReady = () =>
  Boolean(env.MPESA_CONSUMER_KEY && env.MPESA_CONSUMER_SECRET && env.MPESA_SHORTCODE && env.MPESA_PASSKEY && env.MPESA_CALLBACK_SECRET);
/** Test payments are never offered on the live site, even if the switch is left on, unless the whole site is marked as a test shop. */
const demoReady = () => env.PAYMENTS_DEMO === "true" && (env.VERCEL_ENV !== "production" || shop.isTest) && !mpesaReady();

export function availableMethods(): PaymentMethod[] {
  return [
    ...(mpesaReady() ? (["mpesa"] as const) : []),
    ...(env.PAYSTACK_SECRET_KEY ? (["card"] as const) : []),
    ...(demoReady() ? (["demo"] as const) : []),
  ];
}

const sameText = (a: string, b: string) => {
  const [x, y] = [Buffer.from(a), Buffer.from(b)];
  return x.length === y.length && timingSafeEqual(x, y);
};

/* ---------- M-Pesa (Safaricom Daraja, "M-Pesa Express" prompt) ---------- */

const daraja = () => (env.MPESA_ENV === "live" ? "https://api.safaricom.co.ke" : "https://sandbox.safaricom.co.ke");
let darajaToken: { value: string; expires: number } | null = null;

async function getDarajaToken() {
  if (darajaToken && darajaToken.expires > Date.now()) return darajaToken.value;
  const basic = Buffer.from(`${env.MPESA_CONSUMER_KEY}:${env.MPESA_CONSUMER_SECRET}`).toString("base64");
  const res = await fetch(`${daraja()}/oauth/v1/generate?grant_type=client_credentials`, {
    headers: { Authorization: `Basic ${basic}` }, signal: AbortSignal.timeout(15_000), cache: "no-store",
  });
  if (!res.ok) throw new Error(`M-Pesa sign-in failed with ${res.status}`);
  const data = (await res.json()) as { access_token: string; expires_in: string };
  darajaToken = { value: data.access_token, expires: Date.now() + (Number(data.expires_in) - 120) * 1000 };
  return darajaToken.value;
}

async function callDaraja(path: string, body: object) {
  const res = await fetch(`${daraja()}${path}`, {
    method: "POST",
    headers: { Authorization: `Bearer ${await getDarajaToken()}`, "Content-Type": "application/json" },
    body: JSON.stringify(body), signal: AbortSignal.timeout(20_000), cache: "no-store",
  });
  return (await res.json().catch(() => ({}))) as Record<string, string | undefined>;
}

export function darajaPassword(date = new Date()) {
  // East Africa Time, as yyyyMMddHHmmss.
  const timestamp = new Date(date.getTime() + 3 * 3600_000).toISOString().replace(/\D/g, "").slice(0, 14);
  const raw = `${env.MPESA_SHORTCODE}${env.MPESA_PASSKEY}${timestamp}`;
  return { Timestamp: timestamp, Password: Buffer.from(raw).toString("base64") };
}

/**
 * Safaricom does not sign its callbacks, so each payment gets its own callback address that cannot be guessed.
 */
export const mpesaCallbackKey = (paymentId: string) =>
  createHmac("sha256", env.MPESA_CALLBACK_SECRET ?? "").update(paymentId).digest("hex");
export const isMpesaCallbackKey = (paymentId: string, key: string) =>
  Boolean(env.MPESA_CALLBACK_SECRET) && sameText(key, mpesaCallbackKey(paymentId));

const mpesaMessages: Record<string, string> = {
  "1": "There was not enough money in the M-Pesa account.",
  "1019": "The M-Pesa prompt expired before a PIN was entered.",
  "1032": "The M-Pesa prompt was cancelled.",
  "1037": "We could not reach the phone. Check that it is on and has signal.",
  "2001": "The M-Pesa PIN was wrong.",
};
export const mpesaMessage = (code: string) => mpesaMessages[code] ?? "M-Pesa could not complete the payment.";

export async function handleMpesaCallback(paymentId: string, body: unknown) {
  const callback = (body as { Body?: { stkCallback?: {
    ResultCode?: number; CallbackMetadata?: { Item?: { Name: string; Value?: string | number }[] };
  } } })?.Body?.stkCallback;
  if (!callback || callback.ResultCode === undefined) return;
  if (Number(callback.ResultCode) !== 0) return recordPaymentFailure(paymentId, mpesaMessage(String(callback.ResultCode)));
  const item = (name: string) => callback.CallbackMetadata?.Item?.find((i) => i.Name === name)?.Value;
  const amount = Number(item("Amount"));
  if (!Number.isFinite(amount)) return;
  await recordPaymentSuccess(paymentId, Math.round(amount), item("MpesaReceiptNumber")?.toString() ?? null);
}

async function startMpesa(order: Order, phone: string) {
  const id = randomUUID();
  await db.insert(payments).values({ id, orderId: order.id, provider: "mpesa", reference: `starting-${id}`, amount: order.total });
  const response = await callDaraja("/mpesa/stkpush/v1/processrequest", {
    BusinessShortCode: env.MPESA_SHORTCODE,
    ...darajaPassword(),
    TransactionType: env.MPESA_TILL_NUMBER ? "CustomerBuyGoodsOnline" : "CustomerPayBillOnline",
    Amount: order.total,
    PartyA: phone,
    PartyB: env.MPESA_TILL_NUMBER || env.MPESA_SHORTCODE,
    PhoneNumber: phone,
    CallBackURL: `${shop.url}/api/payments/callback/${id}/${mpesaCallbackKey(id)}`,
    AccountReference: orderNumber(order.number),
    TransactionDesc: "Shop order",
  }).catch((error) => {
    // The request may still have reached Safaricom, so the payment stays open and its callback can settle it.
    console.error("M-Pesa prompt failed", error);
    throw new UserError("M-Pesa is not answering right now. If you get a prompt, enter your PIN. If not, try again in a minute.");
  });
  if (response.ResponseCode !== "0" || !response.CheckoutRequestID) {
    console.error("M-Pesa refused the prompt", response.errorCode ?? response.ResponseCode, response.errorMessage ?? response.ResponseDescription);
    await recordPaymentFailure(id, "M-Pesa did not accept the request.");
    throw new UserError("M-Pesa did not accept the request. Check the phone number and try again.");
  }
  await db.update(payments).set({ reference: response.CheckoutRequestID }).where(eq(payments.id, id));
}

/* ---------- Cards (Paystack hosted page) ---------- */

async function callPaystack<T>(path: string, body?: object) {
  const res = await fetch(`https://api.paystack.co${path}`, {
    method: body ? "POST" : "GET",
    headers: { Authorization: `Bearer ${env.PAYSTACK_SECRET_KEY}`, "Content-Type": "application/json" },
    body: body && JSON.stringify(body), signal: AbortSignal.timeout(20_000), cache: "no-store",
  });
  const data = (await res.json().catch(() => null)) as { status: boolean; message: string; data: T } | null;
  if (!res.ok || !data?.status) throw new Error(`Paystack ${path} failed: ${data?.message ?? res.status}`);
  return data.data;
}

export const isPaystackSignature = (rawBody: string, signature: string | null) =>
  Boolean(env.PAYSTACK_SECRET_KEY && signature) &&
  sameText(createHmac("sha512", env.PAYSTACK_SECRET_KEY!).update(rawBody).digest("hex"), signature!);

async function startCard(order: Order) {
  const id = randomUUID();
  await db.insert(payments).values({ id, orderId: order.id, provider: "card", reference: id, amount: order.total });
  try {
    const { authorization_url } = await callPaystack<{ authorization_url: string }>("/transaction/initialize", {
      email: order.email, amount: order.total * 100, currency: "KES", reference: id, channels: ["card"],
      callback_url: `${shop.url}/orders/${order.token}`,
      metadata: { order: orderNumber(order.number), cancel_action: `${shop.url}/orders/${order.token}` },
    });
    return authorization_url;
  } catch (error) {
    console.error(error);
    await recordPaymentFailure(id, "The card page could not be opened.");
    throw new UserError("The card page could not be opened. Please try again.");
  }
}

/** Asks Paystack itself what happened, instead of trusting the browser or the notice. */
export async function verifyCardPayment(reference: string) {
  const [payment] = await db.select().from(payments).where(and(eq(payments.reference, reference), eq(payments.provider, "card")));
  if (!payment || payment.status === "succeeded") return;
  const result = await callPaystack<{ status: string; amount: number; currency: string; gateway_response?: string }>(
    `/transaction/verify/${encodeURIComponent(reference)}`,
  );
  if (result.status === "success" && result.currency === "KES") await recordPaymentSuccess(payment.id, result.amount / 100, reference);
  else if (result.status === "failed" || result.status === "reversed") await recordPaymentFailure(payment.id, "The card was declined.");
}

/* ---------- Shared ---------- */

const PROMPT_SECONDS = 90;

/** Starts a payment. Returns the address of the card page when the customer has to go there. */
export async function startPayment(order: Order, method: PaymentMethod, phone: string): Promise<string | null> {
  if (order.status !== "pending_payment" || order.expiresAt < new Date()) throw new UserError("This order can no longer be paid. Please place it again.");
  if (!availableMethods().includes(method)) throw new UserError("That way to pay is not available right now.");
  if (method === "card") return startCard(order);
  if (method === "demo") {
    const id = randomUUID();
    await db.insert(payments).values({ id, orderId: order.id, provider: "demo", reference: `demo-${id}`, amount: order.total });
    await recordPaymentSuccess(id, order.total, `TEST${id.slice(0, 6).toUpperCase()}`);
    return null;
  }
  const open = await db.select({ createdAt: payments.createdAt }).from(payments)
    .where(and(eq(payments.orderId, order.id), eq(payments.provider, "mpesa"), eq(payments.status, "pending")));
  if (open.some((p) => Date.now() - p.createdAt.getTime() < PROMPT_SECONDS * 1000))
    throw new UserError("A prompt is already on its way to the phone. Wait a minute before asking for another.");
  await startMpesa(order, phone);
  return null;
}

/** Checks open payments with the provider, at most once every 8 seconds each. */
export async function refreshPayments(orderId: string) {
  const due = await db.update(payments).set({ checkedAt: new Date() }).where(and(
    eq(payments.orderId, orderId), eq(payments.status, "pending"),
    lt(payments.createdAt, new Date(Date.now() - 8_000)),
    or(isNull(payments.checkedAt), lt(payments.checkedAt, new Date(Date.now() - 8_000))),
  )).returning();
  for (const payment of due) {
    try {
      if (payment.provider === "card") await verifyCardPayment(payment.reference);
      if (payment.provider === "mpesa" && !payment.reference.startsWith("starting-") && mpesaReady()) {
        const result = await callDaraja("/mpesa/stkpushquery/v1/query", {
          BusinessShortCode: env.MPESA_SHORTCODE, ...darajaPassword(), CheckoutRequestID: payment.reference,
        });
        // No ResultCode, or 4999, means the customer has not finished with the prompt yet.
        if (result.ResultCode === "0") await recordPaymentSuccess(payment.id, payment.amount, null);
        else if (result.ResultCode && result.ResultCode !== "4999") await recordPaymentFailure(payment.id, mpesaMessage(result.ResultCode));
      }
    } catch (error) {
      console.error("Payment check failed", error);
    }
  }
}
