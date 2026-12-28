import type { Metadata } from "next";
import Link from "next/link";
import { CartTabs } from "@/components/cart-tabs";
import { ProductGrid } from "@/components/product-card";
import { wishedProducts } from "@/lib/catalogue";
import { requireUser } from "@/lib/session";

export const metadata: Metadata = { title: "Wish list", robots: { index: false } };

export default async function WishlistPage() {
  const user = await requireUser("/wishlist");
  const products = await wishedProducts(user.id);
  return (
    <div className="py-11">
      <h1 className="page-title">Wish list</h1>
      <CartTabs current="wishlist" />
      {products.length ? <ProductGrid products={products} /> : <div className="wrap"><div className="panel p-12 text-center"><p className="text-lg">Tap the heart on a piece to keep it here.</p><Link href="/#items" className="btn btn-line mt-5">Find something</Link></div></div>}
    </div>
  );
}
