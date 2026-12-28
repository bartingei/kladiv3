import { isPaystackSignature, verifyPaystackPayment } from "@/lib/payments";

/** Paystack webhook. A failure answers 500, so Paystack sends the notice again. */
export async function POST(request: Request) {
  const raw = await request.text();
  if (!isPaystackSignature(raw, request.headers.get("x-paystack-signature"))) {
    console.warn("Paystack notice refused: the signature does not match PAYSTACK_SECRET_KEY");
    return new Response(null, { status: 401 });
  }
  const event = JSON.parse(raw) as { event?: string; data?: { reference?: string } };
  console.info("Paystack notice", event.event, event.data?.reference);
  if (event.event === "charge.success" && event.data?.reference) await verifyPaystackPayment(event.data.reference);
  return new Response(null, { status: 200 });
}
