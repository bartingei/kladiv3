"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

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
                {i.label}{i.count ? <span className="rounded-full bg-white px-2 text-xs text-ink">{i.count}</span> : null}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
