import Link from "next/link";
import { ranges, type Range } from "@/lib/analytics";

/** Picks the period of a report. */
export const RangeNav = ({ path, range }: { path: string; range: Range }) => (
  <nav aria-label="Period" className="flex flex-wrap raised gap-1 rounded-md p-1">
    {Object.entries(ranges).map(([k, v]) => <Link key={k} href={`${path}?days=${k}`} aria-current={k === range ? "true" : undefined} className="grid min-h-11 place-items-center rounded-md px-3 font-semibold aria-[current=true]:text-gold-dark aria-[current=true]:shadow-pressed">{v}</Link>)}
  </nav>
);
