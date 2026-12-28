import { sampleLink, samples, shop } from "@/config/shop";

/** A link that opens WhatsApp with the message already typed. Null when the shop has no number set, except on a test shop, where it leads to a note. */
export function whatsappLink(message: string, phone: string = shop.whatsapp) {
  if (!phone && samples) return sampleLink("WhatsApp");
  return phone ? `https://wa.me/${phone}?text=${encodeURIComponent(message)}` : null;
}
