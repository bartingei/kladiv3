import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { PriceGap, SplitBar } from "@/components/admin/figures";
import { RangeNav } from "@/components/admin/range-nav";
import { profitReport, readRange } from "@/lib/analytics";
import { expenseTotal } from "@/lib/expenses";
import { money } from "@/lib/format";
import { requireAdmin } from "@/lib/session";

export const metadata: Metadata = { title: "Profit" };

const Fact = ({ label, value, note, bad }: { label: string; value: string; note?: ReactNode; bad?: boolean }) => (
  <div className="panel"><dt className="text-muted">{label}</dt><dd className={`mt-1 text-3xl font-bold ${bad ? "text-red" : ""}`}>{value}</dd>{note ? <dd className="mt-1 text-sm text-muted">{note}</dd> : null}</div>
);
const share = (profit: number, sales: number) => (sales ? `${Math.round((profit / sales) * 100)}%` : "0%");

export default async function ProfitPage({ searchParams }: { searchParams: Promise<{ days?: string }> }) {
  await requireAdmin();
  const range = readRange((await searchParams).days);
  const [{ total, list, more, stock, estimatedProducts }, spent] = await Promise.all([profitReport(range), expenseTotal(range)]);
  const profit = total.profit ?? 0;
  const left = profit - spent;
  const each = (p: (typeof list)[number]) => ({ paid: (p.cost ?? 0) / Math.max(1, p.pieces - p.noCost), sold: p.knownSales / Math.max(1, p.pieces - p.noCost) });
  const max = Math.max(1, ...list.filter((p) => p.cost !== null).flatMap((p) => Object.values(each(p))));
  const unknown = <span className="text-muted">Not known</span>;
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-4"><h1>Profit</h1><RangeNav path="/admin/profit" range={range} /></div>
      <p className="mt-2 max-w-3xl text-muted">What your pieces sold for, after discounts, less what you paid for them and your expenses. An expense counts in full on the day you paid it, so a month of rent weighs more on 7 days than on 30. Delivery fees that customers pay, and charges that Paystack keeps, are not counted.</p>
      {total.noCost ? <p className="mt-4 rounded-sm bg-red-soft p-4 text-red">{total.noCost} of {total.pieces} pieces sold have no buying cost, so they are left out of the profit. <Link className="link font-semibold" href="/admin/products?cost=missing">Fill in buying costs</Link></p> : null}
      {estimatedProducts ? <p className="mt-4 rounded-sm border border-gold-dark p-4">The buying costs of {estimatedProducts} products are estimates, so this profit is a guess too. <Link className="link font-semibold" href="/admin/products?cost=estimate">Put in what you really paid</Link></p> : null}
      <dl className="mt-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <Fact label={left < 0 ? "Loss after expenses" : "Left after expenses"} value={money(Math.abs(left))} bad={left < 0} note="Profit on pieces, less expenses" />
        <Fact label="Expenses" value={money(spent)} note={<Link className="link" href={`/admin/expenses?days=${range}`}>{spent ? "See your expenses" : "Add your expenses"}</Link>} />
        <Fact label="Profit on pieces" value={money(profit)} note={total.knownSales ? `${share(profit, total.knownSales)} of what those pieces sold for` : "No sales with a buying cost yet"} />
        <Fact label="Pieces sold for" value={money(total.sales)} note={total.noCost ? `${money(total.sales - total.knownSales)} of this has no buying cost` : undefined} />
        <Fact label="You paid for them" value={money(total.cost ?? 0)} />
        <Fact label="Money in unsold stock" value={money(stock.cost)} note={stock.noCost ? `${stock.noCost} of ${stock.pieces} pieces have no buying cost` : `Would bring ${money(stock.price - stock.cost)} profit at today's prices`} />
      </dl>
      {total.knownSales && left >= 0 ? <section className="panel mt-5"><h2>Where the money goes</h2><SplitBar format={money} parts={[{ name: "Left for you", value: left, colour: "var(--color-chart-1)" }, { name: "Expenses", value: spent, colour: "var(--color-chart-4)", darkText: true }, { name: "Buying cost", value: total.cost ?? 0, colour: "#626872" }]} /></section> : null}
      <div className="panel mt-5 overflow-x-auto !p-0">
        <table className="table"><thead><tr><th>Piece</th><th>Sold</th><th>Sold for</th><th>You paid</th><th>Profit</th><th>Share</th><th>One piece: <span className="font-normal">paid <span className="inline-block size-2.5 rounded-full bg-chart-rest" /> to sold <span className="inline-block size-2.5 rounded-full bg-chart-1" /></span></th></tr></thead>
          <tbody>{list.map((p) => (
            <tr key={p.productId ?? p.name}>
              <td>{p.productId ? <Link className="link" href={`/admin/products/${p.productId}`}>{p.name}</Link> : p.name}{p.noCost && p.profit !== null ? <span className="block text-sm text-muted">{p.noCost} sold without a buying cost</span> : null}{p.estimated ? <span className="block text-sm text-muted">Estimated cost</span> : null}</td>
              <td>{p.pieces}</td><td className="whitespace-nowrap">{money(p.sales)}</td>
              <td className="whitespace-nowrap">{p.cost === null ? unknown : money(p.cost)}</td>
              <td className={`whitespace-nowrap font-semibold ${p.profit !== null && p.profit < 0 ? "text-red" : ""}`}>{p.profit === null ? unknown : money(p.profit)}</td>
              <td>{p.profit === null ? "" : share(p.profit, p.knownSales)}</td>
              <td className="w-1/4">{p.cost === null ? null : <PriceGap {...each(p)} max={max} />}</td>
            </tr>
          ))}</tbody></table>
        {list.length ? null : <p className="p-4">No sales in this period.</p>}
      </div>
      {more ? <p className="mt-3 text-muted">Only the {list.length} most profitable pieces are listed. The totals above count all of them.</p> : null}
    </>
  );
}
