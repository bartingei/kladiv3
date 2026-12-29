import { and, asc, desc, eq, ilike, lte, or } from "drizzle-orm";
import type { Metadata } from "next";
import Link from "next/link";
import { adjustStock } from "@/actions/admin";
import { ActionForm } from "@/components/form";
import { shop } from "@/config/shop";
import { db } from "@/db";
import { products, stockMovements, user, variants } from "@/db/schema";
import { formatDate, variantLabel } from "@/lib/format";
import { isAdmin, requireStaff } from "@/lib/session";

export const metadata: Metadata = { title: "Stock" };
const PAGE = 60;

export default async function InventoryPage({ searchParams }: { searchParams: Promise<{ q?: string; low?: string; page?: string }> }) {
  const owner = isAdmin(await requireStaff());
  const params = await searchParams;
  const q = (params.q ?? "").trim();
  const low = params.low === "1";
  const page = Math.max(1, Number.parseInt(params.page ?? "1", 10) || 1);
  const like = `%${q.replace(/[\\%_]/g, "\\$&")}%`;
  const [list, moves] = await Promise.all([
    db.select({ id: variants.id, sku: variants.sku, size: variants.size, colour: variants.colour, stock: variants.stock, name: products.name, productId: products.id })
      .from(variants).innerJoin(products, eq(products.id, variants.productId))
      .where(and(eq(variants.archived, false), eq(products.active, true), low ? lte(variants.stock, shop.lowStock) : undefined, q ? or(ilike(products.name, like), ilike(variants.sku, like)) : undefined))
      .orderBy(asc(products.name), asc(variants.id)).limit(PAGE + 1).offset((page - 1) * PAGE),
    db.select({ id: stockMovements.id, delta: stockMovements.delta, reason: stockMovements.reason, at: stockMovements.createdAt, orderId: stockMovements.orderId, who: user.name, name: products.name, size: variants.size, colour: variants.colour })
      .from(stockMovements).innerJoin(variants, eq(variants.id, stockMovements.variantId)).innerJoin(products, eq(products.id, variants.productId)).leftJoin(user, eq(user.id, stockMovements.userId)).orderBy(desc(stockMovements.id)).limit(25),
  ]);
  const href = (p: number) => `/admin/inventory?${new URLSearchParams({ q, ...(low ? { low: "1" } : {}), page: String(p) })}`;
  return (
    <>
      <h1>Stock</h1>
      <form className="mt-5 flex flex-wrap items-end gap-4">
        <label className="label min-w-52 flex-1">Product or stock code<input name="q" type="search" defaultValue={q} className="field mt-1" /></label>
        <label className="flex min-h-12 items-center gap-2"><input type="checkbox" name="low" value="1" defaultChecked={low} className="size-5 accent-gold-dark" />Last piece or sold out</label>
        <button className="btn btn-line">Show</button>
      </form>
      <div className="panel mt-5 overflow-x-auto !p-0">
        <table className="table"><thead><tr><th>Product</th><th>Option</th><th>Stock code</th><th>In stock</th></tr></thead>
          <tbody>{list.slice(0, PAGE).map((v) => (
            <tr key={v.id}><td>{owner ? <Link className="link" href={`/admin/products/${v.productId}`}>{v.name}</Link> : v.name}</td><td>{variantLabel(v)}</td><td className="text-sm text-muted">{v.sku}</td>
              <td><ActionForm key={v.stock} action={adjustStock} submit="Save" buttonClass="btn btn-line btn-small" className="flex flex-wrap items-center gap-2">
                <input type="hidden" name="variantId" value={v.id} /><input type="hidden" name="was" value={v.stock} /><input type="hidden" name="reason" value="" />
                <input name="stock" type="number" min={0} required defaultValue={v.stock} aria-label={`Stock of ${v.name}, ${variantLabel(v)}`} className={`field !min-h-10 !w-20 ${v.stock <= shop.lowStock ? "!border-red" : ""}`} />
              </ActionForm></td></tr>
          ))}</tbody></table>
        {list.length ? null : <p className="p-4">Nothing matches.</p>}
      </div>
      <div className="mt-4 flex justify-between">{page > 1 ? <Link className="btn btn-line" href={href(page - 1)}>Previous</Link> : <span />}{list.length > PAGE ? <Link className="btn btn-line" href={href(page + 1)}>Next</Link> : null}</div>
      <section className="panel mt-8 overflow-x-auto"><h2>Latest changes</h2>
        {moves.length ? <table className="table mt-2"><thead><tr><th>When</th><th>Product</th><th>Change</th><th>Why</th><th>Who</th></tr></thead><tbody>{moves.map((m) => <tr key={m.id}><td className="whitespace-nowrap">{formatDate(m.at, true)}</td><td>{m.name} ({variantLabel(m)})</td><td>{m.delta > 0 ? `+${m.delta}` : m.delta}</td><td>{m.orderId ? <Link className="link" href={`/admin/orders/${m.orderId}`}>{m.reason}</Link> : m.reason}</td><td>{m.who ?? "The shop"}</td></tr>)}</tbody></table> : <p className="mt-2 text-muted">None yet.</p>}
      </section>
    </>
  );
}
