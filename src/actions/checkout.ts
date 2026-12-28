"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { deliveryOptions, type DeliveryId } from "@/config/shop";
import { currentCartId } from "@/lib/cart";
import { attempt, UserError, type FormState } from "@/lib/errors";
import { normalisePhone } from "@/lib/format";
import { findOrderByToken, placeOrder, releaseExpiredOrders } from "@/lib/orders";
import { availableMethods, startPayment } from "@/lib/payments";
import { allow, limitByIp } from "@/lib/rate-limit";
import { getUser } from "@/lib/session";

const deliveryIds = deliveryOptions.map((d) => d.id) as [DeliveryId, ...DeliveryId[]];
const method = z.enum(["mpesa", "card", "demo"], { error: "Choose how to pay." });
const phone = z.string().transform((value, ctx) => {
  const normal = normalisePhone(value);
  if (!normal) ctx.addIssue({ code: "custom", message: "Type a Kenyan mobile number, like 0712 345 678." });
  return normal ?? "";
});

const checkoutSchema = z.object({
  name: z.string().trim().min(2, "Type your full name.").max(100),
  email: z.email("Type an email address like name@example.com.").max(200).transform((e) => e.toLowerCase()),
  phone,
  otherPhone: z.string().trim().max(20).default("").transform((v, ctx) => {
    const normal = v && normalisePhone(v);
    if (normal === null) ctx.addIssue({ code: "custom", message: "The additional phone number is not a Kenyan mobile number." });
    return normal ?? "";
  }),
  delivery: z.enum(deliveryIds, { error: "Choose a delivery option." }),
  address: z.string().trim().max(500).default(""),
  notes: z.string().trim().max(500).default(""),
  method,
  /** The number that pays, when it is not the one for the delivery. */
  payPhone: phone.optional(),
}).refine((d) => !deliveryOptions.find((o) => o.id === d.delivery)?.needsAddress || d.address.length >= 5, {
  message: "Type the delivery address: the area, the street and the building, or the courier office.",
});

export async function checkout(_: FormState, form: FormData): Promise<FormState> {
  let destination = "";
  const result = await attempt(async () => {
    const parsed = checkoutSchema.safeParse(Object.fromEntries(form));
    if (!parsed.success) throw new UserError(parsed.error.issues[0].message);
    const { method: chosen, payPhone, ...details } = parsed.data;
    if (!availableMethods().includes(chosen)) throw new UserError("That way to pay is not available right now.");
    await limitByIp("checkout", 15, 3600);
    await releaseExpiredOrders();
    const cartId = await currentCartId();
    if (!cartId) throw new UserError("Your cart is empty.");
    const order = await placeOrder(cartId, (await getUser())?.id ?? null, details);
    destination = `/orders/${order.token}`;
    // From here on the order exists, so a payment problem is shown on the order page, where it can be tried again.
    try {
      destination = (await startPayment(order, chosen, payPhone ?? details.phone)) ?? destination;
    } catch (error) {
      if (!(error instanceof UserError)) console.error(error);
      destination += "?payment=retry";
    }
  });
  if (destination) {
    // The cart count in the header is now zero.
    revalidatePath("/", "layout");
    redirect(destination);
  }
  return result;
}

export async function payAgain(_: FormState, form: FormData): Promise<FormState> {
  let cardPage: string | null = null;
  const result = await attempt(async () => {
    const parsed = z.object({ token: z.string().max(100), method, phone: z.string().optional() }).safeParse(Object.fromEntries(form));
    if (!parsed.success) throw new UserError(parsed.error.issues[0].message);
    const found = await findOrderByToken(parsed.data.token);
    if (!found) throw new UserError("That order does not exist.");
    const number = parsed.data.method === "mpesa" ? normalisePhone(parsed.data.phone ?? "") : found.order.phone;
    if (!number) throw new UserError("Type a Kenyan mobile number, like 0712 345 678.");
    // Prompts land on someone's phone, so they are limited per order and per number.
    if (!(await allow(`pay:${found.order.id}`, 8, 1800)) || !(await allow(`pay-phone:${number}`, 8, 1800)))
      throw new UserError("Too many payment tries. Please wait a few minutes.");
    cardPage = await startPayment(found.order, parsed.data.method, number);
    return { ok: true };
  });
  if (cardPage) redirect(cardPage);
  return result;
}
