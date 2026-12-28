"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

/** Opens the page with all the items, at the items. On that page it goes back up to them, which a second press of the same link would not do. */
export function LogoLink({ className, children }: { className?: string; children: ReactNode }) {
  const onItemsPage = usePathname() === "/";
  return (
    <Link href="/#items" className={className} onClick={(e) => {
      if (!onItemsPage || e.metaKey || e.ctrlKey || e.shiftKey) return;
      e.preventDefault();
      document.getElementById("items")?.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
    }}>{children}</Link>
  );
}
