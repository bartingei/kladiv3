import Image from "next/image";
import Link from "next/link";
import { conditions } from "@/config/shop";
import { sortSizes, type ProductCard as Product } from "@/lib/catalogue";
import { getCart } from "@/lib/cart";
import { discountPercent, money } from "@/lib/format";
import { getWishedIds } from "@/lib/wishlist";
import { CardButton } from "./card-button";
import { Stars } from "./icons";
import { WishButton } from "./wish-button";

export function Price({ price, was }: { price: number; was: number | null }) {
  const off = discountPercent(price, was);
  return (
    <span className="whitespace-nowrap font-bold tabular-nums text-price">
      {off ? <span className="sr-only">Sale price </span> : null}
      <span data-price>{money(price)}</span>
      {off ? <> <s className="font-normal text-muted"><span className="sr-only">Was </span>{money(was!)}</s></> : null}
    </span>
  );
}

export async function ProductGrid({ products, priority = 0, row = false, children }: { products: Product[]; priority?: number; row?: boolean; children?: React.ReactNode }) {
  const [wished, cart] = await Promise.all([getWishedIds(), getCart()]);
  const inCart = new Map(cart.items.map((i) => [i.variantId, i.quantity]));
  return (
    <ul className={`mx-auto max-w-[87.5rem] gap-6 p-5 ${row ? "flex snap-x scroll-px-5 overflow-x-auto pb-8 [scrollbar-width:none]" : "grid grid-cols-[repeat(auto-fill,minmax(220px,1fr))]"}`}>
      {products.map((p, i) => (
        <li key={p.id} className={`card relative ${row ? "w-60 shrink-0 snap-start" : ""}`}>
          <div className="p-3">
            <div className="relative aspect-square">
              {p.images[0] ? <Image src={p.images[0]} alt="" fill sizes="(min-width: 768px) 280px, 90vw" loading={i < priority ? "eager" : "lazy"} className={`object-contain ${p.stock ? "" : "opacity-40 grayscale"}`} /> : null}
            </div>
          </div>
          <div className="flex flex-1 flex-col gap-2.5 px-4 pb-[1.125rem] pt-3.5">
            <div>
              <h3 className="text-[0.9375rem] leading-[1.35]"><Link href={`/product/${p.slug}`} className="after:absolute after:inset-0 hover:underline">{p.name}</Link></h3>
              <p className="mt-1 text-sm text-muted">
                {p.stock ? <>{p.sizes.length === 1 && p.sizes[0] === "One size" ? "One size" : `Size ${sortSizes(p.sizes).join(", ")}`} · </> : null}{conditions[p.condition].label}
              </p>
              {p.ratingCount ? <p className="mt-1 flex items-center gap-1 text-sm"><Stars value={p.ratingAverage} size={14} />({p.ratingCount})</p> : null}
            </div>
            <div className="mt-auto flex flex-wrap justify-between gap-x-3 text-[0.9375rem]"><Price price={p.price} was={p.compareAtPrice} />{p.stock === 1 ? <span className="text-sm text-red">Only one</span> : null}</div>
            <div className="relative z-10"><CardButton variantId={p.onlyVariantId} slug={p.slug} name={p.name} stock={p.stock} quantity={inCart.get(p.onlyVariantId ?? 0) ?? 0} /></div>
          </div>
          <div className="absolute right-1 top-1 z-10"><WishButton productId={p.id} slug={p.slug} name={p.name} wished={wished.has(p.id)} /></div>
        </li>
      ))}
      {children}
    </ul>
  );
}
