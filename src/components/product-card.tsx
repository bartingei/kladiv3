import Image from "next/image";
import Link from "next/link";
import { conditions } from "@/config/shop";
import { sortSizes, type ProductCard as Product } from "@/lib/catalogue";
import { discountPercent, money } from "@/lib/format";
import { getWishedIds } from "@/lib/wishlist";
import { Stars } from "./icons";
import { WishButton } from "./wish-button";

export function PriceTag({ price, was, large }: { price: number; was: number | null; large?: boolean }) {
  const off = discountPercent(price, was);
  return (
    <span className={`tag ${off ? "tag-sale" : ""} ${large ? "tag-large" : ""}`}>
      {off ? <span className="sr-only">Sale price </span> : null}
      {money(price)}
    </span>
  );
}

export async function ProductGrid({ products, priority = 0 }: { products: Product[]; priority?: number }) {
  const wished = await getWishedIds();
  return (
    <ul className="grid grid-cols-2 gap-x-3 gap-y-7 sm:gap-x-5 md:grid-cols-3 xl:grid-cols-4">
      {products.map((p, i) => (
        <li key={p.id} className="relative">
          <article>
            <div className="relative aspect-[4/5] overflow-hidden rounded-sm bg-white">
              {p.images[0] ? (
                <Image src={p.images[0]} alt="" fill sizes="(min-width: 1280px) 290px, (min-width: 768px) 30vw, 46vw" loading={i < priority ? "eager" : "lazy"}
                  className={`object-contain p-2 sm:p-4 ${p.stock ? "" : "opacity-40 grayscale"}`} />
              ) : null}
              {p.stock ? null : <span className="display absolute inset-x-0 top-1/2 -translate-y-1/2 text-center text-2xl">Sold out</span>}
              <div className="absolute bottom-0 left-0"><PriceTag price={p.price} was={p.compareAtPrice} /></div>
            </div>
            <h3 className="mt-2 text-lg">
              <Link href={`/product/${p.slug}`} className="after:absolute after:inset-0 hover:underline">{p.name}</Link>
            </h3>
            <p className="text-sm text-muted">
              {p.stock ? <>{p.sizes.length === 1 && p.sizes[0] === "One size" ? "One size" : `Size ${sortSizes(p.sizes).join(", ")}`} · {conditions[p.condition].label}</> : conditions[p.condition].label}
            </p>
            <p className="flex flex-wrap items-center gap-x-3 text-sm">
              {discountPercent(p.price, p.compareAtPrice) ? <s className="text-muted"><span className="sr-only">Was </span>{money(p.compareAtPrice!)}</s> : null}
              {p.stock === 1 ? <span className="font-semibold text-red">Only one</span> : null}
              {p.ratingCount ? <span className="inline-flex items-center gap-1"><Stars value={p.ratingAverage} size={14} />({p.ratingCount})</span> : null}
            </p>
          </article>
          <div className="absolute right-1 top-1 z-10"><WishButton productId={p.id} slug={p.slug} name={p.name} wished={wished.has(p.id)} /></div>
        </li>
      ))}
    </ul>
  );
}
