import { eq } from "drizzle-orm";
import type { MetadataRoute } from "next";
import { shop } from "@/config/shop";
import { db } from "@/db";
import { products } from "@/db/schema";
import { getCategories } from "@/lib/catalogue";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [categories, items] = await Promise.all([
    getCategories(),
    db.select({ slug: products.slug, updatedAt: products.updatedAt, images: products.images }).from(products).where(eq(products.active, true)).limit(45_000),
  ]);
  return [
    ...["", "/shop", "/help", "/contact", "/track"].map((path) => ({ url: `${shop.url}${path}` })),
    ...categories.filter((c) => c.count).map((c) => ({ url: `${shop.url}/shop/${c.slug}` })),
    ...items.map((p) => ({ url: `${shop.url}/product/${p.slug}`, lastModified: p.updatedAt, images: p.images.slice(0, 1).map((i) => `${shop.url}${i}`) })),
  ];
}
