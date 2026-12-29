"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { BellIcon, ChartIcon, ExpensesIcon, HeartIcon, HistoryIcon, MailIcon, OrdersIcon, PaymentsIcon, ProfitIcon, SellIcon, ShirtIcon, StaffIcon, StockIcon, SupplierIcon, TagIcon } from "@/components/icons";

const icons: Record<string, ReactNode> = {
  "/admin": <ChartIcon />, "/admin/orders": <OrdersIcon />, "/admin/sell": <SellIcon />, "/admin/payments": <PaymentsIcon />, "/admin/profit": <ProfitIcon />, "/admin/products": <ShirtIcon />, "/admin/inventory": <StockIcon />, "/admin/promotions": <TagIcon />,
  "/admin/reviews": <HeartIcon filled />, "/admin/messages": <MailIcon />, "/admin/subscribers": <BellIcon />, "/admin/activity": <HistoryIcon />, "/admin/expenses": <ExpensesIcon />, "/admin/suppliers": <SupplierIcon />, "/admin/staff": <StaffIcon />,
};

export function AdminNav({ items }: { items: { href: string; label: string; count?: number }[] }) {
  const path = usePathname();
  return (
    <nav aria-label="Admin" className="overflow-x-auto lg:overflow-visible">
      <ul className="flex whitespace-nowrap lg:block">
        {items.map((i) => {
          const on = i.href === "/admin" ? path === i.href : path.startsWith(i.href);
          return (
            <li key={i.href}>
              <Link href={i.href} aria-current={on ? "page" : undefined} className="flex min-h-11 items-center justify-between gap-2 px-4 font-bold text-gold hover:text-white aria-[current=page]:bg-gold aria-[current=page]:text-ink">
                <span className="flex items-center gap-3">{icons[i.href]}{i.label}</span>{i.count ? <span className="rounded-full bg-white px-2 text-xs text-ink">{i.count}</span> : null}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
