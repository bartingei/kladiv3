"use client";

import { useRef, useState } from "react";

/** A link to pass on. The box also works by hand when the browser does not allow copying. */
export function CopyLink({ url, label }: { url: string; label: string }) {
  const [copied, setCopied] = useState(false);
  const box = useRef<HTMLInputElement>(null);
  const copy = async () => {
    box.current?.select();
    try { await navigator.clipboard.writeText(url); setCopied(true); } catch { setCopied(false); }
  };
  return (
    <div className="flex flex-wrap items-center gap-2">
      <input ref={box} readOnly value={url} aria-label={label} onFocus={(e) => e.target.select()} className="field min-w-0 flex-1 basis-56" />
      <button type="button" className="btn btn-line" onClick={copy}><span aria-live="polite">{copied ? "Copied" : "Copy"}</span></button>
    </div>
  );
}
