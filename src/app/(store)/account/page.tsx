import { desc, eq } from "drizzle-orm";
import type { Metadata } from "next";
import Link from "next/link";
import { signOut } from "@/actions/auth";
import { db } from "@/db";
import { orders } from "@/db/schema";
import { formatDate, money, orderNumber } from "@/lib/format";
import { statusLabels } from "@/lib/orders";
import { ordersToRate } from "@/lib/reviews";
import { requireUser } from "@/lib/session";

export const metadata: Metadata = { title: "Your account", robots: { index: false } };

export default async function AccountPage() {
  const user = await requireUser();
  const [mine, toRate] = await Promise.all([
    db.select().from(orders).where(eq(orders.userId, user.id)).orderBy(desc(orders.createdAt)).limit(100),
    ordersToRate(user.id),
  ]);
  return (
    <div className="wrap max-w-4xl py-11">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div><h1 className="text-[2rem] uppercase text-gold-dark">Hello, {user.name.split(" ")[0]}</h1><p className="mt-2 text-muted">{user.email}</p></div>
        <div className="flex gap-3"><Link className="btn btn-line" href="/wishlist">Wish list</Link><form action={signOut}><button className="btn btn-line">Sign out</button></form></div>
      </div>
      {toRate.length ? (
        <section className="panel mt-8 flex flex-wrap items-center justify-between gap-4" aria-label="Rate your orders">
          <p><strong>How did we do?</strong> Your order was delivered. Tell us how it went.</p>
          <div className="flex flex-wrap gap-3">{toRate.map((o) => <Link key={o.token} className="btn btn-line" href={`/orders/${o.token}#rate`}>Rate order {orderNumber(o.number)}</Link>)}</div>
        </section>
      ) : null}
      <h2 className="mt-10">Your orders</h2>
      {mine.length ? (
        <ul className="panel mt-4">
          {mine.map((o) => (
            <li key={o.id} className="relative grid grid-cols-[1fr_auto] items-center gap-x-4 border-b border-line py-4 px-3 hover:shadow-pressed rounded-md">
              <Link className="font-bold after:absolute after:inset-0" href={`/orders/${o.token}`}>{orderNumber(o.number)}</Link>
              <span className="font-medium tabular-nums">{money(o.total)}</span>
              <span className="text-sm text-muted">{formatDate(o.createdAt)}</span><span className="text-sm">{statusLabels[o.status]}</span>
            </li>
          ))}
        </ul>
      ) : <p className="mt-3">You have not ordered anything yet. <Link className="link" href="/shop">See what is new</Link></p>}
    </div>
  );
}
