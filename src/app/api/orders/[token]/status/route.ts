import { findOrderByToken } from "@/lib/orders";
import { refreshPayments } from "@/lib/payments";
import { orderSnapshot } from "@/lib/snapshot";

export async function GET(_: Request, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  let found = await findOrderByToken(token);
  if (!found) return new Response(null, { status: 404 });
  if (found.payments.some((p) => p.status === "pending")) {
    await refreshPayments(found.order.id);
    found = (await findOrderByToken(token))!;
  }
  return Response.json({ snapshot: orderSnapshot(found.order, found.payments) }, { headers: { "Cache-Control": "no-store" } });
}
