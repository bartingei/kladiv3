"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import type { MenuGroup } from "@/lib/menu";
import { DownIcon, LeftIcon, RightIcon } from "./icons";

const OPEN_MS = 90;
const CLOSE_MS = 180;

/** Opens on hover with a mouse, after a short wait so that passing over it does nothing, and on click or Enter for everyone else. */
function useHover<T>() {
  const [open, setOpen] = useState<T | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  const later = (value: T | null, ms: number) => { clearTimeout(timer.current); timer.current = setTimeout(() => setOpen(value), ms); };
  const now = (value: T | null) => { clearTimeout(timer.current); setOpen(value); };
  return { open, now, enter: (value: T) => later(value, OPEN_MS), leave: () => later(null, CLOSE_MS), stay: () => clearTimeout(timer.current) };
}
const isMouse = (e: { pointerType: string }) => e.pointerType === "mouse";

/** A small list under a button in the header, such as Account and Help. */
export function DropDown({ label, icon, links, children }: { label: string; icon: ReactNode; links: { label: string; href: string; icon: ReactNode; external?: boolean }[]; children?: ReactNode }) {
  const menu = useHover<true>();
  const button = useRef<HTMLButtonElement>(null);
  const item = "flex min-h-11 items-center gap-3 rounded-md px-3 hover:text-gold-dark hover:shadow-pressed";
  return (
    <div className="relative" onPointerEnter={(e) => { if (isMouse(e)) menu.enter(true); }} onPointerLeave={(e) => { if (isMouse(e)) menu.leave(); }}
      onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) menu.now(null); }}
      onKeyDown={(e) => { if (e.key === "Escape" && menu.open) { menu.now(null); button.current?.focus(); } }}>
      <button ref={button} type="button" aria-expanded={!!menu.open} className="flex min-h-11 items-center gap-2 px-2 font-bold hover:text-gold-dark aria-expanded:text-gold-dark"
        onClick={(e) => menu.now((e.nativeEvent as PointerEvent).pointerType === "mouse" || !menu.open ? true : null)}>
        <span className="text-xl">{icon}</span>{label}<DownIcon size={11} className={`transition-transform ${menu.open ? "rotate-180" : ""}`} />
      </button>
      {menu.open ? (
        <div className="absolute right-0 top-full w-60 rounded-lg bg-ground p-2 shadow-float" onClick={(e) => { if ((e.target as Element).closest("a")) menu.now(null); }}>
          <ul>{links.map((l) => <li key={l.href}>{l.external ? <a href={l.href} target="_blank" rel="noopener" className={item}>{l.icon}{l.label}</a> : <Link href={l.href} className={item}>{l.icon}{l.label}</Link>}</li>)}</ul>
          {children}
        </div>
      ) : null}
    </div>
  );
}

/** The row of headings under the search bar. Hovering one shows its lists across the page. */
export function MegaMenu({ groups, icons }: { groups: MenuGroup[]; icons: Record<string, ReactNode> }) {
  const menu = useHover<string>();
  const row = useRef<HTMLUListElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const [ends, setEnds] = useState({ start: true, end: true });
  useEffect(() => {
    const list = row.current!;
    const update = () => setEnds({ start: list.scrollLeft < 4, end: list.scrollLeft + list.clientWidth > list.scrollWidth - 4 });
    list.addEventListener("scroll", update, { passive: true });
    const size = new ResizeObserver(update);
    size.observe(list);
    return () => { list.removeEventListener("scroll", update); size.disconnect(); };
  }, []);
  const current = groups.find((g) => g.id === menu.open);
  const toggles = useRef(new Map<string, HTMLButtonElement>());
  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key !== "Escape" || !current) return;
    toggles.current.get(current.id)?.focus();
    menu.now(null);
  };
  const arrow = "knob absolute top-1/2 z-10 size-9! -translate-y-1/2 rounded-full";
  return (
    <nav aria-label="Departments" className="relative z-20 hidden bg-ground lg:block" onKeyDown={onKeyDown}
      onBlur={(e) => { if (e.relatedTarget && !e.currentTarget.contains(e.relatedTarget)) menu.now(null); }}
      onPointerLeave={(e) => { if (isMouse(e)) menu.leave(); }}>
      <div className="relative mx-auto max-w-[80rem] px-5">
        {ends.start ? null : <button type="button" tabIndex={-1} aria-label="Earlier departments" className={`${arrow} left-1`} onClick={() => row.current?.scrollBy({ left: -300, behavior: "smooth" })}><LeftIcon size={12} /></button>}
        <ul ref={row} className="flex justify-start gap-1 overflow-x-auto [scrollbar-width:none] xl:justify-between">
          {groups.map((g) => (
            <li key={g.id} className="relative flex shrink-0 items-center" onPointerEnter={(e) => { if (isMouse(e)) { if (g.sections.length) menu.enter(g.id); else menu.leave(); } }}>
              <Link href={g.href} onClick={() => menu.now(null)} className={`flex h-12 items-center gap-2 border-b-2 px-2 text-[0.9375rem] hover:text-gold-dark ${g.id === menu.open ? "border-gold-dark font-bold text-gold-dark" : "border-transparent"}`}><span className="text-lg">{icons[g.id] ?? icons.other}</span>{g.label}</Link>
              {g.sections.length ? (
                <button ref={(el) => { if (el) toggles.current.set(g.id, el); }} type="button" aria-expanded={g.id === menu.open} aria-controls="mega-panel" aria-label={`Show the list for ${g.label}`}
                  className="sr-only focus-visible:not-sr-only focus-visible:grid focus-visible:size-8 focus-visible:place-items-center"
                  onClick={() => { const opening = g.id !== menu.open; menu.now(opening ? g.id : null); if (opening) requestAnimationFrame(() => panel.current?.querySelector("a")?.focus()); }}><DownIcon size={12} /></button>
              ) : null}
            </li>
          ))}
        </ul>
        {ends.end ? null : <button type="button" tabIndex={-1} aria-label="More departments" className={`${arrow} right-1`} onClick={() => row.current?.scrollBy({ left: 300, behavior: "smooth" })}><RightIcon size={12} /></button>}
      </div>
      <div id="mega-panel" ref={panel} hidden={!current} className="absolute inset-x-0 top-full max-h-[70dvh] overflow-y-auto border-t border-line bg-ground shadow-[0_16px_24px_rgba(0,0,0,.25)]"
        onPointerEnter={(e) => { if (isMouse(e)) menu.stay(); }} onClick={(e) => { if ((e.target as Element).closest("a")) menu.now(null); }}>
        {current ? (
          <div className="wrap grid gap-x-10 gap-y-6 py-6" style={{ gridTemplateColumns: `repeat(${current.sections.length}, minmax(0, 1fr))` }}>
            {current.sections.map((s) => (
              <section key={s.title}>
                <h2 className="mb-1 text-sm uppercase">{s.title}</h2>
                <ul>{s.links.map((l) => <li key={l.href} className="border-b border-line"><Link href={l.href} className="flex min-h-11 items-center text-[0.9375rem] hover:text-gold-dark hover:underline">{l.label}</Link></li>)}</ul>
              </section>
            ))}
            <p className="col-span-full"><Link className="link font-bold" href={current.href}>See everything in {current.label}</Link></p>
          </div>
        ) : null}
      </div>
    </nav>
  );
}
