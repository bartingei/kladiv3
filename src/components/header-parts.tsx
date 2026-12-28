"use client";

import { useRef, type ReactNode } from "react";
import { CloseIcon } from "./icons";

/** A header button that opens a sheet from the top. It closes when a link in it is followed or a form in it is sent. */
export function HeaderSheet({ label, icon, className, children }: { label: string; icon: ReactNode; className: string; children: ReactNode }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const close = () => dialog.current?.close();
  return (
    <>
      <button type="button" aria-label={label} aria-haspopup="dialog" className={className} onClick={() => dialog.current?.showModal()}>{icon}</button>
      <dialog ref={dialog} aria-label={label} onSubmit={close}
        onClick={(e) => { if (e.target === e.currentTarget || (e.target as Element).closest("a")) close(); }}
        className="m-0 max-h-dvh w-full max-w-none border-b border-white/15 bg-ink/75 text-white backdrop-blur-xl backdrop:bg-ink/40">
        <div className="flex h-14 items-center justify-between pl-5 pr-2">
          <span className="text-lg font-bold text-gold">{label}</span>
          <button type="button" onClick={close} aria-label="Close" className="grid size-11 place-items-center"><CloseIcon size={20} /></button>
        </div>
        {children}
      </dialog>
    </>
  );
}
