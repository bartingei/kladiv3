"use client";

import { useState } from "react";
import type { Day } from "@/lib/analytics";
import { money } from "@/lib/format";

const label = (day: string) => new Intl.DateTimeFormat("en-KE", { day: "numeric", month: "short", timeZone: "UTC" }).format(new Date(day));

/** Rounds the top of an axis up to a number that is easy to read, also when halved. */
function niceMax(value: number) {
  if (value <= 0) return 1000;
  const power = 10 ** Math.floor(Math.log10(value));
  return [1, 1.5, 2, 3, 4, 5, 6, 8, 10].map((n) => n * power).find((n) => n >= value)!;
}

const Key = ({ colour, children }: { colour: string; children: React.ReactNode }) => (
  <span className="inline-flex items-center gap-2"><span className="size-3 shrink-0 rounded-[3px]" style={{ background: colour }} aria-hidden="true" />{children}</span>
);

/** Sales and profit over time, on one scale. Point, tap or use the arrow keys to read a day. */
export function TrendChart({ days: all }: { days: Day[] }) {
  // A new shop has nothing before its first sale, so the chart starts there, with a week at least.
  const first = all.findIndex((d) => d.orders);
  const days = first > 0 ? all.slice(Math.min(first, Math.max(0, all.length - 7))) : all;
  const [active, setActive] = useState<number | null>(null);
  // Long periods are grouped by week, so the lines stay readable.
  const step = days.length > 45 ? 7 : 1;
  const points: { day: string; last: string; revenue: number; profit: number; orders: number }[] = [];
  for (let end = days.length; end > 0; end -= step) {
    const part = days.slice(Math.max(0, end - step), end);
    const sum = (key: "revenue" | "profit" | "orders") => part.reduce((s, d) => s + d[key], 0);
    points.unshift({ day: part[0].day, last: part.at(-1)!.day, revenue: sum("revenue"), profit: sum("profit"), orders: sum("orders") });
  }
  const top = niceMax(Math.max(...points.map((p) => Math.max(p.revenue, p.profit))));
  const lowest = Math.min(...points.map((p) => p.profit));
  const bottom = lowest < 0 ? -niceMax(-lowest) : 0;
  const x = (i: number) => (points.length > 1 ? (i / (points.length - 1)) * 100 : 50);
  const y = (value: number) => ((top - value) / (top - bottom)) * 100;
  const line = (key: "revenue" | "profit") => points.map((p, i) => `${i ? "L" : "M"}${x(i)} ${y(p[key])}`).join("");
  const name = (p: (typeof points)[number]) => (p.day === p.last ? label(p.day) : `${label(p.day)} to ${label(p.last)}`);
  const shown = active === null ? null : points[active];
  const ticks = [top, top / 2, 0, ...(bottom ? [bottom] : [])];
  const point = (e: React.PointerEvent<HTMLDivElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    setActive(Math.round(Math.min(1, Math.max(0, (e.clientX - box.left) / box.width)) * (points.length - 1)));
  };
  const move = (e: React.KeyboardEvent) => {
    const by = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
    if (!by) return;
    e.preventDefault();
    setActive((now) => Math.min(points.length - 1, Math.max(0, (now ?? points.length - 1) + by)));
  };
  return (
    <figure>
      <figcaption className="flex flex-wrap items-center justify-between gap-x-5 gap-y-1">
        <strong>Sales and profit per {step === 7 ? "week" : "day"}</strong>
        <span className="flex gap-4 text-sm"><Key colour="var(--color-chart-2)">Sales</Key><Key colour="var(--color-chart-1)">Profit</Key></span>
      </figcaption>
      <div className="mt-5 grid grid-cols-[auto_1fr] gap-x-3">
        <div className="relative h-60 w-12 text-right text-xs text-muted tabular-nums" aria-hidden="true">{ticks.map((t) => <span key={t} className="absolute right-0 -translate-y-1/2" style={{ top: `${y(t)}%` }}>{t.toLocaleString("en-KE")}</span>)}</div>
        <div
          className="relative h-60 cursor-crosshair touch-pan-y" tabIndex={0} role="slider" aria-label="Day on the chart" aria-valuemin={1} aria-valuemax={points.length} aria-valuenow={(active ?? points.length - 1) + 1}
          aria-valuetext={shown ? `${name(shown)}: sales ${money(shown.revenue)}, profit ${money(shown.profit)}, ${shown.orders} orders` : "Use the arrow keys to read each day"}
          onPointerMove={point} onPointerDown={point} onPointerLeave={(e) => { if (e.pointerType === "mouse") setActive(null); }} onKeyDown={move} onFocus={() => setActive((now) => now ?? points.length - 1)} onBlur={() => setActive(null)}
        >
          {ticks.map((t) => <span key={t} className={`absolute inset-x-0 border-t ${t ? "border-line" : "border-edge"}`} style={{ top: `${y(t)}%` }} aria-hidden="true" />)}
          <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 size-full overflow-visible" aria-hidden="true">
            <path d={`${line("revenue")}L${x(points.length - 1)} ${y(0)}L${x(0)} ${y(0)}Z`} fill="var(--color-chart-2)" opacity=".16" />
            {(["revenue", "profit"] as const).map((key) => <path key={key} d={line(key)} fill="none" stroke={key === "revenue" ? "var(--color-chart-2)" : "var(--color-chart-1)"} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />)}
          </svg>
          {[active ?? points.length - 1].map((i) => (
            <span key="marks" aria-hidden="true">
              {shown ? <span className="absolute inset-y-0 w-px bg-edge" style={{ left: `${x(i)}%` }} /> : null}
              {(["revenue", "profit"] as const).map((key) => <span key={key} className="absolute size-3 -translate-1/2 rounded-full ring-2 ring-ground" style={{ left: `${x(i)}%`, top: `${y(points[i][key])}%`, background: key === "revenue" ? "var(--color-chart-2)" : "var(--color-chart-1)" }} />)}
            </span>
          ))}
          {shown && active !== null ? (
            <div className="pointer-events-none absolute top-0 z-10 w-44 rounded-md bg-dark p-3 text-sm text-white shadow-float" style={x(active) > 50 ? { right: `calc(${100 - x(active)}% + 12px)` } : { left: `calc(${x(active)}% + 12px)` }} aria-hidden="true">
              <strong className="block">{name(shown)}</strong>
              <span className="mt-1 flex justify-between"><Key colour="var(--color-chart-2)">Sales</Key>{money(shown.revenue)}</span>
              <span className="flex justify-between"><Key colour="var(--color-chart-1)">Profit</Key>{money(shown.profit)}</span>
              <span className="flex justify-between"><span>Orders</span>{shown.orders}</span>
            </div>
          ) : null}
        </div>
        <span />
        <div className="mt-2 flex justify-between text-xs text-muted" aria-hidden="true"><span>{label(points[0].day)}</span>{points.length > 4 ? <span>{label(points[Math.floor((points.length - 1) / 2)].day)}</span> : null}<span>{label(points.at(-1)!.last)}</span></div>
      </div>
      <details className="mt-3"><summary className="link text-sm">Show as a table</summary>
        <div className="mt-2 max-h-72 overflow-auto"><table className="table text-sm"><thead><tr><th>{step === 7 ? "Week" : "Day"}</th><th>Sales</th><th>Profit</th><th>Orders</th></tr></thead><tbody>{points.toReversed().map((p) => <tr key={p.day}><td>{name(p)}</td><td>{money(p.revenue)}</td><td>{money(p.profit)}</td><td>{p.orders}</td></tr>)}</tbody></table></div>
      </details>
    </figure>
  );
}

export type Part = { name: string; value: number; colour: string; note?: string };
const percent = (value: number, total: number) => { const p = (value / total) * 100; return p > 0 && p < 1 ? "under 1%" : `${Math.round(p)}%`; };

/** How one total splits up. The list beside the ring names every part with its amount, so nothing depends on colour alone. */
export function Donut({ parts, unit }: { parts: Part[]; unit: string }) {
  const [active, setActive] = useState<string | null>(null);
  const list = parts.filter((p) => p.value > 0);
  const total = list.reduce((s, p) => s + p.value, 0);
  const shown = list.find((p) => p.name === active);
  const gap = list.length > 1 ? 0.8 : 0;
  const starts = list.map((_, i) => list.slice(0, i).reduce((s, p) => s + (p.value / total) * 100, 0));
  return (
    <div className="grid items-center gap-5">
      <div className="relative mx-auto size-48">
        <svg viewBox="0 0 100 100" className="size-full -rotate-90" aria-hidden="true">
          {list.map((p, i) => {
            const size = Math.max(0.4, (p.value / total) * 100 - gap);
            return <circle key={p.name} cx="50" cy="50" r="41" fill="none" stroke={p.colour} strokeWidth={active === p.name ? 17 : 14} pathLength="100" strokeDasharray={`${size} ${100 - size}`} strokeDashoffset={-starts[i]} opacity={active && active !== p.name ? 0.35 : 1} className="transition-opacity" onPointerEnter={() => setActive(p.name)} onPointerLeave={() => setActive(null)} />;
          })}
        </svg>
        <p className="pointer-events-none absolute inset-0 grid place-content-center px-11 text-center leading-tight"><span className="text-xs text-muted">{shown?.name ?? unit}</span><strong>{money(shown?.value ?? total)}</strong></p>
      </div>
      <ul className="grid">
        {list.map((p) => (
          <li key={p.name} onPointerEnter={() => setActive(p.name)} onPointerLeave={() => setActive(null)} className="flex items-baseline justify-between gap-3 border-b border-line py-1.5 last:border-0">
            <Key colour={p.colour}>{p.name}</Key><span className="shrink-0 tabular-nums"><strong>{money(p.value)}</strong> <span className="inline-block w-12 text-right text-sm text-muted">{percent(p.value, total)}</span></span>
          </li>
        ))}
      </ul>
    </div>
  );
}

const weekdays = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
const hour = (h: number) => (h % 24 === 0 ? "midnight" : h === 12 ? "noon" : h < 12 ? `${h} am` : `${h - 12} pm`);
const heat = ["var(--color-heat-1)", "var(--color-heat-2)", "var(--color-heat-3)", "var(--color-heat-4)"];

/** Which days and hours bring orders. */
export function BusyTimes({ times }: { times: { weekday: number; block: number; orders: number }[] }) {
  const [active, setActive] = useState<string | null>(null);
  const most = Math.max(1, ...times.map((t) => t.orders));
  const best = times.toSorted((a, b) => b.orders - a.orders)[0];
  const at = (day: number, block: number) => times.find((t) => t.weekday === day + 1 && t.block === block)?.orders ?? 0;
  const words = (day: number, block: number) => `${weekdays[day]}, ${hour(block * 3)} to ${hour(block * 3 + 3)}`;
  const count = (n: number) => `${n} ${n === 1 ? "order" : "orders"}`;
  return (
    <div>
      <p className="mb-3 min-h-6 text-center text-sm text-muted" aria-live="polite">{active ?? (best ? `Busiest: ${words(best.weekday - 1, best.block)}, ${count(best.orders)}` : "No orders in this period.")}</p>
      <div className="grid grid-cols-[2.5rem_repeat(8,minmax(0,1fr))] gap-[3px]" onPointerLeave={() => setActive(null)}>
        {weekdays.map((day, d) => [
          <span key={day} className="self-center text-xs text-muted">{day.slice(0, 3)}</span>,
          ...Array.from({ length: 8 }, (_, b) => {
            const n = at(d, b);
            const text = `${words(d, b)}, ${count(n)}`;
            return <span key={`${day}${b}`} role="img" aria-label={text} onPointerEnter={() => setActive(text)} onPointerDown={() => setActive(text)} className={`h-7 rounded-[4px] hover:outline-2 hover:outline-ink ${n ? "" : "bg-line/50"}`} style={n ? { background: heat[Math.ceil((n / most) * 4) - 1] } : undefined} />;
          }),
        ])}
        <span />{["12 am", "", "6 am", "", "Noon", "", "6 pm", ""].map((t, i) => <span key={i} className="text-xs whitespace-nowrap text-muted" aria-hidden="true">{t}</span>)}
      </div>
      <p className="mt-3 flex items-center justify-end gap-1.5 text-xs text-muted" aria-hidden="true">Fewer orders{heat.map((c) => <span key={c} className="size-3 rounded-[3px]" style={{ background: c }} />)}More</p>
    </div>
  );
}
