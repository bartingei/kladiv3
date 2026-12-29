import { randomBytes } from "node:crypto";
import { and, asc, desc, eq, gt, inArray, lt } from "drizzle-orm";
import { shop } from "@/config/shop";
import { db } from "@/db";
import { auditLog, staffInvites, user } from "@/db/schema";
import { UserError } from "./errors";

/** How many days an invitation works. */
export const INVITE_DAYS = 7;
export const inviteUrl = (token: string) => `${shop.url}/staff/join/${token}`;
const usable = (token: string) => and(eq(staffInvites.token, token), gt(staffInvites.expiresAt, new Date()));

/** The owner sends the link in person or on WhatsApp, so this does not depend on email. */
export async function createInvite(name: string) {
  await db.delete(staffInvites).where(lt(staffInvites.expiresAt, new Date()));
  const [invite] = await db.insert(staffInvites).values({
    name, token: randomBytes(24).toString("base64url"), expiresAt: new Date(Date.now() + INVITE_DAYS * 86_400_000),
  }).returning();
  return invite;
}

export const findInvite = async (token: string) => (await db.select().from(staffInvites).where(usable(token)))[0] ?? null;

/** Uses up an invitation. Deleting it first means that two people with the same link cannot both get in. */
export async function acceptInvite(token: string, userId: string) {
  await db.transaction(async (tx) => {
    const [invite] = await tx.delete(staffInvites).where(usable(token)).returning();
    if (!invite) throw new UserError("This invitation was already used or is too old. Ask the owner for a new one.");
    const [joined] = await tx.update(user).set({ role: "staff", updatedAt: new Date() }).where(and(eq(user.id, userId), eq(user.role, "customer"))).returning();
    if (!joined) throw new UserError("Your account can already open the admin area.");
    await tx.insert(auditLog).values({ userId, action: "Joined the staff", target: `Invitation for ${invite.name}` });
  });
}

/** Takes access away at once: the role is read again on every page. Returns null for someone who is not staff, admins included. */
export async function removeStaff(userId: string) {
  const [gone] = await db.update(user).set({ role: "customer", updatedAt: new Date() }).where(and(eq(user.id, userId), eq(user.role, "staff"))).returning({ name: user.name });
  return gone ?? null;
}

export const listTeam = () => Promise.all([
  db.select({ id: user.id, name: user.name, email: user.email, role: user.role }).from(user).where(inArray(user.role, ["admin", "staff"])).orderBy(asc(user.role), asc(user.name)),
  db.select().from(staffInvites).where(gt(staffInvites.expiresAt, new Date())).orderBy(desc(staffInvites.id)),
]);
