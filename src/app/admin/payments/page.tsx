import type { Metadata } from "next";
import Link from "next/link";
import { methodColours } from "@/components/admin/chart-colours";
import { SplitBar } from "@/components/admin/figures";
import { formatDate, money, orderNumber, paymentNames } from "@/lib/format";
import { listPayments, type PaymentFilter } from "@/lib/payment-list";
import { requireAdmin } from "@/lib/session";

export const metadata: Metadata = { title: "Payments" };

const results = { succeeded: "Received", refunded: "Given back", pending: "Waiting", failed: "Failed" } as const;
const channels = { online: "Online", in_person: "In person" } as const;
const periods = { "1": "Today", "7": "7 days", "30": "30 days", "90": "90 days", "365": "1 year" } as const;
const pick = <T extends object>(options: T, value: string | undefined) => (value && Object.hasOwn(options, value) ? (value as keyof T & string) : undefined);

function Choice({ label, name, all, options, value }: { label: string; name: string; all: string; options: Record<string, string>; value?: string }) {
  return <label className="label">{label}<select name={name} defaultValue={value ?? ""} className="field mt-1"><option value="">{all}</option>{Object.entries(options).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>;
}

export default async function PaymentsPage({ searchParams }: { searchParams: Promise<Record<"method" | "result" | "channel" | "days" | "q" | "page", string | undefined>> }) {
  await requireAdmin();
  const params = await searchParams;
  const page = Math.max(1, Number.parseInt(params.page ?? "1", 10) || 1);
  const days = pick(periods, params.days);
  const filter: PaymentFilter = {
    method: pick(paymentNames, params.method), result: pick(results, params.result), channel: pick(channels, params.channel), days: days && Number(days), q: (params.q ?? "").trim() || undefined,
  };
  const r = await listPayments(filter, page);
  const href = (p: number) => `/admin/payments?${new URLSearchParams({ method: filter.method ?? "", result: filter.result ?? "", channel: filter.channel ?? "", days: days ?? "", q: filter.q ?? "", page: String(p) })}`;
  return (
    <>
      <h1>Payments</h1>
      <p className="mt-2 text-muted">All money that customers paid or tried to pay, online and in person.</p>
      <form className="mt-5 flex flex-wrap items-end gap-3">
        <Choice label="When" name="days" all="Any time" options={periods} value={days} />
        <Choice label="How" name="method" all="Any way" options={paymentNames} value={filter.method} />
        <Choice label="Where" name="channel" all="Everywhere" options={channels} value={filter.channel} />
        <Choice label="Result" name="result" all="Any result" options={results} value={filter.result} />
        <label className="label min-w-52 flex-1">Receipt, order number or name<input name="q" type="search" defaultValue={filter.q} className="field mt-1" /></label>
        <button className="btn btn-line mb-1">Show</button>
      </form>
      <dl className="mt-5 grid gap-4 sm:grid-cols-3">
        <div className="panel"><dt className="text-muted">Received</dt><dd className="mt-1 text-3xl font-bold">{money(r.received)}</dd><dd className="mt-1 text-sm text-muted">{r.count} {r.count === 1 ? "payment" : "payments"}</dd></div>
        <div className="panel"><dt className="text-muted">Given back</dt><dd className="mt-1 text-3xl font-bold">{money(r.returned)}</dd></div>
        <div className="panel"><dt className="text-muted">Kept</dt><dd className="mt-1 text-3xl font-bold">{money(r.received - r.returned)}</dd></div>
      </dl>
      {r.methods.length > 1 ? <section className="panel mt-4"><h2>How people paid</h2><SplitBar format={money} parts={methodColours.map((c) => { const m = r.methods.find((x) => x.provider === c.id); return { ...c, name: paymentNames[c.id], value: m ? m.received - m.returned : 0 }; })} /></section> : null}
      <div className="panel mt-5 overflow-x-auto !p-0">
        <table className="table"><thead><tr><th>When</th><th>Order</th><th>Customer</th><th>How</th><th>Where</th><th>Result</th><th>Receipt</th><th>Amount</th></tr></thead>
          <tbody>{r.list.map((p) => (
            <tr key={p.id}>
              <td className="whitespace-nowrap">{formatDate(p.at, true)}</td><td><Link className="link font-medium" href={`/admin/orders/${p.orderId}`}>{orderNumber(p.number)}</Link></td><td>{p.name}</td>
              <td className="whitespace-nowrap">{paymentNames[p.provider]}</td><td className="whitespace-nowrap">{channels[p.channel]}</td>
              <td>{p.refundedAt ? `Given back ${formatDate(p.refundedAt)}` : results[p.status]}{p.status === "failed" && p.message ? <span className="block text-sm text-muted">{p.message}</span> : null}{p.status === "succeeded" && p.refundDue && !p.refundedAt ? <strong className="block text-red">Order has a refund due</strong> : null}</td>
              <td className="break-all text-sm">{p.receipt}</td><td className={`whitespace-nowrap ${p.status === "succeeded" && !p.refundedAt ? "font-semibold" : "text-muted"}`}>{money(p.amount)}</td>
            </tr>
          ))}</tbody></table>
        {r.list.length ? null : <p className="p-4">No payments match.</p>}
      </div>
      <div className="mt-4 flex justify-between">{page > 1 ? <Link className="btn btn-line" href={href(page - 1)}>Newer</Link> : <span />}{r.more ? <Link className="btn btn-line" href={href(page + 1)}>Older</Link> : null}</div>
    </>
  );
}
