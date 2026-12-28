import type { Metadata } from "next";
import Link from "next/link";
import { applyCode, removeCode } from "@/actions/cart";
import { CartLine } from "@/components/cart-lines";
import { CartTabs } from "@/components/cart-tabs";
import { ActionForm } from "@/components/form";
import { ProductGrid } from "@/components/product-card";
import { Slider } from "@/components/slider";
import { getCart } from "@/lib/cart";
import { newArrivals, recommend } from "@/lib/catalogue";
import { money } from "@/lib/format";

export const metadata: Metadata = { title: "Your cart", robots: { index: false } };

export default async function CartPage() {
  const cart = await getCart();
  const suggestions = cart.items.length ? await recommend(cart.items.map((i) => i.productId), 10) : await newArrivals(10);
  return (
    <div className="pt-11 pb-8">
      <div className="wrap">
      <h1 className="page-title">Your shopping cart</h1>
      <CartTabs current="cart" />
      {cart.items.length ? (
        <div className="grid gap-8 lg:grid-cols-[2fr_1fr]">
          <ul className="grid content-start gap-5">{cart.items.map((line) => <CartLine key={line.variantId} line={line} />)}</ul>
          <aside className="panel self-start" aria-label="Summary">
            <h2>Order summary</h2>
            {cart.promoCode ? (
              <div className="mb-4 flex items-center justify-between gap-3">
                <p>{cart.promoProblem ? <span className="text-red">{cart.promoCode}: {cart.promoProblem}</span> : <>Code <strong>{cart.promoCode}</strong>{cart.promo?.type === "free_delivery" ? ": free delivery" : ""}</>}</p>
                <form action={removeCode}><button className="link min-h-11">Remove</button></form>
              </div>
            ) : (
              <ActionForm action={applyCode} submit="Apply" className="mb-4 flex flex-wrap items-end gap-2 [&>div:last-child]:w-full" buttonClass="btn btn-line">
                <div className="min-w-0 flex-1"><label className="label" htmlFor="code">Discount code</label><input id="code" name="code" className="field uppercase" autoComplete="off" autoCapitalize="characters" maxLength={40} /></div>
              </ActionForm>
            )}
            <dl className="grid grid-cols-[1fr_auto] gap-y-2 border-t border-line pt-4 tabular-nums [&>dd]:text-right">
              <dt>Subtotal</dt><dd>{money(cart.subtotal)}</dd>
              {cart.discount ? <><dt>Discount</dt><dd>-{money(cart.discount)}</dd></> : null}
              <dt className="text-lg font-bold">Total before delivery</dt><dd className="text-lg font-bold">{money(cart.total)}</dd>
            </dl>
            {cart.hasStockProblem || cart.promoProblem ? <p className="mt-5 rounded-sm bg-red-soft px-3 py-2 text-red">Fix the problems shown in red to check out.</p> : <Link href="/checkout" className="btn btn-buy mt-5 w-full">Check out</Link>}
            <Link href="/#items" className="btn btn-line mt-3 w-full">Continue shopping</Link>
            <p className="mt-3 text-sm text-muted">Pieces are held for you once you place the order, not while they sit in the cart.</p>
          </aside>
        </div>
      ) : <div className="panel p-12 text-center"><p className="text-lg">There is nothing in it yet.</p><Link href="/#items" className="btn btn-line mt-5">Start shopping</Link></div>}
      </div>
      {suggestions.length ? <section className="mt-16" aria-labelledby="more"><Slider label="more pieces" heading={<h2 id="more">{cart.items.length ? "Goes well with your cart" : "New in"}</h2>}><ProductGrid products={suggestions} row /></Slider></section> : null}
    </div>
  );
}
