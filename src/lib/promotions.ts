import type { promotions } from "@/db/schema";
import { money } from "./format";

export type Promotion = typeof promotions.$inferSelect;

export const normaliseCode = (code: string) => code.trim().toUpperCase();

/** Says why a code cannot be used now, or null when it can. */
export function promotionProblem(promo: Promotion | undefined, subtotal: number, now = new Date()): string | null {
  if (!promo || !promo.active) return "That code is not valid.";
  if (promo.startsAt && promo.startsAt > now) return "That code has not started yet.";
  if (promo.endsAt && promo.endsAt <= now) return "That code has ended.";
  if (promo.maxUses !== null && promo.uses >= promo.maxUses) return "That code has been fully used.";
  if (subtotal < promo.minSubtotal) return `Spend ${money(promo.minSubtotal)} or more to use that code.`;
  return null;
}

export function totals(subtotal: number, deliveryFee: number, promo: Promotion | null) {
  let discount = 0;
  let fee = deliveryFee;
  if (promo?.type === "percent") discount = Math.round((subtotal * promo.value) / 100);
  if (promo?.type === "fixed") discount = promo.value;
  if (promo?.type === "free_delivery") fee = 0;
  discount = Math.min(discount, subtotal);
  return { subtotal, discount, deliveryFee: fee, total: subtotal - discount + fee };
}
