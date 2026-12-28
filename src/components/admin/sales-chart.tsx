"use client";

import { useState } from "react";
import { money } from "@/lib/format";

type Day = { day: string; revenue: number; orders: number };
const label = (day: string) => new Intl.DateTimeFormat("en-KE", { day: "numeric", month: "short", timeZone: "UTC" }).format(new Date(day));

/** Rounds the top of the axis up to 1, 2 or 5 times a power of ten. */
function niceMax(value: number) {
  if (value <= 0) return 1000;
  const power = 10 ** Math.floor(Math.log10(value));
  return [1, 2, 5, 10].map((n) => n * power).find((n) => n >= value)!;
}

export function SalesChart({ days }: { days: Day[] }) {
  const [active, setActive] = useState<number | null>(null);
  // Long ranges are grouped by week so each bar stays wide enough to read and tap.
  const step = days.length > 45 ? 7 : 1;
  const bars: (Day & { last: string })[] = [];
  for (let end = days.length; end > 0; end -= step) {
    const part = days.slice(Math.max(0, end - step), end);
    bars.unshift({ day: part[0].day, last: part.at(-1)!.day, revenue: part.reduce((s, d) => s + d.revenue, 0), orders: part.reduce((s, d) => s + d.orders, 0) });
  }
  const max = niceMax(Math.max(...bars.map((b) => b.revenue)));
  const shown = active === null ? null : bars[active];
  const name = (b: (typeof bars)[number]) => (b.day === b.last ? label(b.day) : `${label(b.day)} to ${label(b.last)}`);
  return (
    <figure>
      <figcaption className="flex min-h-7 flex-wrap justify-between gap-x-4">
        <strong>Sales per {step === 7 ? "week" : "day"}</strong>
        <span className="tabular-nums" aria-live="polite">{shown ? `${name(shown)}: ${money(shown.revenue)}, ${shown.orders} ${shown.orders === 1 ? "order" : "orders"}` : <span className="text-muted">Point at a bar for details</span>}</span>
      </figcaption>
      <div className="mt-3 grid grid-cols-[auto_1fr] gap-x-2">
        <div className="flex h-56 flex-col justify-between text-right text-xs text-muted tabular-nums" aria-hidden="true">{[1, 0.5, 0].map((f) => <span key={f} className="-my-2">{Math.round(max * f).toLocaleString("en-KE")}</span>)}</div>
        <div className="relative h-56">
          <div className="absolute inset-0 flex flex-col justify-between" aria-hidden="true"><span className="border-t border-line" /><span className="border-t border-line" /><span className="border-t border-ink" /></div>
          <div className="absolute inset-0 flex" onPointerLeave={() => setActive(null)}>
            {bars.map((b, i) => (
              <button key={b.day} type="button" aria-label={`${name(b)}: ${money(b.revenue)}, ${b.orders} orders`} onPointerEnter={() => setActive(i)} onFocus={() => setActive(i)} onClick={() => setActive(i)} className="flex h-full min-w-0 flex-1 items-end justify-center px-px">
                <span className={`block w-full max-w-9 rounded-t-[4px] ${active === i ? "bg-ink" : "bg-green"}`} style={{ height: `${(b.revenue / max) * 100}%` }} />
              </button>
            ))}
          </div>
        </div>
        <span />
        <div className="mt-1 flex justify-between text-xs text-muted" aria-hidden="true"><span>{label(bars[0].day)}</span><span>{label(bars.at(-1)!.last)}</span></div>
      </div>
      <details className="mt-3"><summary className="link text-sm">Show as a table</summary>
        <div className="mt-2 max-h-72 overflow-auto"><table className="table text-sm"><thead><tr><th>{step === 7 ? "Week" : "Day"}</th><th>Sales</th><th>Orders</th></tr></thead><tbody>{bars.toReversed().map((b) => <tr key={b.day}><td>{name(b)}</td><td>{money(b.revenue)}</td><td>{b.orders}</td></tr>)}</tbody></table></div>
      </details>
    </figure>
  );
}
