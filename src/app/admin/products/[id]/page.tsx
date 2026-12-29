import { and, asc, eq } from "drizzle-orm";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ProductForm } from "@/components/admin/product-form";
import { db } from "@/db";
import { categories, products, suppliers, variants } from "@/db/schema";
import { requireAdmin } from "@/lib/session";

export const metadata: Metadata = { title: "Edit product" };

export default async function ProductPage({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const { id } = await params;
  const isNumber = /^\d{1,9}$/.test(id);
  const [cats, [product], options, sellers] = await Promise.all([
    db.select({ id: categories.id, name: categories.name }).from(categories).orderBy(asc(categories.position)),
    isNumber ? db.select().from(products).where(eq(products.id, Number(id))) : [],
    isNumber ? db.select().from(variants).where(and(eq(variants.productId, Number(id)), eq(variants.archived, false))).orderBy(asc(variants.id)) : [],
    db.select({ id: suppliers.id, name: suppliers.name, active: suppliers.active }).from(suppliers).orderBy(asc(suppliers.name)),
  ]);
  if (id === "new") return <><h1>Add a product</h1><ProductForm product={null} categories={cats} suppliers={sellers.filter((s) => s.active)} /></>;
  if (!product) notFound();
  return (
    <>
      <h1>{product.name}</h1>
      {product.active ? <Link className="link" href={`/product/${product.slug}`}>See it in the shop</Link> : null}
      <ProductForm product={{ ...product, variants: options.map((v) => ({ id: v.id, size: v.size, colour: v.colour, stock: v.stock, was: v.stock })) }} categories={cats} suppliers={sellers.filter((s) => s.active || s.id === product.supplierId)} />
    </>
  );
}
