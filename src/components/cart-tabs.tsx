import Link from "next/link";
import { getCart } from "@/lib/cart";
import { getWishedIds } from "@/lib/wishlist";
import { CartIcon, HeartIcon } from "./icons";

/** Switches between the cart and the wish list. */
export async function CartTabs({ current }: { current: "cart" | "wishlist" }) {
  const [cart, wished] = await Promise.all([getCart(), getWishedIds()]);
  const tabs = [
    { id: "cart", href: "/cart", label: "Shopping cart", icon: <CartIcon />, count: cart.count },
    { id: "wishlist", href: "/wishlist", label: "Wish list", icon: <HeartIcon filled />, count: wished.size },
  ];
  return (
    <nav aria-label="Cart and wish list" className="mb-8 flex flex-wrap justify-center gap-2">
      {tabs.map((t) => (
        <Link key={t.id} href={t.href} aria-current={t.id === current ? "page" : undefined} className="chip">
          {t.icon} {t.label}{t.count ? <span className="grid h-5 min-w-5 place-items-center rounded-full bg-white px-1 text-xs text-ink">{t.count}</span> : null}
        </Link>
      ))}
    </nav>
  );
}
