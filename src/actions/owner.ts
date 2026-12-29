"use server";

import { and, eq, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/db";
import { expenses, purchases, staffInvites, suppliers } from "@/db/schema";
import { attempt, UserError, type FormState } from "@/lib/errors";
import { expenseCategories, type ExpenseCategory } from "@/lib/expenses";
import { id, keys, optionalInt, pastDay, read, shillings } from "@/lib/form-input";
import { money, normalisePhone } from "@/lib/format";
import { audit, requireAdmin } from "@/lib/session";
import { createInvite, removeStaff } from "@/lib/staff";

/* Suppliers, expenses and staff. Everything here is only for the owner. */

const refresh = () => revalidatePath("/admin", "layout");

/* ---------- Suppliers ---------- */

export async function saveSupplier(_: FormState, form: FormData): Promise<FormState> {
  const admin = await requireAdmin();
  let created = 0;
  const result = await attempt(async () => {
    const { id: supplierId, phone, ...input } = read(z.object({
      id: optionalInt, name: z.string().trim().min(2, "Type the supplier's name.").max(100), phone: z.string().trim().max(30),
      place: z.string().trim().max(120), notes: z.string().trim().max(1000),
    }), form);
    const number = phone ? normalisePhone(phone) : "";
    if (number === null) throw new UserError("The phone must be a Kenyan mobile number, like 0712 345 678. You can put other numbers in the notes.");
    const values = { ...input, phone: number };
    const [row] = supplierId
      ? await db.update(suppliers).set(values).where(eq(suppliers.id, supplierId)).returning({ id: suppliers.id })
      : await db.insert(suppliers).values(values).returning({ id: suppliers.id });
    if (!row) throw new UserError("That supplier does not exist.");
    if (!supplierId) created = row.id;
    await audit(admin.id, supplierId ? "Edited supplier" : "Added supplier", input.name);
    refresh();
    return { ok: true, message: "Saved." };
  });
  if (created) redirect(`/admin/suppliers/${created}`);
  return result;
}

export async function setSupplierActive(supplierId: number, active: boolean) {
  const admin = await requireAdmin();
  const [row] = await db.update(suppliers).set({ active: z.boolean().parse(active) }).where(eq(suppliers.id, id.parse(supplierId))).returning({ name: suppliers.name });
  if (row) await audit(admin.id, active ? "Uses supplier again" : "Stopped using supplier", row.name);
  refresh();
}

export async function addPurchase(_: FormState, form: FormData): Promise<FormState> {
  const admin = await requireAdmin();
  return attempt(async () => {
    const { paid, ...input } = read(z.object({
      supplierId: id, boughtOn: pastDay, what: z.string().trim().min(2, "Type what you bought.").max(200),
      pieces: optionalInt, amount: shillings("Type what it cost."), paid: optionalInt,
    }), form);
    if (paid !== null && paid > input.amount) throw new UserError("You cannot have paid more than it cost.");
    const [supplier] = await db.select({ name: suppliers.name }).from(suppliers).where(eq(suppliers.id, input.supplierId));
    if (!supplier) throw new UserError("That supplier does not exist.");
    // An empty box means that all of it was paid.
    await db.insert(purchases).values({ ...input, pieces: input.pieces || null, paid: paid ?? input.amount });
    await audit(admin.id, "Added purchase", `${supplier.name}: ${input.what}, ${money(input.amount)}`);
    refresh();
    return { ok: true, message: "Saved." };
  });
}

export async function payPurchase(_: FormState, form: FormData): Promise<FormState> {
  const admin = await requireAdmin();
  return attempt(async () => {
    const input = read(z.object({ purchaseId: id, pay: shillings("Type what you paid.") }), form);
    // The check is part of the update, so sending it twice cannot pay more than is owed.
    const [row] = await db.update(purchases).set({ paid: sql`${purchases.paid} + ${input.pay}` })
      .where(and(eq(purchases.id, input.purchaseId), sql`${purchases.paid} + ${input.pay} <= ${purchases.amount}`)).returning({ what: purchases.what });
    if (!row) throw new UserError("That is more than you still owe. Reload the page to see the latest amount.");
    await audit(admin.id, "Paid supplier", `${row.what}: ${money(input.pay)}`);
    refresh();
    return { ok: true, message: "Saved." };
  });
}

export async function deletePurchase(purchaseId: number) {
  const admin = await requireAdmin();
  const [row] = await db.delete(purchases).where(eq(purchases.id, id.parse(purchaseId))).returning();
  if (row) await audit(admin.id, "Deleted purchase", `${row.what}, ${money(row.amount)}, ${row.boughtOn}`);
  refresh();
}

/* ---------- Expenses ---------- */

export async function addExpense(_: FormState, form: FormData): Promise<FormState> {
  const admin = await requireAdmin();
  return attempt(async () => {
    const input = read(z.object({
      category: z.enum(keys<ExpenseCategory>(expenseCategories), { error: "Choose what it was for." }), amount: shillings("Type the amount."), spentOn: pastDay, note: z.string().trim().max(200),
    }), form);
    await db.insert(expenses).values(input);
    await audit(admin.id, "Added expense", `${expenseCategories[input.category]}: ${money(input.amount)}`);
    refresh();
    return { ok: true, message: `${expenseCategories[input.category]}, ${money(input.amount)}, is saved.` };
  });
}

export async function deleteExpense(expenseId: number) {
  const admin = await requireAdmin();
  const [row] = await db.delete(expenses).where(eq(expenses.id, id.parse(expenseId))).returning();
  if (row) await audit(admin.id, "Deleted expense", `${expenseCategories[row.category as ExpenseCategory] ?? row.category}: ${money(row.amount)}, ${row.spentOn}`);
  refresh();
}

/* ---------- Staff ---------- */

export async function inviteStaff(_: FormState, form: FormData): Promise<FormState> {
  const admin = await requireAdmin();
  return attempt(async () => {
    const { name } = read(z.object({ name: z.string().trim().min(2, "Type their name.").max(100) }), form);
    await createInvite(name);
    await audit(admin.id, "Invited staff", name);
    refresh();
    return { ok: true, message: `The link for ${name} is ready below. Send it to them.` };
  });
}

export async function cancelInvite(inviteId: number) {
  const admin = await requireAdmin();
  const [row] = await db.delete(staffInvites).where(eq(staffInvites.id, id.parse(inviteId))).returning({ name: staffInvites.name });
  if (row) await audit(admin.id, "Cancelled invitation", row.name);
  refresh();
}

export async function endStaffAccess(userId: string) {
  const admin = await requireAdmin();
  const gone = await removeStaff(z.string().min(1).max(100).parse(userId));
  if (gone) await audit(admin.id, "Removed from staff", gone.name);
  refresh();
}
