import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { CheckoutForm } from "@/components/checkout-form";
import { shop } from "@/config/shop";
import { getCart } from "@/lib/cart";
import { availableMethods } from "@/lib/payments";
import { getUser } from "@/lib/session";

export const metadata: Metadata = { title: "Check out", robots: { index: false } };

export default async function CheckoutPage() {
  const [cart, user] = await Promise.all([getCart(), getUser()]);
  if (!cart.items.length || cart.hasStockProblem || cart.promoProblem) redirect("/cart");
  return (
    <div className="wrap py-11">
      <h1 className="page-title">Check out</h1>
      <p className="-mt-4 mb-8 text-center">{user ? null : <>Have an account? <Link className="link" href="/login?next=/checkout">Sign in</Link>. You can also order without one. </>}We hold your pieces for {shop.holdMinutes} minutes while you pay.</p>
      <CheckoutForm lines={cart.items.map(({ variantId, name, price, images, size, colour, quantity }) => ({ variantId, name, price, images, size, colour, quantity }))} methods={availableMethods()} defaults={{ name: user?.name ?? "", email: user?.email ?? "" }} subtotal={cart.subtotal} discount={cart.discount} freeDelivery={cart.promo?.type === "free_delivery"} />
    </div>
  );
}
