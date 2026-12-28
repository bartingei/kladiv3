"use server";

import { randomBytes } from "node:crypto";
import { and, eq, or, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { shop } from "@/config/shop";
import { db } from "@/db";
import { messages, orders, products, subscribers, wishlistItems } from "@/db/schema";
import { sendEmail, simpleEmail } from "@/lib/email";
import { attempt, UserError, type FormState } from "@/lib/errors";
import { normalisePhone, parseOrderNumber } from "@/lib/format";
import { allow, limitByIp } from "@/lib/rate-limit";
import { addComment, deleteComment, deleteReview, rateOrder, saveReview } from "@/lib/reviews";
import { getUser, requireUser } from "@/lib/session";

export async function toggleWish(productId: number, slug: string) {
  const user = await requireUser(`/product/${encodeURIComponent(slug)}`);
  const id = z.number().int().positive().parse(productId);
  const removed = await db.delete(wishlistItems)
    .where(and(eq(wishlistItems.userId, user.id), eq(wishlistItems.productId, id))).returning();
  if (!removed.length) {
    const [product] = await db.select({ id: products.id }).from(products).where(eq(products.id, id));
    if (product) await db.insert(wishlistItems).values({ userId: user.id, productId: id }).onConflictDoNothing();
  }
  revalidatePath("/", "layout");
}

export async function subscribe(_: FormState, form: FormData): Promise<FormState> {
  return attempt(async () => {
    const email = z.email().max(200).safeParse(String(form.get("email") ?? "").trim().toLowerCase());
    if (!email.success) throw new UserError("Type an email address like name@example.com.");
    await limitByIp("newsletter", 6, 3600);
    const token = randomBytes(24).toString("base64url");
    const [row] = await db.insert(subscribers).values({ email: email.data, token })
      .onConflictDoUpdate({ target: subscribers.email, set: { email: email.data } }).returning();
    // The answer is the same for everyone, so this form does not reveal who is subscribed.
    if ((!row.confirmedAt || row.unsubscribedAt) && (await allow(`newsletter-mail:${row.email}`, 2, 86_400)))
      await sendEmail(simpleEmail(row.email, `Confirm your ${shop.name} newsletter`, "Confirm that you want an email when new pieces arrive. If you did not ask for this, ignore it.", { label: "Yes, sign me up", href: `${shop.url}/newsletter/${row.token}` }));
    return { ok: true, message: "Check your email and tap the link to confirm." };
  });
}

export async function confirmSubscription(token: string, on: boolean) {
  await db.update(subscribers).set(on ? { confirmedAt: new Date(), unsubscribedAt: null } : { unsubscribedAt: new Date() })
    .where(eq(subscribers.token, z.string().max(100).parse(token)));
  redirect(`/newsletter/${encodeURIComponent(token)}`);
}

const contactSchema = z.object({
  name: z.string().trim().min(1, "Type your name.").max(100),
  email: z.email("Type an email address like name@example.com.").max(200),
  subject: z.string().trim().min(1, "Choose a subject.").max(100),
  body: z.string().trim().min(5, "Type your message.").max(4000),
});

export async function sendMessage(_: FormState, form: FormData): Promise<FormState> {
  return attempt(async () => {
    const parsed = contactSchema.safeParse(Object.fromEntries(form));
    if (!parsed.success) throw new UserError(parsed.error.issues[0].message);
    await limitByIp("contact", 5, 3600);
    await db.insert(messages).values(parsed.data);
    if (shop.supportEmail)
      await sendEmail(simpleEmail(shop.supportEmail, `Message from ${parsed.data.name}: ${parsed.data.subject}`, `${parsed.data.body}\n\nReply to: ${parsed.data.email}`));
    return { ok: true, message: "Thank you. We have your message and will reply by email." };
  });
}

export async function trackOrder(_: FormState, form: FormData): Promise<FormState> {
  let token = "";
  const result = await attempt(async () => {
    await limitByIp("track", 15, 900);
    const typed = String(form.get("number") ?? "").trim().slice(0, 60);
    const number = parseOrderNumber(typed);
    const contact = String(form.get("contact") ?? "").trim();
    if (!typed || !contact) throw new UserError("Fill in both boxes. The order number looks like K00012.");
    const phone = normalisePhone(contact);
    const [order] = await db.select({ token: orders.token }).from(orders).where(and(
      or(number ? eq(orders.number, number) : undefined, eq(sql`upper(${orders.trackingNumber})`, typed.toUpperCase())),
      or(eq(sql`lower(${orders.email})`, contact.toLowerCase()), phone ? eq(orders.phone, phone) : undefined),
    )).limit(1);
    if (!order)
      throw new UserError("We could not find an order with that number and that phone or email.");
    token = order.token;
  });
  if (token) redirect(`/orders/${token}`);
  return result;
}

/** Reviews and comments come from accounts, so one person cannot flood a product. */
async function writer(kind: "review" | "comment") {
  const user = await getUser();
  if (!user) throw new UserError(`Login to leave a ${kind}.`);
  if (user.role !== "admin" && !(await allow(`${kind}:${user.id}`, 10, 3600))) throw new UserError("That is a lot at once. Please wait an hour and try again.");
  return user;
}
const showChanges = () => { revalidatePath("/product/[slug]", "page"); revalidatePath("/admin", "layout"); };
const rowId = z.coerce.number().int().positive();

export async function submitReview(_: FormState, form: FormData): Promise<FormState> {
  return attempt(async () => {
    const parsed = z.object({
      productId: rowId,
      rating: z.coerce.number({ error: "Choose a star rating." }).int().min(1, "Choose a star rating.").max(5),
      body: z.string().trim().min(5, "Write a few words about it.").max(2000),
    }).safeParse(Object.fromEntries(form));
    if (!parsed.success) throw new UserError(parsed.error.issues[0].message);
    await saveReview((await writer("review")).id, parsed.data);
    revalidatePath("/", "layout");
    return { ok: true, message: "Thank you. Your review will show once the shop has checked it." };
  });
}

export async function submitComment(_: FormState, form: FormData): Promise<FormState> {
  return attempt(async () => {
    const parsed = z.object({
      productId: rowId, reviewId: rowId.optional(), parentId: rowId.optional(),
      body: z.string().trim().min(2, "Type your comment.").max(1000),
    }).safeParse(Object.fromEntries(form));
    if (!parsed.success) throw new UserError(parsed.error.issues[0].message);
    const user = await writer("comment");
    // The shop checks comments by customers. Its own go straight up.
    const live = user.role === "admin";
    await addComment(user.id, parsed.data, live ? "published" : "pending");
    showChanges();
    return { ok: true, message: live ? "Posted." : "Thank you. Your comment will show once the shop has checked it." };
  });
}

export async function submitOrderRating(_: FormState, form: FormData): Promise<FormState> {
  return attempt(async () => {
    const parsed = z.object({
      token: z.string().max(100),
      rating: z.coerce.number({ error: "Choose a star rating." }).int().min(1, "Choose a star rating.").max(5),
      body: z.string().trim().max(2000).default(""),
    }).safeParse(Object.fromEntries(form));
    if (!parsed.success) throw new UserError(parsed.error.issues[0].message);
    await limitByIp("rate-order", 20, 3600);
    await rateOrder(parsed.data.token, parsed.data.rating, parsed.data.body);
    revalidatePath("/", "layout");
    return { ok: true, message: "Thank you for telling us." };
  });
}

export async function removeOwn(kind: "review" | "comment", id: number) {
  const user = await getUser();
  if (!user) return;
  await (z.enum(["review", "comment"]).parse(kind) === "review" ? deleteReview : deleteComment)(user.id, rowId.parse(id));
  revalidatePath("/", "layout");
}
