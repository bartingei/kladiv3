import { and, asc, desc, eq, ilike, isNull, sql } from "drizzle-orm";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { addCategory, saveCost } from "@/actions/admin";
import { ActionForm } from "@/components/form";
import { db } from "@/db";
import { categories, products, variants } from "@/db/schema";
import { money } from "@/lib/format";
import { requireAdmin } from "@/lib/session";

export const metadata: Metadata = { title: "Products" };
const PAGE = 50;

export default async function ProductsPage({ searchParams }: { searchParams: Promise<{ q?: string; page?: string; saved?: string; cost?: string }> }) {
  await requireAdmin();
  const params = await searchParams;
  const q = (params.q ?? "").trim();
  const costs = params.cost === "missing" || params.cost === "estimate" ? params.cost : "";
  const page = Math.max(1, Number.parseInt(params.page ?? "1", 10) || 1);
  const [list, cats] = await Promise.all([
    db.select({
      id: products.id, name: products.name, price: products.price, cost: products.cost, costEstimated: products.costEstimated, images: products.images, active: products.active, category: categories.name,
      stock: sql<number>`(select coalesce(sum(v.stock), 0) from ${variants} v where v.product_id = "products"."id" and not v.archived)`.mapWith(Number),
    }).from(products).innerJoin(categories, eq(categories.id, products.categoryId))
      .where(and(q ? ilike(products.name, `%${q.replace(/[\\%_]/g, "\\$&")}%`) : undefined, costs === "missing" ? isNull(products.cost) : costs ? eq(products.costEstimated, true) : undefined)).orderBy(desc(products.createdAt), desc(products.id)).limit(PAGE + 1).offset((page - 1) * PAGE),
    db.select().from(categories).orderBy(asc(categories.position)),
  ]);
  const href = (p: number) => `/admin/products?${new URLSearchParams({ q, cost: costs, page: String(p) })}`;
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-4"><h1>Products</h1><Link href="/admin/products/new" className="btn btn-buy">Add a product</Link></div>
      {params.saved ? <p role="status" className="mt-4 rounded-sm bg-green-soft px-3 py-2 text-green-dark">Saved.</p> : null}
      <form className="mt-5 flex flex-wrap items-end gap-4"><label className="label min-w-52 flex-1">Search by name<input name="q" type="search" defaultValue={q} className="field mt-1" /></label><label className="label">Buying cost<select name="cost" defaultValue={costs} className="field mt-1"><option value="">All products</option><option value="estimate">Estimated</option><option value="missing">Not filled in</option></select></label><button className="btn btn-line mb-1">Search</button></form>
      {costs === "estimate" ? <p className="mt-4 max-w-3xl text-muted">These buying costs are guesses. Type what you really paid and press Confirm. Past sales of the product then use the real cost too.</p> : null}
      <div className="panel mt-5 overflow-x-auto !p-0">
        <table className="table"><thead><tr><th><span className="sr-only">Photo</span></th><th>Name</th><th>Category</th><th>Price</th><th>Buying cost</th><th>Profit each</th><th>In stock</th><th>In shop</th></tr></thead>
          <tbody>{list.slice(0, PAGE).map((p) => (
            <tr key={p.id}><td><span className="relative block h-14 w-11 bg-ground">{p.images[0] ? <Image src={p.images[0]} alt="" fill sizes="44px" className="object-contain" /> : null}</span></td>
              <td><Link className="link font-semibold" href={`/admin/products/${p.id}`}>{p.name}</Link></td><td>{p.category}</td><td className="whitespace-nowrap">{money(p.price)}</td>
              <td><ActionForm key={`${p.cost} ${p.costEstimated}`} action={saveCost} submit={p.costEstimated ? "Confirm" : "Save"} buttonClass="btn btn-line btn-small" className="flex flex-wrap items-center gap-2"><input type="hidden" name="productId" value={p.id} /><input name="cost" type="number" min={0} defaultValue={p.cost ?? ""} aria-label={`Buying cost of ${p.name} in KSh`} className="field !w-24" /></ActionForm>{p.costEstimated ? <span className="mt-1 block text-sm text-muted">Estimate</span> : null}</td>
              <td className="whitespace-nowrap">{p.cost === null ? <span className="text-muted">Not known</span> : <span className={p.cost > p.price ? "text-red" : ""}>{money(p.price - p.cost)}</span>}</td><td>{p.stock || <strong className="text-red">Sold out</strong>}</td><td>{p.active ? "Yes" : "Hidden"}</td></tr>
          ))}</tbody></table>
        {list.length ? null : <p className="p-4">No products match.</p>}
      </div>
      <div className="mt-4 flex justify-between">{page > 1 ? <Link className="btn btn-line" href={href(page - 1)}>Previous</Link> : <span />}{list.length > PAGE ? <Link className="btn btn-line" href={href(page + 1)}>Next</Link> : null}</div>
      <section className="panel mt-8 max-w-xl"><h2>Categories</h2><p className="my-2">{cats.map((c) => c.name).join(", ")}</p>
        <ActionForm action={addCategory} submit="Add" buttonClass="btn btn-line" className="flex flex-wrap items-end gap-3 [&>div]:w-full" resetOnSuccess><label className="label flex-1">New category<input name="name" required maxLength={40} className="field mt-1" /></label></ActionForm></section>
    </>
  );
}
