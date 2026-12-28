import Link from "next/link";
import { TestStrip } from "@/components/chrome";
import { HelpIcon, ReturnIcon, SecureIcon } from "@/components/icons";
import { Logo } from "@/components/logo";
import { LogoLink } from "@/components/logo-link";

/** Paying gets a quiet header without the shop's menus, so nothing leads away from it by accident. */
export default function CheckoutLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <TestStrip />
      <header className="glass-dark sticky top-0 z-30 text-gold">
        <div className="wrap flex h-16 items-center justify-between gap-4">
          <LogoLink><Logo className="h-9 lg:h-11" hanger="text-white" /></LogoLink>
          <p className="hidden text-lg font-bold sm:block">Checkout</p>
          <ul className="flex items-center gap-5 text-sm">
            <li><Link href="/contact" className="flex min-h-11 items-center gap-2 font-semibold hover:text-white"><HelpIcon size={18} /> Need help?</Link></li>
            <li className="hidden items-center gap-2 lg:flex"><ReturnIcon size={16} /> <Link href="/help#returns" className="hover:underline">Returns</Link></li>
            <li className="hidden items-center gap-2 lg:flex"><SecureIcon size={16} /> Secure payments</li>
          </ul>
        </div>
      </header>
      <main id="main">{children}</main>
    </>
  );
}
