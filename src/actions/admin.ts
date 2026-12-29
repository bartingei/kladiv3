"use server";

import { and, eq, isNull, or, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import sharp from "sharp";
import { z } from "zod";
import { conditions, departments, type Condition, type Department } from "@/config/shop";
import { db, type Tx } from "@/db";
import {
  banners, categories, comments, media, messages, orderItems, orders, products, promotions, reviews, stockMovements, variants,
} from "@/db/schema";
import { attempt, UserError, type FormState } from "@/lib/errors";
import { normalisePhone, slugify } from "@/lib/format";
import {
  cancelInPersonSale, changeOrderStatus, changeRider, inPersonMethods, markOrderRefunded, recordInPersonSale, sendConfirmation, statusLabels, type InPersonMethod, type OrderStatus,
} from "@/lib/orders";
import { normaliseCode } from "@/lib/promotions";
import { recalculateRating } from "@/lib/reviews";
import { audit, requireAdmin } from "@/lib/session";

const id = z.coerce.number().int().positive();
const keys = <T extends string>(o: Record<T, unknown>) => Object.keys(o) as [T, ...T[]];
const optionalInt = z.union([z.literal("").transform(() => null), z.coerce.number().int().min(0)]).nullish().transform((v) => v ?? null);
/** Date boxes hold Nairobi time. */
const localDate = z.string().optional().transform((v) => (v ? new Date(`${v}:00+03:00`) : null))
  .refine((d) => !d || !Number.isNaN(d.getTime()), "That date is not valid.");
const link = z.string().trim().max(300).refine((v) => !v || /^(\/(?!\/)|https:\/\/)/.test(v), "Links start with / or https://");

function read<T extends z.ZodType>(schema: T, form: FormData): z.infer<T> {
  const parsed = schema.safeParse(Object.fromEntries(form));
  if (!parsed.success) throw new UserError(parsed.error.issues[0].message);
  return parsed.data;
}

/* ---------- Products and stock ---------- */

async function changeStock(tx: Tx, variantId: number, delta: number, reason: string, userId: string) {
  if (!delta) return;
  const [row] = await tx.update(variants).set({ stock: sql`${variants.stock} + ${delta}` })
    .where(and(eq(variants.id, variantId), sql`${variants.stock} + ${delta} >= 0`)).returning({ id: variants.id });
  if (!row) throw new UserError("Some of that stock was sold while you were editing. Reload the page and try again.");
  await tx.insert(stockMovements).values({ variantId, delta, reason, userId });
}

/** Sales made before the buying cost was known, or with an estimate, get the real one now. Sales with a real cost keep it. */
async function fillPastCosts(tx: Tx, productId: number, cost: number | null) {
  if (cost !== null) await tx.update(orderItems).set({ cost, costEstimated: false }).where(and(eq(orderItems.productId, productId), or(isNull(orderItems.cost), orderItems.costEstimated)));
}

const variantInput = z.array(z.object({
  id: z.number().int().positive().nullable(),
  size: z.string().trim().min(1, "Every option needs a size. Use \"One size\" if it has none.").max(30),
  colour: z.string().trim().max(30),
  stock: z.number({ error: "Stock must be a number." }).int().min(0).max(100_000),
  /** The stock shown when the page was opened, so sales made since then are kept. */
  was: z.number().int(),
})).min(1, "Add at least one size.").max(60);

const productInput = z.object({
  id: optionalInt,
  name: z.string().trim().min(2, "Type a product name.").max(120),
  description: z.string().trim().max(4000),
  brand: z.string().trim().max(60),
  categoryId: id,
  department: z.enum(keys<Department>(departments)),
  condition: z.enum(keys<Condition>(conditions)),
  price: z.coerce.number({ error: "Type a price." }).int().min(1, "Type a price.").max(10_000_000),
  compareAtPrice: optionalInt,
  cost: optionalInt,
  images: z.string().transform((v) => JSON.parse(v)).pipe(z.array(z.string().regex(/^\/(media|images)\/[\w\-./]+$/)).max(8)),
  colourImages: z.string().transform((v) => JSON.parse(v)).pipe(z.record(z.string().min(1).max(30), z.string())),
  variants: z.string().transform((v) => JSON.parse(v)).pipe(variantInput),
  active: z.literal("on").optional(),
  featured: z.literal("on").optional(),
});

export async function saveProduct(_: FormState, form: FormData): Promise<FormState> {
  const admin = await requireAdmin();
  const result = await attempt(async () => {
    const { id: productId, variants: options, ...input } = read(productInput, form);
    if (input.compareAtPrice !== null && input.compareAtPrice <= input.price) throw new UserError("The old price must be higher than the price. Leave it empty if there is no sale.");
    const optionKeys = options.map((o) => `${o.size}|${o.colour}`.toLowerCase());
    if (new Set(optionKeys).size !== options.length) throw new UserError("Two options have the same size and colour.");
    // Only photos and colours that this product still has.
    const colourImages = Object.fromEntries(Object.entries(input.colourImages).filter(([colour, src]) => input.images.includes(src) && options.some((o) => o.colour === colour)));
    const values = { ...input, colourImages, brand: input.brand || null, active: input.active === "on", featured: input.featured === "on", updatedAt: new Date() };

    await db.transaction(async (tx) => {
      let target = productId;
      if (target) {
        // The address stays the same when the name changes, so links and search results keep working.
        const [before] = await tx.select({ cost: products.cost, costEstimated: products.costEstimated }).from(products).where(eq(products.id, target)).for("update");
        // An estimate that was left as it is stays an estimate. The list of products has a button that confirms it.
        const costEstimated = Boolean(before?.costEstimated) && before.cost === input.cost;
        await tx.update(products).set({ ...values, costEstimated }).where(eq(products.id, target));
        if (!costEstimated) await fillPastCosts(tx, target, input.cost);
      } else {
        const base = slugify(input.name) || "item";
        const [clash] = await tx.select({ id: products.id }).from(products).where(eq(products.slug, base));
        const [created] = await tx.insert(products).values({ ...values, slug: clash ? `${base}-${Date.now().toString(36)}` : base }).returning({ id: products.id });
        target = created.id;
      }
      const existing = await tx.select().from(variants).where(eq(variants.productId, target));
      const kept = new Set<number>();
      const names: { id: number; size: string; colour: string; archived: boolean }[] = [];
      // Move options out of the way first, so two of them can swap names without clashing.
      await tx.update(variants).set({ archived: true, size: sql`${variants.size} || ' #' || ${variants.id}` }).where(eq(variants.productId, target));
      for (const option of options) {
        const old = existing.find((v) => v.id === option.id)
          ?? existing.find((v) => !options.some((o) => o.id === v.id) && v.size === option.size && v.colour === option.colour);
        if (old && !kept.has(old.id)) {
          kept.add(old.id);
          names.push({ id: old.id, size: option.size, colour: option.colour, archived: false });
          await changeStock(tx, old.id, option.stock - (option.id ? option.was : old.stock), "Edited in product page", admin.id);
        } else {
          const [fresh] = await tx.insert(variants).values({
            productId: target, size: option.size, colour: option.colour, stock: 0,
            sku: `P${target}-${slugify(`${option.size} ${option.colour}`)}-${Math.random().toString(36).slice(2, 6)}`.toUpperCase(),
          }).returning({ id: variants.id });
          await changeStock(tx, fresh.id, option.stock, "First stock", admin.id);
        }
      }
      for (const v of existing) {
        const nameTaken = options.some((o) => o.size === v.size && o.colour === v.colour);
        if (!kept.has(v.id) && !nameTaken) names.push({ id: v.id, size: v.size, colour: v.colour, archived: true });
      }
      // The final names go in with one update, however many options there are.
      if (names.length)
        await tx.update(variants).set({ size: sql`n.size`, colour: sql`n.colour`, archived: sql`n.archived` })
          .from(sql`jsonb_to_recordset(${JSON.stringify(names)}::jsonb) as n(id int, size text, colour text, archived boolean)`).where(sql`${variants.id} = n.id`);
    });
    await audit(admin.id, productId ? "Edited product" : "Added product", input.name);
    revalidatePath("/", "layout");
  });
  if (result.ok) redirect("/admin/products?saved=1");
  return result;
}

export async function uploadImage(form: FormData): Promise<{ url?: string; error?: string }> {
  await requireAdmin();
  const file = form.get("file");
  if (!(file instanceof File) || !file.size) return { error: "Choose a photo." };
  if (file.size > 4_000_000) return { error: "That photo is too large." };
  try {
    // Re-encoding also removes hidden data such as the place where the photo was taken.
    const data = await sharp(Buffer.from(await file.arrayBuffer()), { limitInputPixels: 50_000_000 })
      .rotate().resize(1400, 1400, { fit: "inside", withoutEnlargement: true }).webp({ quality: 82 }).toBuffer();
    const [row] = await db.insert(media).values({ data }).returning({ id: media.id });
    return { url: `/media/${row.id}` };
  } catch {
    return { error: "That file could not be read as a photo. Use JPG, PNG or WebP." };
  }
}

export async function adjustStock(_: FormState, form: FormData): Promise<FormState> {
  const admin = await requireAdmin();
  return attempt(async () => {
    const input = read(z.object({
      variantId: id, was: z.coerce.number().int(), stock: z.coerce.number({ error: "Type a number." }).int().min(0, "Stock cannot be below 0.").max(100_000),
      reason: z.string().trim().max(100),
    }), form);
    await db.transaction((tx) => changeStock(tx, input.variantId, input.stock - input.was, input.reason || "Stock count", admin.id));
    await audit(admin.id, "Changed stock", `Option ${input.variantId}: ${input.was} to ${input.stock}`);
    revalidatePath("/", "layout");
    return { ok: true, message: "Saved" };
  });
}

export async function saveCost(_: FormState, form: FormData): Promise<FormState> {
  const admin = await requireAdmin();
  return attempt(async () => {
    const input = read(z.object({ productId: id, cost: optionalInt }), form);
    const name = await db.transaction(async (tx) => {
      const [row] = await tx.update(products).set({ cost: input.cost, costEstimated: false }).where(eq(products.id, input.productId)).returning({ name: products.name });
      if (!row) throw new UserError("That product does not exist.");
      await fillPastCosts(tx, input.productId, input.cost);
      return row.name;
    });
    await audit(admin.id, "Changed buying cost", `${name}: ${input.cost ?? "empty"}`);
    revalidatePath("/admin", "layout");
    return { ok: true, message: "Saved" };
  });
}

export async function addCategory(_: FormState, form: FormData): Promise<FormState> {
  const admin = await requireAdmin();
  return attempt(async () => {
    const { name } = read(z.object({ name: z.string().trim().min(2, "Type a name.").max(40) }), form);
    const [row] = await db.insert(categories).values({ name, slug: slugify(name), position: 99 }).onConflictDoNothing().returning();
    if (!row) throw new UserError("That category already exists.");
    await audit(admin.id, "Added category", name);
    revalidatePath("/", "layout");
    return { ok: true, message: `${name} added.` };
  });
}

/* ---------- Orders ---------- */

const riderInput = z.object({
  courier: z.string().trim().max(60).default(""),
  riderPhone: z.string().trim().max(30).default("").transform((v) => (v ? normalisePhone(v) ?? "" : null))
    .refine((v) => v !== "", "The rider's phone must be a Kenyan mobile number, like 0712 345 678."),
  trackingNumber: z.string().trim().max(60).default(""),
});

export async function updateOrder(_: FormState, form: FormData): Promise<FormState> {
  const admin = await requireAdmin();
  return attempt(async () => {
    const { orderId, status, ...rider } = read(riderInput.extend({ orderId: z.uuid(), status: z.enum(keys<OrderStatus>(statusLabels)) }), form);
    await changeOrderStatus(orderId, status, admin.id, rider);
    await audit(admin.id, `Order set to ${statusLabels[status]}`, orderId);
    // Cancelling puts the pieces back on sale.
    revalidatePath("/", "layout");
    return { ok: true, message: `Order is now "${statusLabels[status]}".` };
  });
}

export async function updateRider(_: FormState, form: FormData): Promise<FormState> {
  const admin = await requireAdmin();
  return attempt(async () => {
    const { orderId, ...rider } = read(riderInput.extend({ orderId: z.uuid() }), form);
    const changed = await changeRider(orderId, rider);
    if (!changed) return { ok: true, message: "Nothing was changed." };
    await audit(admin.id, "Changed the rider", orderId);
    revalidatePath("/admin", "layout");
    return { ok: true, message: `Saved. ${changed.emailed ? "The customer got an email." : "The email to the customer was not sent."} Use the buttons above to send the new details on WhatsApp.` };
  });
}

export async function resendConfirmation(_: FormState, form: FormData): Promise<FormState> {
  const admin = await requireAdmin();
  return attempt(async () => {
    const orderId = z.uuid().parse(form.get("orderId"));
    await db.update(orders).set({ confirmationSentAt: null }).where(eq(orders.id, orderId));
    const problem = await sendConfirmation(orderId);
    if (problem) throw new UserError(`The email was not sent. ${problem}`);
    await audit(admin.id, "Sent confirmation again", orderId);
    revalidatePath(`/admin/orders/${orderId}`);
    return { ok: true, message: "Email sent." };
  });
}

export async function markRefunded(form: FormData) {
  const admin = await requireAdmin();
  const orderId = z.uuid().parse(form.get("orderId"));
  await markOrderRefunded(orderId);
  await audit(admin.id, "Marked as refunded", orderId);
  revalidatePath("/admin", "layout");
}

/* ---------- In-person sales ---------- */

const amount = z.number({ error: "Every piece needs a price." }).int("Use whole shillings.").min(1, "Every piece needs a price.").max(10_000_000);
const count = z.number({ error: "Every piece needs a count." }).int().min(1, "Every piece needs a count.").max(1000);
const saleLines = z.array(z.object({
  variantId: z.number().int().positive().nullable(), price: amount, quantity: count,
  name: z.string().trim().max(120).default(""), cost: z.number().int("Use whole shillings.").min(0, "A buying cost cannot be below 0.").max(10_000_000).nullable().default(null),
}).refine((l) => l.variantId !== null || l.name.length >= 2, "Type what the other piece is.")
  .transform(({ variantId, name, cost, ...line }) => (variantId === null ? { variantId, name, cost, ...line } : { variantId, ...line })))
  .min(1, "Add at least one piece.").max(60);

export async function saveInPersonSale(_: FormState, form: FormData): Promise<FormState> {
  const admin = await requireAdmin();
  let orderId = "";
  const result = await attempt(async () => {
    const { phone, ...input } = read(z.object({
      id: z.uuid(), lines: z.string().transform((v) => JSON.parse(v)).pipe(saleLines),
      method: z.enum(keys<InPersonMethod>(inPersonMethods), { error: "Choose how the customer paid." }),
      receipt: z.string().trim().max(60), name: z.string().trim().max(100), phone: z.string().trim().max(30), notes: z.string().trim().max(500), soldAt: localDate,
    }), form);
    const number = phone ? normalisePhone(phone) : "";
    if (number === null) throw new UserError("That phone number is not a Kenyan mobile number. Leave it empty if you do not need it.");
    if (input.soldAt && input.soldAt.getTime() > Date.now() + 60_000) throw new UserError("The time of the sale cannot be in the future.");
    const order = await recordInPersonSale({ ...input, phone: number }, admin.id);
    orderId = order.id;
    await audit(admin.id, "Recorded in-person sale", order.id);
    revalidatePath("/", "layout");
  });
  if (result.ok) redirect(`/admin/sell?saved=${orderId}`);
  return result;
}

export async function undoInPersonSale(_: FormState, form: FormData): Promise<FormState> {
  const admin = await requireAdmin();
  return attempt(async () => {
    const { orderId } = read(z.object({ orderId: z.uuid() }), form);
    await cancelInPersonSale(orderId, admin.id);
    await audit(admin.id, "Cancelled in-person sale", orderId);
    revalidatePath("/", "layout");
    return { ok: true, message: "The sale is cancelled and its pieces are back in stock." };
  });
}

/* ---------- Promotions and banners ---------- */

export async function savePromotion(_: FormState, form: FormData): Promise<FormState> {
  const admin = await requireAdmin();
  return attempt(async () => {
    const input = read(z.object({
      code: z.string().transform(normaliseCode).pipe(z.string().regex(/^[A-Z0-9-]{3,30}$/, "Codes use 3 to 30 letters, numbers or dashes.")),
      type: z.enum(["percent", "fixed", "free_delivery"]),
      value: optionalInt, minSubtotal: optionalInt, maxUses: optionalInt, startsAt: localDate, endsAt: localDate,
    }), form);
    if (input.type === "percent" && !(input.value && input.value <= 100)) throw new UserError("The percentage must be from 1 to 100.");
    if (input.type === "fixed" && !input.value) throw new UserError("Type how many shillings to take off.");
    const [row] = await db.insert(promotions).values({ ...input, value: input.value ?? 0, minSubtotal: input.minSubtotal ?? 0, maxUses: input.maxUses || null }).onConflictDoNothing().returning();
    if (!row) throw new UserError("That code already exists.");
    await audit(admin.id, "Added discount code", input.code);
    revalidatePath("/admin/promotions");
    return { ok: true, message: `${input.code} is ready to use.` };
  });
}

export async function saveBanner(_: FormState, form: FormData): Promise<FormState> {
  const admin = await requireAdmin();
  return attempt(async () => {
    const input = read(z.object({
      kind: z.enum(["bar", "popup"]), title: z.string().trim().min(2, "Type the main line.").max(120), body: z.string().trim().max(400),
      linkLabel: z.string().trim().max(40), linkHref: link, collectEmail: z.literal("on").optional(), startsAt: localDate, endsAt: localDate,
    }), form);
    await db.insert(banners).values({ ...input, linkLabel: input.linkLabel || null, linkHref: input.linkHref || null, collectEmail: input.collectEmail === "on" });
    await audit(admin.id, "Added banner", input.title);
    revalidatePath("/", "layout");
    return { ok: true, message: "Saved. It is live now, or from its start date." };
  });
}

export async function setActive(kind: "promotion" | "banner", rowId: number, active: boolean) {
  const admin = await requireAdmin();
  const table = kind === "promotion" ? promotions : banners;
  await db.update(table).set({ active: z.boolean().parse(active) }).where(eq(table.id, id.parse(rowId)));
  await audit(admin.id, `${active ? "Turned on" : "Turned off"} ${kind}`, String(rowId));
  revalidatePath("/", "layout");
}

/* ---------- Reviews, comments and messages ---------- */

export async function moderateReview(reviewId: number, status: "published" | "hidden") {
  const admin = await requireAdmin();
  const [row] = await db.update(reviews).set({ status: z.enum(["published", "hidden"]).parse(status) }).where(eq(reviews.id, id.parse(reviewId))).returning();
  if (row) await recalculateRating(row.productId);
  await audit(admin.id, `Review ${status}`, String(reviewId));
  revalidatePath("/", "layout");
}

export async function moderateComment(commentId: number, status: "published" | "hidden") {
  const admin = await requireAdmin();
  await db.update(comments).set({ status: z.enum(["published", "hidden"]).parse(status) }).where(eq(comments.id, id.parse(commentId)));
  await audit(admin.id, `Comment ${status}`, String(commentId));
  revalidatePath("/", "layout");
}

export async function setHandled(messageId: number, handled: boolean) {
  await requireAdmin();
  await db.update(messages).set({ handled: z.boolean().parse(handled) }).where(eq(messages.id, id.parse(messageId)));
  revalidatePath("/admin", "layout");
}
