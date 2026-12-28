"use client";

import { useState, type ReactNode } from "react";

/** Shows the pieces for one person at a time, from a list that is already on the page. The hiding is done in globals.css. */
export function DepartmentFilter({ options, children }: { options: { value: string; label: string }[]; children: ReactNode }) {
  const [current, setCurrent] = useState("all");
  return (
    <div data-show={current}>
      <div role="group" aria-label="Show items for" className="mt-4 flex flex-wrap justify-center gap-2 px-5">
        {[{ value: "all", label: "All" }, ...options].map((o) => <button key={o.value} type="button" aria-pressed={o.value === current} onClick={() => setCurrent(o.value)} className="chip">{o.label}</button>)}
      </div>
      {children}
    </div>
  );
}
