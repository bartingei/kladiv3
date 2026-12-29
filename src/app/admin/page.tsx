import Image from "next/image";
import Link from "next/link";
import { redirect } from "next/navigation";
import { categoryColour, methodColours } from "@/components/admin/chart-colours";
import { BusyTimes, Donut, TrendChart } from "@/components/admin/charts";
import { Funnel, Sparkline, SplitBar } from "@/components/admin/figures";
import { RangeNav } from "@/components/admin/range-nav";
import { readRange, salesReport, todo } from "@/lib/analytics";
import { expenseTotal } from "@/lib/expenses";
import { money, paymentNames } from "@/lib/format";
import { isAdmin, requireStaff } from "@/lib/session";

function Stat({ label, value, now, before, trend, colour }: { label: string; value: string; now: number; before: number; trend?: number[]; colour?: string }) {
  const change = before > 0 ? Math.round(((now - before) / before) * 100) : null;
  return (
    <div className="panel">
      <dt className="text-muted">{label}</dt>
      <dd className="mt-1 flex items-end justify-between gap-3"><span className="text-3xl font-bold">{value}</span>{trend ? <Sparkline values={trend} colour={colour} /> : null}</dd>
      <dd className="mt-2 text-sm text-muted">{change === null ? "Nothing to compare with yet" : change === 0 ? "Same as the period before" : <><strong className={change > 0 ? "text-green-dark" : "text-red"}>{change > 0 ? "▲" : "▼"} {Math.abs(change)}%</strong> {change > 0 ? "more" : "less"} than the period before</>}</dd>
    </div>
  );
}

export default async function Dashboard({ searchParams }: { searchParams: Promise<{ days?: string }> }) {
  // Staff have no dashboard: it is all about money.
  if (!isAdmin(await requireStaff())) redirect("/admin/orders");
  const { days } = await searchParams;
  const range = readRange(days);
  const [r, t, spent] = await Promise.all([salesReport(range), todo(), expenseTotal(range)]);
  const average = (s: { revenue: number; orders: number }) => (s.orders ? s.revenue / s.orders : 0);
  const jobs = [
    [t.toPack, "to pack", "/admin/orders?status=paid"], [t.toShip, "to send", "/admin/orders?status=packed"], [t.refunds, t.refunds === 1 ? "refund due" : "refunds due", "/admin/orders?status=refunds"],
    [t.reviews, t.reviews === 1 ? "review to check" : "reviews to check", "/admin/reviews"], [t.comments, t.comments === 1 ? "comment to check" : "comments to check", "/admin/reviews#comments"],
    [t.messages, t.messages === 1 ? "message" : "messages", "/admin/messages"],
  ] as const;
  const best = Math.max(1, ...r.top.map((p) => p.sales));
  const none = <p className="text-center text-muted">No sales in this period.</p>;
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
        <Stat label="Sales" value={money(r.now.revenue)} now={r.now.revenue} before={r.previous.revenue} trend={r.byDay.map((d) => d.revenue)} colour="var(--color-chart-2)" />
        <Stat label="Profit on pieces" value={money(r.now.profit)} now={r.now.profit} before={r.previous.profit} trend={r.byDay.map((d) => d.profit)} colour="var(--color-chart-1)" />
        <Stat label="Sold in person" value={money(r.now.inPerson)} now={r.now.inPerson} before={r.previous.inPerson} trend={r.byDay.map((d) => d.inPerson)} />
        <Stat label="Paid orders" value={String(r.now.orders)} now={r.now.orders} before={r.previous.orders} trend={r.byDay.map((d) => d.orders)} />
        <Stat label="Average order" value={money(average(r.now))} now={average(r.now)} before={average(r.previous)} />
        <Stat label="Pieces sold" value={String(r.now.pieces)} now={r.now.pieces} before={r.previous.pieces} trend={r.byDay.map((d) => d.pieces)} />
      </dl>
      {spent ? <p className="mt-4 text-muted">Expenses were {money(spent)}, which leaves {r.now.profit < spent ? <strong className="text-red">a loss of {money(spent - r.now.profit)}</strong> : <strong className="text-ink">{money(r.now.profit - spent)}</strong>} of the profit. <Link className="link" href={`/admin/profit?days=${range}`}>See the profit</Link></p> : null}
      {r.now.estimated ? <p className="mt-4 text-muted">Part of the profit uses estimated buying costs. <Link className="link" href="/admin/products?cost=estimate">Check the estimates</Link></p> : null}
      {r.now.noCost ? <p className="mt-4 text-muted">{r.now.noCost} {r.now.noCost === 1 ? "piece" : "pieces"} sold without a buying cost, so {r.now.noCost === 1 ? "it is" : "they are"} not in the profit. <Link className="link" href="/admin/products?cost=missing">Fill in buying costs</Link></p> : null}
      <div className="mt-4 grid grid-cols-[minmax(0,1fr)] items-start gap-4 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <div className="grid grid-cols-[minmax(0,1fr)] gap-4">
          <section className="panel"><TrendChart days={r.byDay} /></section>
          <section className="panel">
            <h2>Best sellers</h2>
            {r.top.length ? (
              <>
                <p className="mb-3 flex flex-wrap gap-x-5 text-sm"><span className="inline-flex items-center gap-2"><span className="size-3 rounded-[3px] bg-chart-1" />Profit</span><span className="inline-flex items-center gap-2"><span className="size-3 rounded-[3px] bg-chart-rest" />Buying cost</span></p>
                <ol className="grid gap-4">
                  {r.top.map((p) => {
                    const profit = p.noCost ? null : p.profit;
                    const gain = Math.max(0, profit ?? 0);
                    return (
                      <li key={p.name} className="grid grid-cols-[3rem_minmax(0,1fr)] items-center gap-3">
                        <span className="well !rounded-sm">{p.image ? <Image src={p.image} alt="" fill sizes="48px" className="object-contain !p-1" /> : null}</span>
                        <div>
                          <p className="flex justify-between gap-3"><span className="font-semibold">{p.name} <span className="text-sm font-normal whitespace-nowrap text-muted">{p.pieces} sold</span></span><strong className="shrink-0 tabular-nums">{money(p.sales)}</strong></p>
                          <div className="mt-1 flex h-2.5 gap-[2px]" style={{ width: `${(p.sales / best) * 100}%` }} aria-hidden="true">
                            {gain ? <span className="bg-chart-1" style={{ flex: `${gain} 0 0` }} /> : null}<span className={`rounded-r-[4px] ${profit === null ? "bg-line" : "bg-chart-rest"}`} style={{ flex: `${Math.max(p.sales - gain, 0)} 0 0` }} />
                          </div>
                          <p className="mt-0.5 text-sm text-muted">{profit === null ? "Buying cost not known" : profit < 0 ? `Loss ${money(-profit)}` : `Profit ${money(profit)}`}</p>
                        </div>
                      </li>
                    );
                  })}
                </ol>
              </>
            ) : none}
          </section>
        </div>
        <div className="grid grid-cols-[minmax(0,1fr)] gap-4">
          <section className="panel"><h2>Categories</h2>{r.byCategory.length ? <Donut unit="All pieces" parts={r.byCategory.map((c) => ({ name: c.name, value: c.sales, colour: categoryColour(c.slot) }))} /> : none}</section>
          <section className="panel"><h2>Busy times</h2><BusyTimes times={r.times} /></section>
        </div>
      </div>
      <div className="mt-4 grid grid-cols-[minmax(0,1fr)] items-start gap-4 xl:grid-cols-2">
        <div className="grid grid-cols-[minmax(0,1fr)] gap-4">
        <section className="panel"><h2>Online orders</h2>{r.funnel.placed ? <Funnel steps={[{ name: "Placed", count: r.funnel.placed }, { name: "Paid", count: r.funnel.paid }, { name: "Sent", count: r.funnel.sent }, { name: "Delivered", count: r.funnel.delivered }]} /> : <p className="text-center text-muted">No online orders were placed in this period.</p>}</section>
        <section className="panel">
          <h2>Good to know</h2>
          <ul className="grid gap-2">
            <li><Link className="link" href="/admin/subscribers">Newsletter</Link>: {t.subscribers} signed up.</li>
            {r.codes.map((c) => <li key={c.code}>Code {c.code} was used on {c.orders} {c.orders === 1 ? "order" : "orders"}, for {money(c.discount)} off.</li>)}
          </ul>
        </section>
        </div>
        <div className="grid grid-cols-[minmax(0,1fr)] gap-4">
        <section className="panel"><h2>How people paid</h2>
            <SplitBar format={money} parts={methodColours.map((m) => { const row = r.byMethod.find((b) => b.provider === m.id); return { ...m, name: paymentNames[m.id], value: row?.revenue ?? 0 }; })} />
        </section>
        <section className="panel"><h2>Stock</h2>
          <SplitBar format={String} parts={[{ name: "In stock", value: r.stock.fine, colour: "var(--color-chart-1)" }, { name: "Last piece", value: r.stock.low, colour: "var(--color-chart-2)", darkText: true }, { name: "Sold out", value: r.stock.out, colour: "var(--color-red)" }]} />
          <p className="mt-3 text-sm text-muted">Sizes and colours in the shop today. <Link className="link" href="/admin/inventory?low=1">See what is running out</Link></p>
        </section>
        </div>
      </div>
    </>
  );
}
