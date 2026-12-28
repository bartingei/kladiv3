/**
 * Everything about the shop that the owner is likely to change.
 * The name, contacts and site address can also be set with environment variables.
 */
export const shop = {
  name: process.env.NEXT_PUBLIC_SHOP_NAME || "Kladi",
  tagline: "Kladi yako, furaha yetu",
  description: "Pre-loved clothes, shoes and bags in Kenya. Pay with M-Pesa or card.",
  url: (process.env.SITE_URL ||
    (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "http://localhost:3000")).replace(/\/$/, ""),
  /** Digits only, with country code, for example 254712345678. Leave empty to hide WhatsApp. */
  whatsapp: (process.env.NEXT_PUBLIC_WHATSAPP_NUMBER || "").replace(/\D/g, ""),
  supportEmail: process.env.SUPPORT_EMAIL || "",
  /** For the footer. Each line or icon is left out while it is empty. */
  phone: process.env.SHOP_PHONE || "",
  address: process.env.SHOP_ADDRESS || "",
  social: {
    facebook: process.env.SHOP_FACEBOOK_URL || "",
    instagram: process.env.SHOP_INSTAGRAM_URL || "",
    x: process.env.SHOP_X_URL || "",
    youtube: process.env.SHOP_YOUTUBE_URL || "",
    linkedin: process.env.SHOP_LINKEDIN_URL || "",
    tiktok: process.env.SHOP_TIKTOK_URL || "",
  },
  /** A copy online for trying things out: it says so on every page, stays out of search results and may take test payments. */
  isTest: process.env.TEST_SHOP === "true",
  timeZone: "Africa/Nairobi",
  /** An order that is not paid within this time is cancelled and its items go back on sale. */
  holdMinutes: 30,
  /** Variants at or below this count are listed as low stock in the admin. */
  lowStock: 1,
} as const;

/**
 * SAMPLES the owner asked for until the real details are known. Only the test shop shows them, each one gives way to the real value above,
 * and they are marked as samples on the page. The number and the email cannot belong to anyone, and the links stay on this site.
 */
export const samples = shop.isTest ? {
  phone: "+254 000 000 000",
  whatsapp: "+254 000 000 000",
  email: "hello@kladi.example",
  address: "Sample House, Sample Street, Nairobi",
  deliveryTimes: { nairobi: "1 to 2 working days", countrywide: "2 to 4 working days" },
  returns: [
    "You can return a piece within 7 days of getting it, if it is unworn, unwashed and still has its tags where it came with them.",
    "Tell us first, with your order number. We then say where to send it.",
    "If we made a mistake, we pay for the return. If you changed your mind, you pay for it, and the first delivery fee is not refunded.",
    "We refund you by the way you paid, within 5 working days of getting the piece back.",
    "For hygiene, socks and underwear cannot be returned unless they are faulty.",
  ],
} : null;
export const sampleLink = (what: string) => `/contact?sample=${encodeURIComponent(what)}`;

/** PLACEHOLDER FEES in KSh: set the real ones before launch. */
export const deliveryOptions = [
  // There are no pickup stations yet: the checkout shows a map and says they are coming soon.
  // The county picked at checkout decides which one applies (src/lib/delivery.ts).
  { id: "nairobi", label: "Nairobi delivery", note: "To your door in Nairobi", fee: 250 },
  { id: "countrywide", label: "Courier, rest of Kenya", note: "To a courier office near you", fee: 400 },
] as const;

export type DeliveryId = (typeof deliveryOptions)[number]["id"];

export const departments = { women: "Women", men: "Men", kids: "Kids", unisex: "Unisex" } as const;

export const conditions = {
  new: { label: "New with tags", note: "Never worn, tags still on." },
  excellent: { label: "Excellent", note: "Worn once or twice. No marks." },
  good: { label: "Good", note: "Gently worn, with light signs of use." },
  fair: { label: "Fair", note: "Visible wear, described on the page." },
} as const;

export type Department = keyof typeof departments;
export type Condition = keyof typeof conditions;
