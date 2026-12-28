import { handleMpesaCallback, isMpesaCallbackKey } from "@/lib/payments";

/** Safaricom reports the result of an M-Pesa prompt here. */
export async function POST(request: Request, { params }: { params: Promise<{ paymentId: string; key: string }> }) {
  const { paymentId, key } = await params;
  if (!isMpesaCallbackKey(paymentId, key)) return new Response(null, { status: 404 });
  const body = await request.json().catch(() => null);
  await handleMpesaCallback(paymentId, body);
  return Response.json({ ResultCode: 0, ResultDesc: "Accepted" });
}
