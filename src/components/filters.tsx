"use client";

import Form from "next/form";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";

type Option = { value: string; label: string };
export type FilterGroup = { name: string; title: string; options: Option[]; selected: string[] };

export function Filters({ action, groups, min, max, sale, q, sort, count }: {
  action: string; groups: FilterGroup[]; min: number | null; max: number | null; sale: boolean; q: string; sort: string; count: number;
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className="caps flex h-12 items-center gap-2 border-l border-line px-3 text-green -outline-offset-2 hover:bg-tile md:px-4" aria-expanded={open} aria-controls="filters" onClick={() => setOpen(!open)}>
        {open ? "Hide filters" : "Filter"}{count ? ` (${count})` : ""}
      </button>
      <Form id="filters" action={action} onSubmit={() => setOpen(false)} className={`${open ? "grid" : "hidden"} w-full gap-6 border-t border-line p-3 md:grid-cols-2 md:p-4 lg:grid-cols-3`} aria-label="Filters">
        {q ? <input type="hidden" name="q" value={q} /> : null}
        {sort !== "newest" ? <input type="hidden" name="sort" value={sort} /> : null}
        {groups.filter((g) => g.options.length > 1).map((g) => (
          <fieldset key={g.name}>
            <legend className="mb-2">{g.title}</legend>
            <div className="flex flex-wrap gap-2">
              {g.options.map((o) => (
                <label key={o.value} className="inline-flex min-h-11 items-center border border-line px-3 has-checked:border-ink has-checked:bg-ink has-checked:text-white has-focus-visible:outline-2 has-focus-visible:outline-offset-2">
                  <input type="checkbox" name={g.name} value={o.value} defaultChecked={g.selected.includes(o.value)} className="sr-only" />{o.label}
                </label>
              ))}
            </div>
          </fieldset>
        ))}
        <fieldset>
          <legend className="mb-2">Price in KSh</legend>
          <div className="flex items-center gap-2">
            <input className="field" type="number" inputMode="numeric" min={0} name="min" defaultValue={min ?? ""} placeholder="From" aria-label="Lowest price" />
            <input className="field" type="number" inputMode="numeric" min={0} name="max" defaultValue={max ?? ""} placeholder="To" aria-label="Highest price" />
          </div>
        </fieldset>
        <label className="flex min-h-11 items-center gap-3 self-end"><input type="checkbox" name="sale" value="1" defaultChecked={sale} className="size-5 accent-ink" />On sale only</label>
        <button className="btn btn-buy self-end">Show results</button>
      </Form>
    </>
  );
}

export function SortSelect({ sorts, value, path }: { sorts: Option[]; value: string; path: string }) {
  const router = useRouter();
  const params = useSearchParams();
  return (
    <label className="flex h-12 items-center border-l border-line pl-3">
      <span className="caps max-sm:sr-only">Sort</span>
      <select className="h-full max-w-36 bg-white px-2 text-base -outline-offset-2 sm:max-w-none md:text-sm" value={value} onChange={(e) => {
        const next = new URLSearchParams(params);
        next.set("sort", e.target.value);
        next.delete("page");
        router.push(`${path}?${next}`);
      }}>
        {sorts.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
      </select>
    </label>
  );
}
