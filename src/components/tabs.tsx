"use client";

import { useState, type ReactNode } from "react";

/** Buttons that switch between lists that are already on the page. */
export function Tabs({ label, tabs }: { label: string; tabs: { name: string; content: ReactNode }[] }) {
  const [current, setCurrent] = useState(0);
  return (
    <>
      <div role="group" aria-label={label} className="mt-4 flex flex-wrap justify-center gap-2 px-5">
        {tabs.map((t, i) => <button key={t.name} type="button" aria-pressed={i === current} onClick={() => setCurrent(i)} className="chip">{t.name}</button>)}
      </div>
      {tabs.map((t, i) => <div key={t.name} hidden={i !== current}>{t.content}</div>)}
    </>
  );
}
