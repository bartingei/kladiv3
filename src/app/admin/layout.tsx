import type { Metadata } from "next";
import Link from "next/link";
import { signOut } from "@/actions/auth";
import { AdminNav } from "@/components/admin/nav";
import { Logo } from "@/components/logo";
import { shop } from "@/config/shop";
import { todo } from "@/lib/analytics";
import { requireAdmin } from "@/lib/session";

export const metadata: Metadata = { title: { default: "Admin", template: `%s | ${shop.name} admin` }, robots: { index: false, follow: false } };

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  // Pages and actions check again by themselves. A layout alone would not protect them.
  await requireAdmin();
  const t = await todo();
  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[14rem_1fr]">
      <header className="bg-dark text-white lg:min-h-dvh">
        <div className="flex items-center justify-between gap-4 px-4 py-3"><Link href="/admin" className="flex items-end gap-2 font-bold text-white"><Logo className="h-9" hanger="text-gold" /> Admin</Link></div>
        <AdminNav items={[
          { href: "/admin", label: "Dashboard" }, { href: "/admin/orders", label: "Orders", count: t.toPack + t.toShip + t.refunds }, { href: "/admin/sell", label: "Sell in person" },
          { href: "/admin/payments", label: "Payments" }, { href: "/admin/profit", label: "Profit" }, { href: "/admin/products", label: "Products" },
          { href: "/admin/inventory", label: "Stock" }, { href: "/admin/promotions", label: "Promotions" }, { href: "/admin/reviews", label: "Reviews", count: t.reviews + t.comments },
          { href: "/admin/messages", label: "Messages", count: t.messages }, { href: "/admin/subscribers", label: "Newsletter" }, { href: "/admin/activity", label: "Activity" },
        ]} />
        <div className="flex gap-4 px-4 py-3 text-sm lg:mt-6 lg:grid"><Link className="link" href="/">Go to the shop</Link><form action={signOut}><button className="link">Sign out</button></form></div>
      </header>
      <main className="min-w-0 bg-ground p-4 lg:p-6">{children}</main>
    </div>
  );
}
