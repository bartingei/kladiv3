import { and, asc, eq, isNull, sql } from "drizzle-orm";
import { cookies } from "next/headers";
import { cache } from "react";
import { db } from "@/db";
import { cartItems, carts, products, promotions, variants } from "@/db/schema";
import { photoFor } from "./format";
import { promotionProblem, totals } from "./promotions";
import { getUser } from "./session";

const COOKIE = "cart";
const isUuid = (v: string | undefined): v is string => !!v && /^[0-9a-f-]{36}$/i.test(v);

async function guestCartId() {
  const id = (await cookies()).get(COOKIE)?.value;
  if (!isUuid(id)) return null;
  // A cart that belongs to an account can only be reached by signing in to it.
  const [cart] = await db.select({ id: carts.id }).from(carts).where(and(eq(carts.id, id), isNull(carts.userId)));
  return cart?.id ?? null;
}

export async function currentCartId() {
  const user = await getUser();
  if (!user) return guestCartId();
  const [cart] = await db.select({ id: carts.id }).from(carts).where(eq(carts.userId, user.id));
  return cart?.id ?? null;
}

/** Only for server actions and route handlers, because it may set a cookie. */
export async function ensureCart() {
  const existing = await currentCartId();
  if (existing) return existing;
  const user = await getUser();
  if (user) {
    const [cart] = await db.insert(carts).values({ userId: user.id })
      .onConflictDoUpdate({ target: carts.userId, set: { updatedAt: new Date() } }).returning({ id: carts.id });
    return cart.id;
  }
  const [cart] = await db.insert(carts).values({}).returning({ id: carts.id });
  (await cookies()).set(COOKIE, cart.id, {
    httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: 60 * 60 * 24 * 60,
  });
  return cart.id;
}

/** Moves what a visitor picked before signing in to their account's cart. */
export async function mergeGuestCart(userId: string) {
  const guestId = await guestCartId();
  if (!guestId) return;
  await db.transaction(async (tx) => {
    const [guest] = await tx.select().from(carts).where(and(eq(carts.id, guestId), isNull(carts.userId))).for("update");
    if (!guest) return;
    const [mine] = await tx.select({ id: carts.id }).from(carts).where(eq(carts.userId, userId)).for("update");
    if (!mine) {
      await tx.update(carts).set({ userId }).where(eq(carts.id, guestId));
      return;
    }
    const items = await tx.select().from(cartItems).where(eq(cartItems.cartId, guestId));
    if (items.length)
      await tx.insert(cartItems).values(items.map((i) => ({ ...i, cartId: mine.id }))).onConflictDoUpdate({
        target: [cartItems.cartId, cartItems.variantId],
        set: { quantity: sql`greatest(${cartItems.quantity}, excluded.quantity)` },
      });
    if (guest.promoCode) await tx.update(carts).set({ promoCode: guest.promoCode }).where(eq(carts.id, mine.id));
    await tx.delete(carts).where(eq(carts.id, guestId));
  });
  (await cookies()).delete(COOKIE);
}

export async function loadCart(cartId: string | null, deliveryFee = 0) {
  const [found, [saved]] = cartId ? await Promise.all([
    db
        .select({
          variantId: variants.id, productId: products.id, slug: products.slug, name: products.name, price: products.price,
          images: products.images, colourImages: products.colourImages, size: variants.size, colour: variants.colour, quantity: cartItems.quantity,
          stock: sql<number>`case when ${products.active} and not ${variants.archived} then ${variants.stock} else 0 end`.mapWith(Number),
        })
        .from(cartItems)
        .innerJoin(variants, eq(variants.id, cartItems.variantId))
        .innerJoin(products, eq(products.id, variants.productId))
        .where(eq(cartItems.cartId, cartId))
        .orderBy(asc(cartItems.addedAt), asc(variants.id)),
    db.select({ code: carts.promoCode, promo: promotions }).from(carts).leftJoin(promotions, eq(promotions.code, carts.promoCode)).where(eq(carts.id, cartId)),
  ]) : [[], []];
  const rows = found.map(({ images, colourImages, ...row }) => ({ ...row, image: photoFor({ images, colourImages }, row.colour) ?? null }));
  const subtotal = rows.reduce((sum, r) => sum + r.price * r.quantity, 0);
  const code = saved?.code;
  const promo = saved?.promo ?? undefined;
  const promoProblem = code ? promotionProblem(promo, subtotal) : null;
  const validPromo = code && !promoProblem ? promo! : null;
  return {
    items: rows,
    count: rows.reduce((sum, r) => sum + r.quantity, 0),
    /** True when something in the cart sold out, or has fewer left than the customer wants. */
    hasStockProblem: rows.some((r) => r.quantity > r.stock),
    promoCode: code ?? null,
    promoProblem,
    promo: validPromo,
    ...totals(subtotal, deliveryFee, validPromo),
  };
}

export type Cart = Awaited<ReturnType<typeof loadCart>>;
export const getCart = cache(async () => loadCart(await currentCartId()));
