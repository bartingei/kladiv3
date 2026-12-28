import Link from "next/link";
import { SalesChart } from "@/components/admin/sales-chart";
import { ranges, salesReport, todo, type Range } from "@/lib/analytics";
import { money } from "@/lib/format";
import { requireAdmin } from "@/lib/session";

const methodNames: Record<string, string> = { mpesa: "M-Pesa", card: "Card", demo: "Test payments" };

function Stat({ label, value, now, before }: { label: string; value: string; now: number; before: number }) {
  const change = before ? Math.round(((now - before) / before) * 100) : null;
  return (
    <div className="panel">
      <dt className="text-muted">{label}</dt>
      <dd className="display mt-1 text-4xl">{value}</dd>
      <dd className="mt-1 text-sm text-muted">{change === null ? "Nothing to compare with yet" : change === 0 ? "Same as the period before" : `${Math.abs(change)}% ${change > 0 ? "more" : "less"} than the period before`}</dd>
    </div>
  );
}

function Bars({ title, rows }: { title: string; rows: { name: string; value: number; note?: string }[] }) {
  const max = Math.max(1, ...rows.map((r) => r.value));
  return (
    <section className="panel">
      <h2 className="text-2xl">{title}</h2>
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
  const range: Range = days && Object.hasOwn(ranges, days) ? (days as Range) : "30";
  const [r, t] = await Promise.all([salesReport(range), todo()]);
  const average = (s: { revenue: number; orders: number }) => (s.orders ? s.revenue / s.orders : 0);
  const jobs = [
    [t.toPack, "to pack", "/admin/orders?status=paid"], [t.toShip, "to send", "/admin/orders?status=packed"], [t.refunds, t.refunds === 1 ? "refund due" : "refunds due", "/admin/orders?status=refunds"],
    [t.reviews, t.reviews === 1 ? "review to check" : "reviews to check", "/admin/reviews"], [t.messages, t.messages === 1 ? "message" : "messages", "/admin/messages"],
  ] as const;
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-4xl">Dashboard</h1>
        <nav aria-label="Period" className="flex flex-wrap border-2 border-ink">{Object.entries(ranges).map(([k, v]) => <Link key={k} href={`/admin?days=${k}`} aria-current={k === range ? "true" : undefined} className="grid min-h-11 place-items-center px-3 font-semibold aria-[current=true]:bg-ink aria-[current=true]:text-white">{v}</Link>)}</nav>
      </div>
      <ul className="mt-5 flex flex-wrap gap-2">
        {jobs.some(([n]) => n) ? jobs.filter(([n]) => n).map(([n, what, href]) => <li key={what}><Link href={href} className="btn btn-small bg-gold hover:bg-ink hover:text-gold">{n} {what}</Link></li>) : <li className="text-muted">Nothing is waiting for you.</li>}
      </ul>
      <dl className="mt-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Stat label="Sales" value={money(r.now.revenue)} now={r.now.revenue} before={r.previous.revenue} />
        <Stat label="Paid orders" value={String(r.now.orders)} now={r.now.orders} before={r.previous.orders} />
        <Stat label="Average order" value={money(average(r.now))} now={average(r.now)} before={average(r.previous)} />
        <Stat label="Pieces sold" value={String(r.now.pieces)} now={r.now.pieces} before={r.previous.pieces} />
      </dl>
      <section className="panel mt-4"><SalesChart days={r.byDay} /></section>
      <div className="mt-4 grid items-start gap-4 xl:grid-cols-2">
        <Bars title="Best sellers" rows={r.top.map((p) => ({ name: p.name, value: p.revenue, note: `${p.pieces} sold` }))} />
        <Bars title="Categories" rows={r.byCategory.map((c) => ({ name: c.name, value: c.revenue }))} />
        <Bars title="How people paid" rows={r.byMethod.map((m) => ({ name: methodNames[m.provider], value: m.revenue, note: `${m.orders} ${m.orders === 1 ? "order" : "orders"}` }))} />
        <section className="panel">
          <h2 className="text-2xl">Good to know</h2>
          <ul className="mt-3 grid gap-2">
            <li>{r.funnel.placed ? `${r.funnel.paid} of ${r.funnel.placed} orders placed in this period were paid (${Math.round((r.funnel.paid / r.funnel.placed) * 100)}%).` : "No orders were placed in this period."}</li>
            <li><Link className="link" href="/admin/inventory?low=1">Low stock</Link>: {t.low} sizes or colours are on their last piece or sold out.</li>
            <li><Link className="link" href="/admin/subscribers">Newsletter</Link>: {t.subscribers} signed up.</li>
            {r.codes.map((c) => <li key={c.code}>Code {c.code} was used on {c.orders} {c.orders === 1 ? "order" : "orders"}, for {money(c.discount)} off.</li>)}
          </ul>
        </section>
      </div>
    </>
  );
}
