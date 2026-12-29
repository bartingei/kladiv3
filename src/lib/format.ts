import { shop } from "@/config/shop";

export const money = (amount: number) => `Ksh. ${Math.round(amount).toLocaleString("en-KE")}`;

export const formatDate = (date: Date, withTime = false) =>
  new Intl.DateTimeFormat("en-KE", {
    timeZone: shop.timeZone,
    day: "numeric",
    month: "short",
    year: "numeric",
    ...(withTime ? { hour: "numeric", minute: "2-digit" } : {}),
  }).format(date);

/** Today in Nairobi, as YYYY-MM-DD. */
export const today = () => new Intl.DateTimeFormat("en-CA", { timeZone: shop.timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
/** Shows a day that is stored as YYYY-MM-DD. */
export const formatDay = (day: string) => formatDate(new Date(`${day}T12:00:00Z`));

/** Returns 2547XXXXXXXX or 2541XXXXXXXX, or null when the number is not a Kenyan mobile number. */
export function normalisePhone(input: string): string | null {
  const digits = input.replace(/[\s\-()+]/g, "");
  const match = /^(?:254|0)?([17]\d{8})$/.exec(digits);
  return match ? `254${match[1]}` : null;
}

/** Every way money can reach the shop. "demo" is the pretend payment of a test shop. */
export const paymentNames = { mpesa: "M-Pesa", card: "Card", cash: "Cash", demo: "Test payment" } as const;

export const slugify = (text: string) =>
  text.toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f']/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

export const orderNumber = (n: number) => `K${String(n).padStart(5, "0")}`;
export const parseOrderNumber = (text: string) => {
  const match = /^\s*#?k?0*(\d{1,9})\s*$/i.exec(text);
  return match ? Number(match[1]) : null;
};

export const variantLabel = (v: { size: string; colour: string }) => [v.size, v.colour].filter(Boolean).join(", ");
/** The photo of a colour, or the first photo when that colour has none of its own. */
export const photoFor = (p: { images: string[]; colourImages: Record<string, string> }, colour: string | null): string | undefined =>
  (colour ? p.colourImages[colour] : undefined) ?? p.images[0];
export const discountPercent = (price: number, was: number | null) =>
  was && was > price ? Math.round((1 - price / was) * 100) : 0;

/** Keeps redirects on this site: "/account" passes, "//evil.example" and "https://…" do not. */
export const safePath = (path: unknown, fallback = "/account") =>
  typeof path === "string" && /^\/(?![/\\])[^\\\s]*$/.test(path) ? path : fallback;
