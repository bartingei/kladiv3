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
              <Link href={i.href} aria-current={on ? "page" : undefined} className="flex min-h-11 items-center justify-between gap-2 px-4 text-green hover:underline aria-[current=page]:text-ink aria-[current=page]:underline underline-offset-4">
                {i.label}{i.count ? <span className="text-muted tabular-nums">{i.count}</span> : null}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
