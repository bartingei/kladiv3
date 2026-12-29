"use client";

import Image from "next/image";
import { useState } from "react";
import { conditions } from "@/config/shop";
import type { ProductCard } from "@/lib/catalogue";
import { photoFor } from "@/lib/format";
import { CardButton, type CardLine } from "./card-button";
import { Stars } from "./icons";
import { ProductLink } from "./product-link";
import { Price } from "./price";
import { Swatch } from "./swatch";
import { WishButton } from "./wish-button";

/** One product in a list. Its colour dots change the photo, and the colour is still chosen on the product page. */
export function Card({ product: p, wished, lines, eager, row }: { product: ProductCard; wished: boolean; lines: CardLine[]; eager: boolean; row: boolean }) {
  const [colour, setColour] = useState<string | null>(null);
  const photo = photoFor(p, colour);
  const href = `/product/${p.slug}${colour ? `?colour=${encodeURIComponent(colour)}` : ""}`;
  return (
    <li data-for={p.department === "unisex" ? "women men" : p.department} className={`card relative ${row ? "w-60 shrink-0 snap-start" : ""}`}>
      <div className={row ? "p-3" : "p-2 sm:p-3"}>
        <div className="well">
          {photo ? <Image src={photo} alt="" fill sizes="(min-width: 640px) 280px, 50vw" loading={eager ? "eager" : "lazy"} className={`object-contain ${p.stock ? "" : "opacity-40 grayscale"}`} /> : null}
        </div>
      </div>
      <div className={`flex flex-1 flex-col gap-2 pt-1 ${row ? "px-4 pb-[1.125rem]" : "px-2.5 pb-3 sm:px-4 sm:pb-[1.125rem]"}`}>
        {p.colours.length > 1 ? (
          <div role="group" aria-label={`Colours of ${p.name}`} className="relative z-10 -ml-2.5 flex flex-wrap">
            {p.colours.map((c) => (
              <button key={c} type="button" title={c} aria-label={c} aria-pressed={c === colour} onClick={() => setColour(c)} className="group grid size-11 place-items-center">
                <span className="grid size-7 place-items-center rounded-full border-2 border-transparent group-aria-pressed:border-gold-dark"><Swatch colour={c} large /></span>
              </button>
            ))}
          </div>
        ) : null}
        <div>
          <h3 className="text-base leading-snug"><ProductLink href={href} className="after:absolute after:inset-0 hover:underline">{p.name}</ProductLink></h3>
          <p className="mt-1 text-sm text-muted">
            {p.stock ? <>{p.sizes.length === 1 && p.sizes[0] === "One size" ? "One size" : `Size ${p.sizes.join(", ")}`} · </> : null}{conditions[p.condition].label}
          </p>
          {p.ratingCount ? <p className="mt-1 flex items-center gap-1 text-sm"><Stars value={p.ratingAverage} size={14} />{p.ratingCount} {p.ratingCount === 1 ? "review" : "reviews"}</p> : null}
        </div>
        <div className="mt-auto flex flex-wrap justify-between gap-x-3"><Price price={p.price} was={p.compareAtPrice} />{p.stock === 1 ? <span className="text-sm text-red">Only one</span> : null}</div>
        <div className="relative z-10"><CardButton variantId={p.onlyVariantId} href={href} name={p.name} stock={p.stock} lines={lines} /></div>
      </div>
      <div className="absolute right-1 top-1 z-10"><WishButton productId={p.id} slug={p.slug} name={p.name} wished={wished} /></div>
    </li>
  );
}
