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

/**
 * Guards every admin page and every admin action. Anyone who is not an admin gets a plain
 * "not found", so the admin area does not reveal itself.
 */
export async function requireAdmin() {
  const user = await getUser();
  if (!user) redirect("/login?next=/admin");
  if (user.role !== "admin") notFound();
  return user;
}

export const audit = (userId: string, action: string, target = "") => db.insert(auditLog).values({ userId, action, target });
