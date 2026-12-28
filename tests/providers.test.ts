import { eq } from "drizzle-orm";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { shop } from "@/config/shop";
import { db } from "@/db";
import { orders, payments } from "@/db/schema";
import { placeOrder } from "@/lib/orders";
import { availableMethods, isMpesaCallbackKey, refreshPayments, startPayment, verifyCardPayment } from "@/lib/payments";
import { details, makeCart, makeProduct, reset } from "./helpers";

/** Stands in for Safaricom and Paystack. `reply` maps part of an address to the JSON it answers with. */
let reply: Record<string, object>;
let sent: { url: string; body: Record<string, unknown> }[];

beforeEach(async () => {
  await reset();
  sent = [];
  reply = { "/oauth/": { access_token: "t", expires_in: "3599" } };
  vi.stubGlobal("fetch", async (url: string, init?: RequestInit) => {
    sent.push({ url, body: init?.body ? JSON.parse(String(init.body)) : {} });
    const key = Object.keys(reply).find((k) => url.includes(k));
    if (!key) throw new Error("No answer");
    return Response.json(reply[key]);
  });
  for (const [k, v] of Object.entries({ MPESA_CONSUMER_KEY: "k", MPESA_CONSUMER_SECRET: "s", MPESA_SHORTCODE: "174379", MPESA_PASSKEY: "p" })) vi.stubEnv(k, v);
  vi.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); vi.restoreAllMocks(); });

const newOrder = async () => placeOrder(await makeCart([(await makeProduct()).variant.id]), null, details);
const statusOf = async (id: string) => (await db.select().from(orders).where(eq(orders.id, id)))[0].status;
const age = () => db.update(payments).set({ createdAt: new Date(Date.now() - 60_000), checkedAt: null });

describe("M-Pesa", () => {
  it("sends the prompt with the right details and a callback address of its own", async () => {
    reply["/stkpush/"] = { ResponseCode: "0", CheckoutRequestID: "ws_CO_1" };
    const order = await newOrder();
    expect(await startPayment(order, "mpesa", "254712345678")).toBeNull();
    const { body } = sent.at(-1)!;
    expect(body).toMatchObject({ Amount: 1250, PartyA: "254712345678", PartyB: "174379", TransactionType: "CustomerPayBillOnline", AccountReference: "K00001" });
    const [id, key] = String(body.CallBackURL).split("/").slice(-2);
    expect(isMpesaCallbackKey(id, key)).toBe(true);
    await expect(startPayment(order, "mpesa", "254712345678")).rejects.toThrow("already on its way");
  });

  it("settles from a status check when the callback never comes", async () => {
    reply["/stkpush/"] = { ResponseCode: "0", CheckoutRequestID: "ws_CO_1" };
    const order = await newOrder();
    await startPayment(order, "mpesa", "254712345678");
    await age();
    reply["/stkpushquery/"] = { errorCode: "500.001.1001", errorMessage: "The transaction is being processed" };
    await refreshPayments(order.id);
    expect(await statusOf(order.id)).toBe("pending_payment");
    expect((await db.select().from(payments))[0].status).toBe("pending");
    await age();
    reply["/stkpushquery/"] = { ResponseCode: "0", ResultCode: "0" };
    await refreshPayments(order.id);
    expect(await statusOf(order.id)).toBe("paid");
  });

  it("explains a refusal and lets the customer try again", async () => {
    reply["/stkpush/"] = { errorCode: "400.002.02", errorMessage: "Bad Request" };
    const order = await newOrder();
    await expect(startPayment(order, "mpesa", "254712345678")).rejects.toThrow("did not accept");
    reply["/stkpush/"] = { ResponseCode: "0", CheckoutRequestID: "ws_CO_2" };
    await startPayment(order, "mpesa", "254712345678");
  });
});

describe("cards", () => {
  const start = async () => {
    reply["/transaction/initialize"] = { status: true, message: "ok", data: { authorization_url: "https://checkout.paystack.com/x" } };
    const order = await newOrder();
    const url = await startPayment(order, "card", "");
    return { order, url, reference: String(sent.at(-1)!.body.reference) };
  };
  const answer = (data: object) => { reply["/transaction/verify/"] = { status: true, message: "ok", data }; };

  it("asks for the total in cents and sends the customer to Paystack", async () => {
    const { url } = await start();
    expect(url).toBe("https://checkout.paystack.com/x");
    expect(sent.at(-1)!.body).toMatchObject({ amount: 125_000, currency: "KES", channels: ["card"] });
  });
  it("marks the order paid only when Paystack says so, in shillings and in full", async () => {
    const { order, reference } = await start();
    answer({ status: "abandoned", amount: 125_000, currency: "KES" });
    await verifyCardPayment(reference);
    answer({ status: "success", amount: 125_000, currency: "NGN" });
    await verifyCardPayment(reference);
    expect(await statusOf(order.id)).toBe("pending_payment");
    answer({ status: "success", amount: 125_000, currency: "KES" });
    await verifyCardPayment(reference);
    expect(await statusOf(order.id)).toBe("paid");
  });
});

it("never offers test payments on the live site or next to real M-Pesa", () => {
  vi.stubEnv("PAYMENTS_DEMO", "true");
  expect(availableMethods()).toEqual(["mpesa", "card"]);
  vi.stubEnv("MPESA_PASSKEY", "");
  expect(availableMethods()).toEqual(["card", "demo"]);
  vi.stubEnv("VERCEL_ENV", "production");
  expect(availableMethods()).toEqual(["card"]);
  // A site that is marked as a test shop may take them, because it says so on every page.
  Object.assign(shop, { isTest: true });
  expect(availableMethods()).toEqual(["card", "demo"]);
  Object.assign(shop, { isTest: false });
});
