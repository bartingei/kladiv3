"use client";

import { usePathname } from "next/navigation";
import { WhatsAppIcon } from "./icons";

/** Left out where it would cover prices or buttons on a phone. Product and order pages have their own WhatsApp button. */
const HIDDEN_ON = /^\/(product|contact|cart|checkout|orders)(\/|$)/;

export function ChatButton({ href, label }: { href: string; label: string }) {
  if (HIDDEN_ON.test(usePathname())) return null;
  return (
    <a href={href} target="_blank" rel="noopener" aria-label={label} className="fixed bottom-4 right-4 z-20 grid size-14 place-items-center rounded-full bg-green text-white shadow-float hover:bg-green-dark">
      <WhatsAppIcon size={30} />
    </a>
  );
}
