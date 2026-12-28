import Image from "next/image";
import Link from "next/link";
import { conditions } from "@/config/shop";
import { sortSizes, type ProductCard as Product } from "@/lib/catalogue";
import { discountPercent, money } from "@/lib/format";
import { getWishedIds } from "@/lib/wishlist";
import { Stars } from "./icons";
import { WishButton } from "./wish-button";

export function Price({ price, was }: { price: number; was: number | null }) {
  const off = discountPercent(price, was);
  return (
    <span className="whitespace-nowrap tabular-nums">
      {off ? <span className="sr-only">Sale price </span> : null}
      <span data-price className={off ? "text-red" : ""}>{money(price)}</span>
      {off ? <> <s className="text-muted"><span className="sr-only">Was </span>{money(was!)}</s></> : null}
    </span>
  );
}

/** Tiles that touch each other and the edge of the screen. Keep it outside .wrap. */
export async function ProductGrid({ products, priority = 0 }: { products: Product[]; priority?: number }) {
  const wished = await getWishedIds();
  return (
    <ul className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4">
      {products.map((p, i) => (
        <li key={p.id} className="relative pb-7">
          <article>
            <div className="relative aspect-[3/4] bg-tile">
              {p.images[0] ? (
                <Image src={p.images[0]} alt="" fill sizes="(min-width: 1280px) 25vw, (min-width: 768px) 34vw, 50vw" loading={i < priority ? "eager" : "lazy"}
                  className={`object-cover mix-blend-multiply ${p.stock ? "" : "opacity-30 grayscale"}`} />
              ) : null}
              {p.stock ? null : <span className="caps absolute inset-x-0 top-1/2 -translate-y-1/2 text-center">Sold out</span>}
            </div>
            <div className="px-3 pt-2 md:px-4">
              <div className="xl:flex xl:justify-between xl:gap-4">
                <h3><Link href={`/product/${p.slug}`} className="text-green after:absolute after:inset-0 hover:underline">{p.name}</Link></h3>
                <p><Price price={p.price} was={p.compareAtPrice} /></p>
              </div>
              <p className="text-sm text-muted">
                {p.stock ? <>{p.sizes.length === 1 && p.sizes[0] === "One size" ? "One size" : `Size ${sortSizes(p.sizes).join(", ")}`} · </> : null}{conditions[p.condition].label}
              </p>
              {p.stock === 1 || p.ratingCount ? (
                <p className="flex flex-wrap items-center gap-x-3 text-sm">
                  {p.stock === 1 ? <span>Only one</span> : null}
                  {p.ratingCount ? <span className="inline-flex items-center gap-1"><Stars value={p.ratingAverage} size={12} />({p.ratingCount})</span> : null}
                </p>
              ) : null}
            </div>
          </article>
          <div className="absolute right-0 top-0 z-10"><WishButton productId={p.id} slug={p.slug} name={p.name} wished={wished.has(p.id)} /></div>
        </li>
      ))}
    </ul>
  );
}
