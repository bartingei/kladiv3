import { and, eq, gt, inArray } from "drizzle-orm";
import { db } from "@/db";
import { orders, payments } from "@/db/schema";
import { releaseExpiredOrders } from "@/lib/orders";
import { refreshPayments } from "@/lib/payments";

/** For a scheduler. Settles payments whose notice never came, then frees items from unpaid orders. */
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) return new Response(null, { status: 401 });
  const open = await db.selectDistinct({ id: orders.id }).from(orders).innerJoin(payments, eq(payments.orderId, orders.id))
    .where(and(eq(payments.status, "pending"), inArray(orders.status, ["pending_payment", "cancelled"]), gt(orders.createdAt, new Date(Date.now() - 2 * 86_400_000)))).limit(50);
  for (const { id } of open) await refreshPayments(id);
  return Response.json({ checked: open.length, released: await releaseExpiredOrders() });
}
