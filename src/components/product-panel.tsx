"use client";

import { useState, type ReactNode } from "react";
import { photoFor } from "@/lib/format";
import { BuyBox, type Variant } from "./buy-box";
import { Gallery } from "./gallery";

/** The photos and the choices of a product. Choosing a colour shows the photo of that colour, and choosing that photo picks the colour. */
export function ProductPanel({ images, colourImages, variants, name, price, startColour, inCart, top, children }: {
  images: string[]; colourImages: Record<string, string>; variants: Variant[]; name: string; price: string; startColour: string | null; inCart: Record<number, number>; top: ReactNode; children: ReactNode;
}) {
  const buyable = [...new Set(variants.filter((v) => v.stock > 0 && v.colour).map((v) => v.colour))];
  // A colour that has gone can not be picked, so its photo is left out too.
  const gone = Object.entries(colourImages).filter(([colour]) => buyable.length && !buyable.includes(colour)).map(([, src]) => src);
  const photos = images.filter((src) => !gone.includes(src));
  const [colour, setColour] = useState<string | null>(startColour && buyable.includes(startColour) ? startColour : buyable.length === 1 ? buyable[0] : null);
  const [photo, setPhoto] = useState(photoFor({ images: photos, colourImages }, colour));
  const pickColour = (next: string) => { setColour(next); if (colourImages[next]) setPhoto(colourImages[next]); };
  const pickPhoto = (src: string) => { setPhoto(src); const match = buyable.find((c) => colourImages[c] === src); if (match) setColour(match); };
  return (
    <div className="panel grid grid-cols-[minmax(0,1fr)] gap-8 md:p-8 lg:grid-cols-2 lg:gap-12">
      <Gallery images={photos} current={photo} onPick={pickPhoto} name={name} />
      <div className="grid content-start gap-5">
        {top}
        <BuyBox variants={variants} name={name} price={price} colour={colour} onColour={pickColour} inCart={inCart} />
        {children}
      </div>
    </div>
  );
}
