"use client";

import Image from "next/image";
import { useState } from "react";

export function Gallery({ images, name }: { images: string[]; name: string }) {
  const [current, setCurrent] = useState(0);
  if (!images.length) return <div className="aspect-square bg-white" />;
  return (
    <div className={images.length > 1 ? "lg:grid lg:grid-cols-[1fr_5.5rem] lg:gap-3" : ""}>
      <div className="relative aspect-square bg-white">
        <Image src={images[current]} alt={images.length > 1 ? `${name}, photo ${current + 1} of ${images.length}` : name} fill preload sizes="(min-width: 1024px) 560px, 92vw" className="object-contain" />
      </div>
      {images.length > 1 ? (
        <ul className="mt-3 flex gap-2 overflow-x-auto p-1 lg:mt-0 lg:flex-col">
          {images.map((src, i) => (
            <li key={src}><button type="button" aria-label={`Photo ${i + 1}`} aria-current={i === current} onClick={() => setCurrent(i)} className="relative block size-20 rounded-sm bg-white aria-[current=true]:ring-2 aria-[current=true]:ring-gold"><Image src={src} alt="" fill sizes="80px" className="object-contain p-1" /></button></li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
