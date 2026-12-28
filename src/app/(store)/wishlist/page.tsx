import type { Metadata } from "next";
import Link from "next/link";
import { ProductGrid } from "@/components/product-card";
import { wishedProducts } from "@/lib/catalogue";
import { requireUser } from "@/lib/session";

export const metadata: Metadata = { title: "Wish list", robots: { index: false } };

export default async function WishlistPage() {
  const user = await requireUser("/wishlist");
  const products = await wishedProducts(user.id);
  return (
    <div className="pt-6">
      <h1 className="wrap mb-3">Wish list</h1>
      {products.length ? <ProductGrid products={products} /> : <div className="wrap"><p>Tap the heart on a piece to keep it here.</p><Link href="/shop" className="btn btn-buy mt-4">Find something</Link></div>}
    </div>
  );
}
