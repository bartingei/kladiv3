import { shop } from "@/config/shop";

/** A link that opens WhatsApp with the message already typed. Null when the shop has no number set. */
export function whatsappLink(message: string, phone: string = shop.whatsapp) {
  return phone ? `https://wa.me/${phone}?text=${encodeURIComponent(message)}` : null;
}
