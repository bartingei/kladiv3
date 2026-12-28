"use client";

import Image from "next/image";
import { useState } from "react";

export function Gallery({ images, name }: { images: string[]; name: string }) {
  const [current, setCurrent] = useState(0);
  if (!images.length) return <div className="aspect-[3/4] bg-tile" />;
  return (
    <div className="lg:sticky lg:top-[3.0625rem] lg:self-start">
      <div className="relative aspect-[4/5] bg-tile lg:aspect-auto lg:h-[calc(100dvh-3.0625rem)] lg:min-h-[32rem]">
        <Image src={images[current]} alt={images.length > 1 ? `${name}, photo ${current + 1} of ${images.length}` : name} fill preload sizes="(min-width: 1024px) 50vw, 100vw" className="object-contain mix-blend-multiply" />
      </div>
      {images.length > 1 ? (
        <ul className="flex overflow-x-auto lg:absolute lg:bottom-0 lg:left-0 lg:w-full">
          {images.map((src, i) => (
            <li key={src}><button type="button" aria-label={`Photo ${i + 1}`} aria-current={i === current} onClick={() => setCurrent(i)} className="relative block h-24 w-18 border-b-2 border-transparent bg-tile -outline-offset-2 aria-[current=true]:border-ink"><Image src={src} alt="" fill sizes="72px" className="object-cover mix-blend-multiply" /></button></li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
