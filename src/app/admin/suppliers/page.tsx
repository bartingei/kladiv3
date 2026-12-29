import type { Metadata } from "next";
import Link from "next/link";
import { SupplierForm } from "@/components/admin/supplier-form";
import { money } from "@/lib/format";
import { requireAdmin } from "@/lib/session";
import { supplierReport } from "@/lib/suppliers";

export const metadata: Metadata = { title: "Suppliers" };

export default async function SuppliersPage() {
  await requireAdmin();
  const list = await supplierReport();
  const owed = list.reduce((sum, s) => sum + s.owed, 0);
  const guessed = list.some((s) => s.estimated);
  return (
    <>
      <h1>Suppliers</h1>
      <p className="mt-2 max-w-3xl text-muted">Who you buy your stock from, what you spent there and what you still owe. To see how a supplier&apos;s pieces sell, choose the supplier on each product page.</p>
      {owed ? <p className="mt-4 rounded-sm bg-red-soft p-4 text-red">You still owe your suppliers <strong>{money(owed)}</strong>.</p> : null}
      <div className="panel relative mt-5 overflow-x-auto !p-0">
        <table className="table"><thead><tr><th>Supplier</th><th>Bought for</th><th>Still owed</th><th>Products</th><th>Pieces left</th><th>Pieces sold</th><th>Profit on them</th></tr></thead>
          <tbody>{list.map((s) => (
            <tr key={s.id}><td><Link className="link font-semibold" href={`/admin/suppliers/${s.id}`}>{s.name}</Link><span className="block text-sm text-muted">{[s.place, s.active ? "" : "Not used now"].filter(Boolean).join(". ")}</span></td>
              <td className="whitespace-nowrap">{money(s.bought)}</td><td className={`whitespace-nowrap ${s.owed ? "font-semibold text-red" : ""}`}>{s.owed ? money(s.owed) : "Nothing"}</td>
              <td>{s.products}</td><td>{s.inStock}</td><td>{s.sold}</td>
              <td className="whitespace-nowrap">{!s.sold ? "" : s.profit === null ? <span className="text-muted">Not known</span> : <span className={s.profit < 0 ? "text-red" : ""}>{money(s.profit)}</span>}{s.estimated ? <span className="block text-sm text-muted">Estimated cost</span> : null}{s.noCost && s.profit !== null ? <span className="block text-sm text-muted">{s.noCost} without a cost</span> : null}</td></tr>
          ))}</tbody></table>
        {list.length ? null : <p className="p-4">No suppliers yet. Add the first one below.</p>}
      </div>
      {guessed ? <p className="mt-3 text-muted">Some buying costs are estimates, so that profit is a guess. <Link className="link" href="/admin/products?cost=estimate">Put in what you really paid</Link></p> : null}
      <section className="panel mt-8 max-w-3xl"><h2>Add a supplier</h2><SupplierForm /></section>
    </>
  );
}
