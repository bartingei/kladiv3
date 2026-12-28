import { and, asc, eq } from "drizzle-orm";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ProductForm } from "@/components/admin/product-form";
import { db } from "@/db";
import { categories, products, variants } from "@/db/schema";
import { requireAdmin } from "@/lib/session";

export const metadata: Metadata = { title: "Edit product" };

export default async function ProductPage({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const { id } = await params;
  const cats = await db.select({ id: categories.id, name: categories.name }).from(categories).orderBy(asc(categories.position));
  if (id === "new") return <><h1 className="text-4xl">Add a product</h1><ProductForm product={null} categories={cats} /></>;
  if (!/^\d{1,9}$/.test(id)) notFound();
  const [product] = await db.select().from(products).where(eq(products.id, Number(id)));
  if (!product) notFound();
  const options = await db.select().from(variants).where(and(eq(variants.productId, product.id), eq(variants.archived, false))).orderBy(asc(variants.id));
  return (
    <>
      <h1 className="text-4xl">{product.name}</h1>
      {product.active ? <Link className="link" href={`/product/${product.slug}`}>See it in the shop</Link> : null}
      <ProductForm product={{ ...product, variants: options.map((v) => ({ id: v.id, size: v.size, colour: v.colour, stock: v.stock, was: v.stock })) }} categories={cats} />
    </>
  );
}
