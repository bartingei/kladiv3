import { and, desc, eq, ilike, or, type SQL } from "drizzle-orm";
import type { Metadata } from "next";
import Link from "next/link";
import { db } from "@/db";
import { orders } from "@/db/schema";
import { formatDate, money, normalisePhone, orderNumber, parseOrderNumber } from "@/lib/format";
import { orderLabel, releaseExpiredOrders, statusLabels, type OrderStatus } from "@/lib/orders";
import { requireAdmin } from "@/lib/session";

export const metadata: Metadata = { title: "Orders" };
const PAGE = 50;

export default async function OrdersPage({ searchParams }: { searchParams: Promise<{ status?: string; q?: string; page?: string }> }) {
  await requireAdmin();
  await releaseExpiredOrders();
  const { status = "", q = "", page: rawPage } = await searchParams;
  const page = Math.max(1, Number.parseInt(rawPage ?? "1", 10) || 1);
  const filters: (SQL | undefined)[] = [];
  if (status === "refunds") filters.push(eq(orders.refundDue, true));
  else if (status === "in_person") filters.push(eq(orders.channel, "in_person"));
  else if (Object.hasOwn(statusLabels, status)) filters.push(eq(orders.status, status as OrderStatus));
  const text = q.trim();
  if (text) {
    const like = `%${text.replace(/[\\%_]/g, "\\$&")}%`;
    const [number, phone] = [parseOrderNumber(text), normalisePhone(text)];
    filters.push(or(ilike(orders.name, like), ilike(orders.email, like), number ? eq(orders.number, number) : undefined, phone ? eq(orders.phone, phone) : undefined));
  }
  const list = await db.select().from(orders).where(and(...filters)).orderBy(desc(orders.createdAt)).limit(PAGE + 1).offset((page - 1) * PAGE);
  const href = (p: number) => `/admin/orders?${new URLSearchParams({ status, q: text, page: String(p) })}`;
  return (
    <>
      <h1>Orders</h1>
      <form className="mt-5 flex flex-wrap items-end gap-3">
        <label className="label">Show<select name="status" defaultValue={status} className="field mt-1"><option value="">All orders</option>{Object.entries(statusLabels).map(([k, v]) => <option key={k} value={k}>{v}</option>)}<option value="in_person">Sold in person</option><option value="refunds">Refunds due</option></select></label>
        <label className="label min-w-52 flex-1">Number, name, phone or email<input name="q" type="search" defaultValue={text} className="field mt-1" /></label>
        <button className="btn btn-line mb-1">Search</button>
      </form>
      <div className="panel mt-5 overflow-x-auto !p-0">
        <table className="table">
          <thead><tr><th>Order</th><th>Customer</th><th>Placed</th><th>Status</th><th>Total</th></tr></thead>
          <tbody>
            {list.slice(0, PAGE).map((o) => (
              <tr key={o.id}><td><Link className="link font-medium" href={`/admin/orders/${o.id}`}>{orderNumber(o.number)}</Link></td><td>{o.name}</td><td className="whitespace-nowrap">{formatDate(o.createdAt, true)}</td><td>{orderLabel(o)}{o.refundDue ? <strong className="text-red"> · refund due</strong> : null}</td><td className="whitespace-nowrap">{money(o.total)}</td></tr>
            ))}
          </tbody>
        </table>
        {list.length ? null : <p className="p-4">No orders match.</p>}
      </div>
      <div className="mt-4 flex justify-between">{page > 1 ? <Link className="btn btn-line" href={href(page - 1)}>Newer</Link> : <span />}{list.length > PAGE ? <Link className="btn btn-line" href={href(page + 1)}>Older</Link> : null}</div>
    </>
  );
}
