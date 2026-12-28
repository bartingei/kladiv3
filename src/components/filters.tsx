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
      <button type="button" className="min-h-11 rounded-md bg-[#666] px-3.5 font-bold text-white transition-colors hover:bg-dark" aria-expanded={open} aria-controls="filters" onClick={() => setOpen(!open)}>
        {open ? "Hide filters" : "Filter"}{count ? ` (${count})` : ""}
      </button>
      <Form id="filters" action={action} onSubmit={() => setOpen(false)} className={`${open ? "grid" : "hidden"} panel w-full gap-6 md:grid-cols-2 lg:grid-cols-3`} aria-label="Filters">
        {q ? <input type="hidden" name="q" value={q} /> : null}
        {sort !== "newest" ? <input type="hidden" name="sort" value={sort} /> : null}
        {groups.filter((g) => g.options.length > 1).map((g) => (
          <fieldset key={g.name}>
            <legend className="mb-2 font-bold">{g.title}</legend>
            <div className="flex flex-wrap gap-2">
              {g.options.map((o) => (
                <label key={o.value} className="inline-flex min-h-11 items-center rounded-md border border-line px-3 has-checked:border-gold-dark has-checked:bg-gold-dark has-checked:text-white has-focus-visible:outline-2 has-focus-visible:outline-offset-2">
                  <input type="checkbox" name={g.name} value={o.value} defaultChecked={g.selected.includes(o.value)} className="sr-only" />{o.label}
                </label>
              ))}
            </div>
          </fieldset>
        ))}
        <fieldset>
          <legend className="mb-2 font-bold">Price in KSh</legend>
          <div className="flex items-center gap-2">
            <input className="field" type="number" inputMode="numeric" min={0} name="min" defaultValue={min ?? ""} placeholder="From" aria-label="Lowest price" />
            <input className="field" type="number" inputMode="numeric" min={0} name="max" defaultValue={max ?? ""} placeholder="To" aria-label="Highest price" />
          </div>
        </fieldset>
        <label className="flex min-h-11 items-center gap-3 self-end"><input type="checkbox" name="sale" value="1" defaultChecked={sale} className="size-5 accent-gold-dark" />On sale only</label>
        <button className="btn btn-buy self-end">Show results</button>
      </Form>
    </>
  );
}

export function SortSelect({ sorts, value, path }: { sorts: Option[]; value: string; path: string }) {
  const router = useRouter();
  const params = useSearchParams();
  return (
    <label className="flex items-center gap-2">
      <span className="font-bold max-sm:sr-only">Sort</span>
      <select className="min-h-11 max-w-40 rounded-md bg-[#666] px-2 font-bold text-white transition-colors hover:bg-dark [&>option]:bg-white [&>option]:text-ink" value={value} onChange={(e) => {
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
