"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { LeftIcon, RightIcon } from "./icons";

/** A row of product cards that moves sideways, by swiping or with the arrow buttons. The list inside does the scrolling. */
export function Slider({ label, heading, children }: { label: string; heading: ReactNode; children: ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  const [ends, setEnds] = useState({ start: true, end: false });
  useEffect(() => {
    const list = box.current?.querySelector("ul");
    if (!list) return;
    const update = () => setEnds({ start: list.scrollLeft < 8, end: list.scrollLeft + list.clientWidth > list.scrollWidth - 8 });
    update();
    list.addEventListener("scroll", update, { passive: true });
    const size = new ResizeObserver(update);
    size.observe(list);
    return () => { list.removeEventListener("scroll", update); size.disconnect(); };
  }, []);
  const move = (direction: number) => {
    const list = box.current?.querySelector("ul");
    list?.scrollBy({ left: direction * list.clientWidth * 0.8, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  };
  const button = "glass grid size-11 place-items-center rounded-full text-ink transition-opacity hover:text-gold-dark disabled:opacity-40";
  return (
    <div>
      <div className="mx-auto flex max-w-[87.5rem] items-center justify-between gap-4 px-5">
        {heading}
        <div className={`flex gap-2 ${ends.start && ends.end ? "invisible" : ""}`}>
          <button type="button" className={button} disabled={ends.start} onClick={() => move(-1)} aria-label={`Back in ${label}`}><LeftIcon /></button>
          <button type="button" className={button} disabled={ends.end} onClick={() => move(1)} aria-label={`More in ${label}`}><RightIcon /></button>
        </div>
      </div>
      <div ref={box}>{children}</div>
    </div>
  );
}
