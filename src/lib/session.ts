import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { cache } from "react";
import { db } from "@/db";
import { auditLog } from "@/db/schema";
import { auth } from "./auth";

export const getUser = cache(async () => (await auth.api.getSession({ headers: await headers() }))?.user ?? null);

export async function requireUser(next = "/account") {
  const user = await getUser();
  if (!user) redirect(`/login?next=${encodeURIComponent(next)}`);
  return user;
}

export const isAdmin = (user: { role?: string | null } | null) => user?.role === "admin";
/** The owner's admins and the staff: everyone who may open the admin area. */
export const worksHere = (user: { role?: string | null } | null) => isAdmin(user) || user?.role === "staff";

/**
 * Guards the admin pages and actions that are only for the owner: money, prices, products, promotions, staff.
 * Use this one unless staff need the page for their daily work. Anyone else gets a plain "not found", so the
 * admin area does not reveal itself.
 */
export async function requireAdmin() {
  const user = await getUser();
  if (!user) redirect("/login?next=/admin");
  if (!isAdmin(user)) notFound();
  return user;
}

/** Guards what staff may do too: orders, in-person sales, stock and messages. Never show buying costs or profit behind this one alone. */
export async function requireStaff() {
  const user = await getUser();
  if (!user) redirect("/login?next=/admin");
  if (!worksHere(user)) notFound();
  return user;
}

export const audit = (userId: string, action: string, target = "") => db.insert(auditLog).values({ userId, action, target });
