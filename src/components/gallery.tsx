"use client";

import Image from "next/image";

export function Gallery({ images, current, onPick, name }: { images: string[]; current: string | undefined; onPick: (src: string) => void; name: string }) {
  if (!current) return <div className="well" />;
  return (
    <div className={images.length > 1 ? "lg:grid lg:grid-cols-[1fr_6rem] lg:gap-3" : ""}>
      <div className="well self-start">
        <Image src={current} alt={images.length > 1 ? `${name}, photo ${images.indexOf(current) + 1} of ${images.length}` : name} fill preload sizes="(min-width: 1024px) 560px, 92vw" className="object-contain" />
      </div>
      {images.length > 1 ? (
        <ul className="mt-3 flex gap-2 overflow-x-auto p-2 lg:mt-0 lg:flex-col">
          {images.map((src, i) => (
            <li key={src}><button type="button" aria-label={`Photo ${i + 1}`} aria-current={src === current} onClick={() => onPick(src)} className="border border-line bg-white relative block size-20 overflow-hidden rounded-md aria-[current=true]:ring-2 aria-[current=true]:ring-gold-dark"><Image src={src} alt="" fill sizes="80px" className="object-contain p-1.5 mix-blend-multiply" /></button></li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
