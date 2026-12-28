"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { CloseIcon } from "./icons";

/** A header button that opens a full-width sheet. It closes when a link in it is followed or a form in it is sent. */
export function HeaderSheet({ label, icon, className, children }: { label: string; icon: ReactNode; className: string; children: ReactNode }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const close = () => dialog.current?.close();
  return (
    <>
      <button type="button" aria-label={label} aria-haspopup="dialog" className={className} onClick={() => dialog.current?.showModal()}>{icon}</button>
      <dialog ref={dialog} aria-label={label} onSubmit={close}
        onClick={(e) => { if (e.target === e.currentTarget || (e.target as Element).closest("a")) close(); }}
        className="m-0 max-h-dvh w-full max-w-none bg-white text-ink backdrop:bg-ink/40">
        <div className="flex h-12 items-center justify-between border-b border-line pl-3 md:pl-4">
          <span className="caps">{label}</span>
          <button type="button" onClick={close} aria-label="Close" className="grid size-12 place-items-center border-l border-line"><CloseIcon /></button>
        </div>
        {children}
      </dialog>
    </>
  );
}

/** The home page carries the name across its photos, so the header waits until that has scrolled away. */
export function HeaderName({ name }: { name: string }) {
  const home = usePathname() === "/";
  const [passed, setPassed] = useState(false);
  useEffect(() => {
    const mark = home ? document.getElementById("wordmark") : null;
    if (!mark) return;
    const watcher = new IntersectionObserver(([entry]) => setPassed(!entry.isIntersecting), { rootMargin: "-48px 0px 0px" });
    watcher.observe(mark);
    return () => watcher.disconnect();
  }, [home]);
  return (
    <Link href="/" className={`grid h-12 place-items-center px-3 text-xl font-extrabold uppercase tracking-tight [font-stretch:125%] focus-visible:opacity-100 md:px-4 ${home && !passed ? "opacity-0" : ""}`}>{name}</Link>
  );
}
