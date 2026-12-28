import { discountPercent, money } from "@/lib/format";

export function Price({ price, was }: { price: number; was: number | null }) {
  const off = discountPercent(price, was);
  return (
    <span className="whitespace-nowrap font-bold tabular-nums text-price">
      {off ? <span className="sr-only">Sale price </span> : null}
      <span data-price>{money(price)}</span>
      {off ? <> <s className="font-normal text-muted"><span className="sr-only">Was </span>{money(was!)}</s></> : null}
    </span>
  );
}
