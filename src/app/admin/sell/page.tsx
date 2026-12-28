import { randomUUID } from "node:crypto";
import { and, asc, desc, eq, gt } from "drizzle-orm";
import type { Metadata } from "next";
import Link from "next/link";
import { SaleForm } from "@/components/admin/sale-form";
import { db } from "@/db";
import { orders, products, variants } from "@/db/schema";
import { formatDate, money, orderNumber, photoFor, variantLabel } from "@/lib/format";
import { orderLabel } from "@/lib/orders";
import { requireAdmin } from "@/lib/session";

export const metadata: Metadata = { title: "Sell in person" };

export default async function SellPage({ searchParams }: { searchParams: Promise<{ saved?: string }> }) {
  await requireAdmin();
  const { saved } = await searchParams;
  const [stock, latest] = await Promise.all([
    // Hidden products are here too: a piece may be kept off the website and still be sold by hand.
    db.select({ id: variants.id, size: variants.size, colour: variants.colour, sku: variants.sku, stock: variants.stock, name: products.name, price: products.price, images: products.images, colourImages: products.colourImages })
      .from(variants).innerJoin(products, eq(products.id, variants.productId)).where(and(eq(variants.archived, false), gt(variants.stock, 0))).orderBy(asc(products.name), asc(variants.id)),
    db.select().from(orders).where(eq(orders.channel, "in_person")).orderBy(desc(orders.number)).limit(10),
  ]);
  const done = latest.find((o) => o.id === saved);
  return (
    <>
      <h1>Sell in person</h1>
      <p className="mt-2 max-w-3xl text-muted">Record a sale you made face to face. The pieces leave your stock straight away, so the website cannot sell them again.</p>
      {done ? <p role="status" className="mt-4 rounded-sm bg-green-soft px-3 py-2 text-green-dark">Sale <Link className="link font-semibold" href={`/admin/orders/${done.id}`}>{orderNumber(done.number)}</Link> of {money(done.total)} is saved.</p> : null}
      <SaleForm key={saved} saleId={randomUUID()} pieces={stock.map((v) => ({ id: v.id, name: v.name, option: variantLabel(v), sku: v.sku, stock: v.stock, price: v.price, image: photoFor(v, v.colour) ?? null }))} />
      <section className="panel mt-8 overflow-x-auto"><h2>Latest in-person sales</h2>
        {latest.length ? <table className="table"><thead><tr><th>Sale</th><th>When</th><th>Customer</th><th>Status</th><th>Total</th></tr></thead><tbody>{latest.map((o) => <tr key={o.id}><td><Link className="link font-medium" href={`/admin/orders/${o.id}`}>{orderNumber(o.number)}</Link></td><td className="whitespace-nowrap">{formatDate(o.createdAt, true)}</td><td>{o.name}</td><td>{orderLabel(o)}</td><td className="whitespace-nowrap">{money(o.total)}</td></tr>)}</tbody></table> : <p className="text-muted">None yet.</p>}
      </section>
    </>
  );
}
