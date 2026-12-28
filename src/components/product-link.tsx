"use client";

import Link from "next/link";
import { useState, type ComponentProps } from "react";

/**
 * A link to a product from a list. A list shows every piece, so links that load ahead as they scroll into view would ask the server for
 * dozens of pages. This one loads its page when someone points at it, touches it or tabs to it.
 */
export function ProductLink(props: Omit<ComponentProps<typeof Link>, "prefetch">) {
  const [wanted, setWanted] = useState(false);
  const want = () => setWanted(true);
  return <Link {...props} prefetch={wanted} onPointerEnter={want} onFocus={want} />;
}
