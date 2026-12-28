"use server";

import { and, eq, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/db";
import { cartItems, carts, products, promotions, variants, wishlistItems } from "@/db/schema";
import { ensureCart, currentCartId, loadCart } from "@/lib/cart";
import { attempt, UserError, type FormState } from "@/lib/errors";
import { releaseExpiredSometimes } from "@/lib/orders";
import { normaliseCode, promotionProblem } from "@/lib/promotions";
import { limitByIp } from "@/lib/rate-limit";
import { requireUser } from "@/lib/session";

const id = z.coerce.number().int().positive();

export async function addToCart(_: FormState, form: FormData): Promise<FormState> {
  return attempt(async () => {
    const parsed = id.safeParse(form.get("variantId"));
    if (!parsed.success) throw new UserError("Choose a size first.");
    await releaseExpiredSometimes();
    const [variant] = await db.select({ id: variants.id, stock: variants.stock }).from(variants)
      .innerJoin(products, eq(products.id, variants.productId))
      .where(and(eq(variants.id, parsed.data), eq(variants.archived, false), eq(products.active, true)));
    if (!variant || variant.stock < 1) throw new UserError("Sorry, that one has just sold out.");
    const cartId = await ensureCart();
    const added = await db.insert(cartItems).values({ cartId, variantId: variant.id, quantity: 1 }).onConflictDoUpdate({
      target: [cartItems.cartId, cartItems.variantId],
      set: { quantity: sql`${cartItems.quantity} + 1` },
      setWhere: sql`${cartItems.quantity} < ${variant.stock}`,
    }).returning({ quantity: cartItems.quantity });
    if (!added.length)
      throw new UserError(variant.stock === 1 ? "There is only one, and it is already in your cart." : `You already have all ${variant.stock} in your cart.`);
    revalidatePath("/", "layout");
    return { ok: true, message: "Added to your cart." };
  });
}

export async function setQuantity(_: FormState, form: FormData): Promise<FormState> {
  return attempt(async () => {
    const variantId = id.parse(form.get("variantId"));
    const wanted = z.coerce.number().int().min(0).max(99).parse(form.get("quantity"));
    const cartId = await currentCartId();
    if (!cartId) return;
    const line = and(eq(cartItems.cartId, cartId), eq(cartItems.variantId, variantId));
    const [variant] = await db.select({ stock: variants.stock }).from(variants).where(eq(variants.id, variantId));
    const quantity = Math.min(wanted, variant?.stock ?? 0);
    if (quantity === 0) await db.delete(cartItems).where(line);
    else await db.update(cartItems).set({ quantity }).where(line);
    revalidatePath("/", "layout");
    if (quantity < wanted) return { error: quantity ? `Only ${quantity} left, so we set it to ${quantity}.` : "That one has sold out." };
  });
}

export async function applyCode(_: FormState, form: FormData): Promise<FormState> {
  return attempt(async () => {
    const code = normaliseCode(z.string().max(40).parse(form.get("code") ?? ""));
    if (!code) throw new UserError("Type a code first.");
    await limitByIp("promo", 20, 600);
    const cartId = await ensureCart();
    const cart = await loadCart(cartId);
    const [promo] = await db.select().from(promotions).where(eq(promotions.code, code));
    const problem = promotionProblem(promo, cart.subtotal);
    if (problem) throw new UserError(problem);
    await db.update(carts).set({ promoCode: code }).where(eq(carts.id, cartId));
    revalidatePath("/cart");
    revalidatePath("/checkout");
    return { ok: true, message: `${code} applied.` };
  });
}

export async function removeCode() {
  const cartId = await currentCartId();
  if (cartId) await db.update(carts).set({ promoCode: null }).where(eq(carts.id, cartId));
  revalidatePath("/cart");
  revalidatePath("/checkout");
}

/** Moves a piece from the cart to the wish list. Visitors are asked to sign in first. */
export async function saveForLater(form: FormData) {
  const user = await requireUser("/cart");
  const variantId = id.parse(form.get("variantId"));
  const cartId = await currentCartId();
  if (!cartId) return;
  const line = and(eq(cartItems.cartId, cartId), eq(cartItems.variantId, variantId));
  const [found] = await db.select({ productId: variants.productId }).from(cartItems).innerJoin(variants, eq(variants.id, cartItems.variantId)).where(line);
  if (!found) return;
  await db.insert(wishlistItems).values({ userId: user.id, productId: found.productId }).onConflictDoNothing();
  await db.delete(cartItems).where(line);
  revalidatePath("/", "layout");
}
