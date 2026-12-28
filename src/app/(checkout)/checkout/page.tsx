import { desc, eq } from "drizzle-orm";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { CheckoutForm } from "@/components/checkout-form";
import { LeftIcon } from "@/components/icons";
import { deliveryOptions, shop } from "@/config/shop";
import { db } from "@/db";
import { orders } from "@/db/schema";
import { getCart } from "@/lib/cart";
import { availableMethods, isPaystackTest } from "@/lib/payments";
import { getUser } from "@/lib/session";

export const metadata: Metadata = { title: "Checkout", robots: { index: false } };

export default async function CheckoutPage() {
  const [cart, user] = await Promise.all([getCart(), getUser()]);
  if (!cart.items.length || cart.hasStockProblem || cart.promoProblem) redirect("/cart");
  // Someone who has ordered before does not have to type it all again.
  const [last] = user ? await db.select().from(orders).where(eq(orders.userId, user.id)).orderBy(desc(orders.createdAt)).limit(1) : [];
  const [firstName, ...rest] = (last?.name ?? user?.name ?? "").trim().split(/\s+/);
  const local = (phone?: string) => (phone ? phone.slice(3) : "");
  return (
    <div className="wrap py-6 lg:py-8">
      <h1 className="sr-only">Checkout</h1>
      <CheckoutForm
        lines={cart.items.map(({ variantId, name, price, image, size, colour, quantity }) => ({ variantId, name, price, image, size, colour, quantity }))}
        methods={availableMethods()} testPayments={isPaystackTest()} subtotal={cart.subtotal} discount={cart.discount} promoCode={cart.promoCode} freeDelivery={cart.promo?.type === "free_delivery"} holdMinutes={shop.holdMinutes}
        defaults={{
          firstName, lastName: rest.join(" "), email: user?.email ?? "", phone: local(last?.phone), otherPhone: local(last?.otherPhone),
          delivery: deliveryOptions.find((d) => d.id === last?.delivery)?.id ?? deliveryOptions[0].id, address: last?.address ?? "",
        }}
      />
      <p className="mt-6 flex flex-wrap items-center justify-between gap-3">
        <Link className="link inline-flex min-h-11 items-center gap-2" href="/shop"><LeftIcon size={12} /> Go back and continue shopping</Link>
        {user ? null : <span>Have an account? <Link className="link" href="/login?next=/checkout">Login</Link>. You can also order without one.</span>}
      </p>
    </div>
  );
}
