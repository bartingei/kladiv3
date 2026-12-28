import { asc, desc, eq, ilike, sql } from "drizzle-orm";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { addCategory } from "@/actions/admin";
import { ActionForm } from "@/components/form";
import { db } from "@/db";
import { categories, products, variants } from "@/db/schema";
import { money } from "@/lib/format";
import { requireAdmin } from "@/lib/session";

export const metadata: Metadata = { title: "Products" };
const PAGE = 50;

export default async function ProductsPage({ searchParams }: { searchParams: Promise<{ q?: string; page?: string; saved?: string }> }) {
  await requireAdmin();
  const params = await searchParams;
  const q = (params.q ?? "").trim();
  const page = Math.max(1, Number.parseInt(params.page ?? "1", 10) || 1);
  const [list, cats] = await Promise.all([
    db.select({
      id: products.id, name: products.name, price: products.price, images: products.images, active: products.active, category: categories.name,
      stock: sql<number>`(select coalesce(sum(v.stock), 0) from ${variants} v where v.product_id = "products"."id" and not v.archived)`.mapWith(Number),
    }).from(products).innerJoin(categories, eq(categories.id, products.categoryId))
      .where(q ? ilike(products.name, `%${q.replace(/[\\%_]/g, "\\$&")}%`) : undefined).orderBy(desc(products.createdAt), desc(products.id)).limit(PAGE + 1).offset((page - 1) * PAGE),
    db.select().from(categories).orderBy(asc(categories.position)),
  ]);
  const href = (p: number) => `/admin/products?${new URLSearchParams({ q, page: String(p) })}`;
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-4"><h1 className="text-4xl">Products</h1><Link href="/admin/products/new" className="btn btn-buy">Add a product</Link></div>
      {params.saved ? <p role="status" className="mt-4 bg-green-soft px-3 py-2 text-green-dark">Saved.</p> : null}
      <form className="mt-5 flex items-end gap-3"><label className="label flex-1">Search by name<input name="q" type="search" defaultValue={q} className="field mt-1" /></label><button className="btn btn-line mb-1">Search</button></form>
      <div className="panel mt-5 overflow-x-auto !p-0">
        <table className="table"><thead><tr><th><span className="sr-only">Photo</span></th><th>Name</th><th>Category</th><th>Price</th><th>In stock</th><th>In shop</th></tr></thead>
          <tbody>{list.slice(0, PAGE).map((p) => (
            <tr key={p.id}><td><span className="relative block h-14 w-11 bg-ground">{p.images[0] ? <Image src={p.images[0]} alt="" fill sizes="44px" className="object-contain" /> : null}</span></td>
              <td><Link className="link font-semibold" href={`/admin/products/${p.id}`}>{p.name}</Link></td><td>{p.category}</td><td className="whitespace-nowrap">{money(p.price)}</td><td>{p.stock || <strong className="text-red">Sold out</strong>}</td><td>{p.active ? "Yes" : "Hidden"}</td></tr>
          ))}</tbody></table>
        {list.length ? null : <p className="p-4">No products match.</p>}
      </div>
      <div className="mt-4 flex justify-between">{page > 1 ? <Link className="btn btn-line" href={href(page - 1)}>Previous</Link> : <span />}{list.length > PAGE ? <Link className="btn btn-line" href={href(page + 1)}>Next</Link> : null}</div>
      <section className="panel mt-8 max-w-xl"><h2 className="text-2xl">Categories</h2><p className="my-2">{cats.map((c) => c.name).join(", ")}</p>
        <ActionForm action={addCategory} submit="Add" buttonClass="btn btn-line" className="flex flex-wrap items-end gap-3 [&>div]:w-full" resetOnSuccess><label className="label flex-1">New category<input name="name" required maxLength={40} className="field mt-1" /></label></ActionForm></section>
    </>
  );
}
