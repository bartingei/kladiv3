import Link from "next/link";
import { RangeNav } from "@/components/admin/range-nav";
import { SalesChart } from "@/components/admin/sales-chart";
import { readRange, salesReport, todo } from "@/lib/analytics";
import { money, paymentNames } from "@/lib/format";
import { requireAdmin } from "@/lib/session";

function Stat({ label, value, now, before }: { label: string; value: string; now: number; before: number }) {
  const change = before > 0 ? Math.round(((now - before) / before) * 100) : null;
  return (
    <div className="panel">
      <dt className="text-muted">{label}</dt>
      <dd className="mt-1 text-3xl font-bold">{value}</dd>
      <dd className="mt-1 text-sm text-muted">{change === null ? "Nothing to compare with yet" : change === 0 ? "Same as the period before" : `${Math.abs(change)}% ${change > 0 ? "more" : "less"} than the period before`}</dd>
    </div>
  );
}

function Bars({ title, rows }: { title: string; rows: { name: string; value: number; note?: string }[] }) {
  const max = Math.max(1, ...rows.map((r) => r.value));
  return (
    <section className="panel">
      <h2>{title}</h2>
      {rows.length ? (
        <ul className="mt-3 grid gap-3">
          {rows.map((r) => (
            <li key={r.name}>
              <p className="flex justify-between gap-3"><span>{r.name}{r.note ? <span className="text-sm text-muted"> {r.note}</span> : null}</span><span className="shrink-0 font-semibold tabular-nums">{money(r.value)}</span></p>
              <div className="mt-1 h-2 rounded-r-[4px] bg-green" style={{ width: `${(r.value / max) * 100}%` }} />
            </li>
          ))}
        </ul>
      ) : <p className="mt-2 text-muted">No sales in this period.</p>}
    </section>
  );
}

export default async function Dashboard({ searchParams }: { searchParams: Promise<{ days?: string }> }) {
  await requireAdmin();
  const { days } = await searchParams;
  const range = readRange(days);
  const [r, t] = await Promise.all([salesReport(range), todo()]);
  const average = (s: { revenue: number; orders: number }) => (s.orders ? s.revenue / s.orders : 0);
  const jobs = [
    [t.toPack, "to pack", "/admin/orders?status=paid"], [t.toShip, "to send", "/admin/orders?status=packed"], [t.refunds, t.refunds === 1 ? "refund due" : "refunds due", "/admin/orders?status=refunds"],
    [t.reviews, t.reviews === 1 ? "review to check" : "reviews to check", "/admin/reviews"], [t.messages, t.messages === 1 ? "message" : "messages", "/admin/messages"],
  ] as const;
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1>Dashboard</h1>
        <RangeNav path="/admin" range={range} />
      </div>
      <ul className="mt-5 flex flex-wrap gap-2">
        {jobs.some(([n]) => n) ? jobs.filter(([n]) => n).map(([n, what, href]) => <li key={what}><Link href={href} className="btn btn-small btn-line">{n} {what}</Link></li>) : <li className="text-muted">Nothing is waiting for you.</li>}
      </ul>
      <dl className="mt-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <Stat label="Sales" value={money(r.now.revenue)} now={r.now.revenue} before={r.previous.revenue} />
        <Stat label="Profit on pieces" value={money(r.now.profit)} now={r.now.profit} before={r.previous.profit} />
        <Stat label="Sold in person" value={money(r.now.inPerson)} now={r.now.inPerson} before={r.previous.inPerson} />
        <Stat label="Paid orders" value={String(r.now.orders)} now={r.now.orders} before={r.previous.orders} />
        <Stat label="Average order" value={money(average(r.now))} now={average(r.now)} before={average(r.previous)} />
        <Stat label="Pieces sold" value={String(r.now.pieces)} now={r.now.pieces} before={r.previous.pieces} />
      </dl>
      <section className="panel mt-4"><SalesChart days={r.byDay} /></section>
      <div className="mt-4 grid items-start gap-4 xl:grid-cols-2">
        <Bars title="Best sellers" rows={r.top.map((p) => ({ name: p.name, value: p.revenue, note: `${p.pieces} sold` }))} />
        <Bars title="Categories" rows={r.byCategory.map((c) => ({ name: c.name, value: c.revenue }))} />
        <Bars title="How people paid" rows={r.byMethod.map((m) => ({ name: paymentNames[m.provider], value: m.revenue, note: `${m.orders} ${m.orders === 1 ? "order" : "orders"}` }))} />
        <section className="panel">
          <h2>Good to know</h2>
          <ul className="mt-3 grid gap-2">
            <li>{r.funnel.placed ? `${r.funnel.paid} of ${r.funnel.placed} online orders placed in this period were paid (${Math.round((r.funnel.paid / r.funnel.placed) * 100)}%).` : "No online orders were placed in this period."}</li>
            {r.now.noCost ? <li>{r.now.noCost} {r.now.noCost === 1 ? "piece" : "pieces"} sold without a buying cost, so {r.now.noCost === 1 ? "it is" : "they are"} not in the profit. <Link className="link" href="/admin/products?cost=missing">Fill in buying costs</Link></li> : null}
            <li><Link className="link" href="/admin/inventory?low=1">Low stock</Link>: {t.low} sizes or colours are on their last piece or sold out.</li>
            <li><Link className="link" href="/admin/subscribers">Newsletter</Link>: {t.subscribers} signed up.</li>
            {r.codes.map((c) => <li key={c.code}>Code {c.code} was used on {c.orders} {c.orders === 1 ? "order" : "orders"}, for {money(c.discount)} off.</li>)}
          </ul>
        </section>
      </div>
    </>
  );
}
