import type { Metadata } from "next";
import Link from "next/link";
import { addExpense, deleteExpense } from "@/actions/owner";
import { categoryColour } from "@/components/admin/chart-colours";
import { Donut } from "@/components/admin/charts";
import { ConfirmButton } from "@/components/admin/confirm-button";
import { RangeNav } from "@/components/admin/range-nav";
import { ActionForm, Field } from "@/components/form";
import { readRange } from "@/lib/analytics";
import { expenseCategories, expenseReport, type ExpenseCategory } from "@/lib/expenses";
import { formatDay, money, today } from "@/lib/format";
import { requireAdmin } from "@/lib/session";

export const metadata: Metadata = { title: "Expenses" };

export default async function ExpensesPage({ searchParams }: { searchParams: Promise<{ days?: string }> }) {
  await requireAdmin();
  const range = readRange((await searchParams).days);
  const r = await expenseReport(range);
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-4"><h1>Expenses</h1><RangeNav path="/admin/expenses" range={range} /></div>
      <p className="mt-2 max-w-3xl text-muted">What it costs to run the shop. It comes off your <Link className="link" href={`/admin/profit?days=${range}`}>profit</Link>. Stock you buy goes under <Link className="link" href="/admin/suppliers">Suppliers</Link>, not here, because the profit already takes off what each sold piece cost you.</p>
      <div className="mt-5 grid grid-cols-[minmax(0,1fr)] items-start gap-4 xl:grid-cols-2">
        <section className="panel"><h2>Add an expense</h2>
          <ActionForm action={addExpense} submit="Add expense" className="grid gap-4 sm:grid-cols-2 [&>button]:justify-self-start [&>div:last-child]:sm:col-span-2" resetOnSuccess>
            <div><label className="label" htmlFor="category">What for</label><select id="category" name="category" required defaultValue="" className="field"><option value="" disabled>Choose</option>{Object.entries(expenseCategories).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></div>
            <Field id="amount" label="Amount in KSh" type="number" min={1} required />
            <Field id="spentOn" label="Paid on" type="date" required defaultValue={today()} max={today()} />
            <Field id="note" label="Note (optional)" maxLength={200} autoComplete="off" />
          </ActionForm>
        </section>
        <section className="panel"><h2>Where it went</h2>{r.total ? <Donut unit="All expenses" parts={r.byCategory.map((c) => ({ name: c.name, value: c.total, colour: categoryColour(c.slot) }))} /> : <p className="text-center text-muted">No expenses in this period.</p>}</section>
      </div>
      <div className="panel relative mt-5 overflow-x-auto !p-0">
        <table className="table"><thead><tr><th>Paid on</th><th>What for</th><th>Note</th><th>Amount</th><th><span className="sr-only">Change</span></th></tr></thead>
          <tbody>{r.list.map((e) => (
            <tr key={e.id}><td className="whitespace-nowrap">{formatDay(e.spentOn)}</td><td>{expenseCategories[e.category as ExpenseCategory] ?? e.category}</td><td className="min-w-36 wrap-anywhere">{e.note}</td><td className="whitespace-nowrap font-semibold">{money(e.amount)}</td>
              <td><ConfirmButton action={deleteExpense.bind(null, e.id)} label="Delete" question="Delete it?" yes="Delete" /></td></tr>
          ))}</tbody></table>
        {r.list.length ? null : <p className="p-4">No expenses in this period.</p>}
      </div>
      {r.more ? <p className="mt-3 text-muted">Only the latest {r.list.length} are listed. The total counts all of them.</p> : null}
    </>
  );
}
