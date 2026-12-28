"use client";

import Form from "next/form";
import { useRouter, useSearchParams } from "next/navigation";
import { useState, type ReactNode } from "react";
import { DownIcon, FilterIcon } from "./icons";
import { Swatch } from "./swatch";

type Option = { value: string; label: string };
export type FilterGroup = { name: string; title: string; options: Option[]; selected: string[] };

function Section({ title, open, children }: { title: string; open: boolean; children: ReactNode }) {
  return (
    <details open={open} className="group border-b border-line">
      <summary className="flex min-h-12 list-none items-center justify-between font-bold [&::-webkit-details-marker]:hidden">{title}<DownIcon size={12} className="transition-transform group-open:rotate-180" /></summary>
      <fieldset className="pb-4"><legend className="sr-only">{title}</legend>{children}</fieldset>
    </details>
  );
}
const check = "flex min-h-11 items-center gap-3";

/** Beside the products on a computer, and behind a button on a phone. */
export function Filters({ action, groups, min, max, sale, stock, availability, q, sort, count }: {
  action: string; groups: FilterGroup[]; min: number | null; max: number | null; sale: boolean; stock: "in" | "out" | null; availability: { in: number; out: number }; q: string; sort: string; count: number;
}) {
  const [open, setOpen] = useState(false);
  const badge = count ? <span className="grid h-5 min-w-5 place-items-center rounded-full bg-white px-1 text-xs text-ink">{count}</span> : null;
  return (
    <div className="px-5 lg:sticky lg:top-20 lg:px-0">
      <button type="button" className="chip w-full justify-center lg:hidden" aria-expanded={open} aria-controls="filters" onClick={() => setOpen(!open)}>
        <FilterIcon /> {open ? "Hide filters" : "Filter"}{badge}
      </button>
      <Form id="filters" action={action} onSubmit={() => setOpen(false)} className={`${open ? "block" : "hidden"} panel mt-3 lg:mt-0 lg:block lg:max-h-[calc(100dvh-6rem)] lg:overflow-y-auto`} aria-label="Filters">
        <p className="hidden items-center gap-2 text-lg font-bold text-gold-dark lg:flex"><FilterIcon /> Filters</p>
        {q ? <input type="hidden" name="q" value={q} /> : null}
        {sort !== "newest" ? <input type="hidden" name="sort" value={sort} /> : null}
        <Section title="Availability" open>
          <label className={check}><input type="radio" name="stock" value="" defaultChecked={!stock} className="size-5 accent-gold-dark" />Everything</label>
          <label className={check}><input type="radio" name="stock" value="in" defaultChecked={stock === "in"} className="size-5 accent-gold-dark" />In stock <span className="ml-auto text-sm text-muted">{availability.in}</span></label>
          <label className={check}><input type="radio" name="stock" value="out" defaultChecked={stock === "out"} className="size-5 accent-gold-dark" />Sold out <span className="ml-auto text-sm text-muted">{availability.out}</span></label>
          <label className={check}><input type="checkbox" name="sale" value="1" defaultChecked={sale} className="size-5 accent-gold-dark" />On sale only</label>
        </Section>
        {groups.filter((g) => g.options.length > 1).map((g, i) => (
          <Section key={g.name} title={g.title} open={i < 2 || g.selected.length > 0}>
            <div className="flex flex-wrap gap-2">
              {g.options.map((o) => (
                <label key={o.value} className="inline-flex min-h-11 items-center rounded-md border border-line px-3 has-checked:border-gold-dark has-checked:bg-gold-dark has-checked:text-white has-focus-visible:outline-2 has-focus-visible:outline-offset-2">
                  <input type="checkbox" name={g.name} value={o.value} defaultChecked={g.selected.includes(o.value)} className="sr-only" />{g.name === "colour" ? <Swatch colour={o.value} /> : null}{o.label}
                </label>
              ))}
            </div>
          </Section>
        ))}
        <Section title="Price in KSh" open>
          <div className="flex items-center gap-2">
            <input className="field" type="number" inputMode="numeric" min={0} name="min" defaultValue={min ?? ""} placeholder="From" aria-label="Lowest price" />
            <input className="field" type="number" inputMode="numeric" min={0} name="max" defaultValue={max ?? ""} placeholder="To" aria-label="Highest price" />
          </div>
        </Section>
        <button className="btn btn-buy sticky bottom-0 mt-4 w-full">Show results</button>
      </Form>
    </div>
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
