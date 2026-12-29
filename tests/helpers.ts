import { sql } from "drizzle-orm";
import { db } from "@/db";
import { cartItems, carts, categories, payments, products, variants } from "@/db/schema";
import type { CheckoutDetails } from "@/lib/orders";

export const details: CheckoutDetails = {
  name: "Test Buyer", email: "buyer@example.com", phone: "254712345678", delivery: "nairobi", address: "Test Road 1", notes: "",
};

export const reset = () =>
  db.execute(sql`truncate suppliers, expenses, staff_invites, categories, products, variants, carts, orders, promotions, "user" restart identity cascade`);

let n = 0;
export async function makeProduct(opts: Partial<typeof products.$inferInsert> & { stock?: number; category?: string; sizes?: string[] } = {}) {
  const { stock = 1, category = "Jackets", sizes = ["M"], ...rest } = opts;
  n++;
  const [cat] = await db.insert(categories).values({ name: category, slug: category.toLowerCase() })
    .onConflictDoUpdate({ target: categories.slug, set: { name: category } }).returning();
  const [product] = await db.insert(products).values({
    name: `Item ${n}`, slug: `item-${n}`, categoryId: cat.id, department: "men", condition: "good", price: 1000, ...rest,
  }).returning();
  const options = await db.insert(variants).values(sizes.map((size) => ({ productId: product.id, size, sku: `T${n}-${size}`, stock }))).returning();
  return { product, variant: options[0], variants: options };
}

export async function makeCart(variantIds: number[], quantity = 1, promoCode?: string) {
  const [cart] = await db.insert(carts).values({ promoCode }).returning();
  await db.insert(cartItems).values(variantIds.map((variantId) => ({ cartId: cart.id, variantId, quantity })));
  return cart.id;
}

export async function makePayment(orderId: string, amount: number) {
  const [payment] = await db.insert(payments).values({ orderId, provider: "mpesa", reference: `ref-${++n}`, amount }).returning();
  return payment.id;
}
