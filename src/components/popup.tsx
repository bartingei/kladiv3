"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import { subscribe } from "@/actions/customer";
import { ActionForm } from "./form";
import { CloseIcon } from "./icons";

type Banner = { id: number; title: string; body: string; linkLabel: string | null; linkHref: string | null; collectEmail: boolean };
const SHOW_AFTER_MS = 15_000;

/** Shows once per visitor per pop-up, after they have looked around a little. */
export function Popup({ banner }: { banner: Banner }) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const key = `popup-${banner.id}`;
    try {
      if (localStorage.getItem(key)) return;
    } catch { return; }
    const timer = setTimeout(() => {
      // Do not interrupt someone who is typing or already in another dialog.
      if (document.activeElement?.matches("input, textarea, select") || document.querySelector("dialog[open]")) return;
      localStorage.setItem(key, "seen");
      dialog.current?.showModal();
    }, SHOW_AFTER_MS);
    return () => clearTimeout(timer);
  }, [banner.id]);
  const close = () => dialog.current?.close();
  return (
    <dialog ref={dialog} aria-labelledby="popup-title" onClick={(e) => { if (e.target === e.currentTarget) close(); }}
      className="m-auto w-[min(28rem,calc(100vw-2rem))] glass rounded-lg p-0 text-ink backdrop:bg-ink/60">
      <div className="p-6">
        <div className="flex items-start justify-between gap-4">
          <h2 id="popup-title" className="text-gold-dark">{banner.title}</h2>
          <button type="button" onClick={close} aria-label="Close" className="-mr-3 -mt-3 grid size-11 shrink-0 place-items-center"><CloseIcon size={18} /></button>
        </div>
        {banner.body ? <p className="mt-2 text-muted">{banner.body}</p> : null}
        {banner.collectEmail ? (
          <ActionForm action={subscribe} submit="Sign up" className="mt-5 grid gap-3">
            <div><label className="label" htmlFor="popup-email">Your email</label><input id="popup-email" className="field" name="email" type="email" required autoComplete="email" /></div>
          </ActionForm>
        ) : null}
        {banner.linkHref ? <Link href={banner.linkHref} onClick={close} className="btn btn-buy mt-5 w-full">{banner.linkLabel || "See more"}</Link> : null}
      </div>
    </dialog>
  );
}
