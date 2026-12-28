import { shop } from "@/config/shop";

/** The Kladi name drawn as lines, with a clothes hanger for the A. Letters take the text colour; the hanger is gold. A shop with another name gets plain text. */
export function Logo({ className = "h-9", hanger = "text-gold-dark" }: { className?: string; hanger?: string }) {
  if (shop.name.toLowerCase() !== "kladi") return <span className="text-[1.75rem] font-bold uppercase leading-none">{shop.name}</span>;
  return (
    <svg viewBox="3 4 318 99" role="img" aria-label={shop.name} className={`w-auto ${className}`} fill="none" stroke="currentColor" strokeWidth="13" strokeLinecap="round" strokeLinejoin="round">
      <path d="M10 34V96M52 34L14 67L54 96M84 34V96H117M233 34V96H250C271 96 283 84 283 65S271 34 250 34ZM314 34V96" />
      <g className={hanger}><path d="M175 47L142 96H208Z" /><path strokeWidth="9" d="M175 47V38C175 32 185 31 185 22C185 15 180 11 174 11C168 11 164 15 164 20" /></g>
    </svg>
  );
}
