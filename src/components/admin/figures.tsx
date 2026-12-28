import type { Part } from "./charts";

/** The recent course of a number, without a scale. The number itself stands beside it. */
export function Sparkline({ values, colour = "var(--color-chart-rest)" }: { values: number[]; colour?: string }) {
  // Twelve steps at most, so a year is as calm as a week.
  const size = Math.max(1, Math.ceil(values.length / 12));
  const steps: number[] = [];
  for (let end = values.length; end > 0; end -= size) steps.unshift(values.slice(Math.max(0, end - size), end).reduce((s, v) => s + v, 0));
  const [low, high] = [Math.min(0, ...steps), Math.max(1, ...steps)];
  return (
    <span className="flex h-10 w-24 items-end gap-[2px]" aria-hidden="true">
      {steps.map((v, i) => <span key={i} className="flex-1 rounded-t-[2px]" style={{ height: `${Math.max(5, ((v - low) / (high - low)) * 100)}%`, background: v > 0 ? colour : "var(--color-line)" }} />)}
    </span>
  );
}

/** One total cut into a few parts, with the share printed on each part that has room for it. */
export function SplitBar({ parts, format }: { parts: (Part & { darkText?: boolean })[]; format: (value: number) => string }) {
  const list = parts.filter((p) => p.value > 0);
  const total = list.reduce((s, p) => s + p.value, 0);
  if (!total) return <p className="text-center text-muted">Nothing in this period.</p>;
  return (
    <div>
      <div className="flex h-7 gap-[2px]" aria-hidden="true">
        {list.map((p) => <span key={p.name} title={`${p.name}: ${format(p.value)}`} className={`flex min-w-1 items-center rounded-[4px] text-sm font-semibold ${p.darkText ? "text-ink" : "text-white"}`} style={{ flex: `${p.value} 0 0`, background: p.colour }}>{p.value / total >= 0.15 ? <span className="pl-2">{Math.round((p.value / total) * 100)}%</span> : null}</span>)}
      </div>
      <ul className="mt-3 flex flex-wrap gap-x-6 gap-y-1">
        {list.map((p) => <li key={p.name} className="flex items-center gap-2"><span className="size-3 shrink-0 rounded-[3px]" style={{ background: p.colour }} aria-hidden="true" />{p.name} <strong>{format(p.value)}</strong>{p.note ? <span className="text-sm text-muted">{p.note}</span> : null}</li>)}
      </ul>
    </div>
  );
}

const shades = ["var(--color-heat-1)", "var(--color-heat-2)", "var(--color-heat-3)", "var(--color-heat-4)"];

/** Steps that fewer and fewer orders get through. */
export function Funnel({ steps }: { steps: { name: string; count: number }[] }) {
  const first = Math.max(1, steps[0].count);
  return (
    <ol className="grid gap-1">
      {steps.map((s, i) => (
        <li key={s.name} className="grid grid-cols-[5.5rem_1fr_5.5rem] items-center gap-3">
          <span>{s.name}</span>
          <span className="grid h-10 place-items-center" aria-hidden="true"><span className="h-full rounded-[4px]" style={{ width: `${Math.max(1, (s.count / first) * 100)}%`, background: shades[i] }} /></span>
          <span className="text-right tabular-nums"><strong>{s.count}</strong>{i ? <span className="inline-block w-12 text-right text-sm text-muted">{Math.round((s.count / first) * 100)}%</span> : <span className="inline-block w-12" />}</span>
        </li>
      ))}
    </ol>
  );
}

/** From what one piece cost to what it sold for: the longer the green line, the better. Red means it sold at a loss. */
export function PriceGap({ paid, sold, max }: { paid: number; sold: number; max: number }) {
  const at = (n: number) => `${(n / max) * 100}%`;
  const loss = sold < paid;
  return (
    <span className="relative mx-2 block h-5 min-w-36" aria-hidden="true">
      <span className="absolute inset-x-0 top-1/2 h-px bg-line" />
      <span className={`absolute top-1/2 h-1 -translate-y-1/2 ${loss ? "bg-red" : "bg-chart-1"}`} style={{ left: at(Math.min(paid, sold)), width: at(Math.abs(sold - paid)) }} />
      <span className="absolute top-1/2 size-3 -translate-1/2 rounded-full bg-chart-rest ring-2 ring-ground" style={{ left: at(paid) }} />
      <span className={`absolute top-1/2 size-3 -translate-1/2 rounded-full ring-2 ring-ground ${loss ? "bg-red" : "bg-chart-1"}`} style={{ left: at(sold) }} />
    </span>
  );
}
