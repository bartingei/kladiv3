import { z } from "zod";
import { UserError } from "./errors";
import { today } from "./format";

/* What the admin's forms have in common. */

export const id = z.coerce.number().int().positive();
export const keys = <T extends string>(o: Record<T, unknown>) => Object.keys(o) as [T, ...T[]];
export const optionalInt = z.union([z.literal("").transform(() => null), z.coerce.number().int().min(0)]).nullish().transform((v) => v ?? null);
/** Date boxes hold Nairobi time. */
export const localDate = z.string().optional().transform((v) => (v ? new Date(`${v}:00+03:00`) : null))
  .refine((d) => !d || !Number.isNaN(d.getTime()), "That date is not valid.");
export const link = z.string().trim().max(300).refine((v) => !v || /^(\/(?!\/)|https:\/\/)/.test(v), "Links start with / or https://");

export function read<T extends z.ZodType>(schema: T, form: FormData): z.infer<T> {
  const parsed = schema.safeParse(Object.fromEntries(form));
  if (!parsed.success) throw new UserError(parsed.error.issues[0].message);
  return parsed.data;
}

/** A day that has been, as YYYY-MM-DD in Nairobi. */
export const pastDay = z.iso.date("Choose a date.").refine((d) => d <= today(), "The date cannot be in the future.").refine((d) => d >= "2000-01-01", "That date is too long ago.");
export const shillings = (message: string) => z.coerce.number({ error: message }).int("Use whole shillings.").min(1, message).max(100_000_000, "That amount is too large.");
