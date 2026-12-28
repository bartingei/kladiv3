import { lt, sql } from "drizzle-orm";
import { headers } from "next/headers";
import { db } from "@/db";
import { rateLimit } from "@/db/schema";
import { UserError } from "./errors";

/** Allows `max` calls per key in each window. Returns false once the limit is passed. */
export async function allow(key: string, max: number, windowSeconds: number) {
  const now = Date.now();
  const cutoff = now - windowSeconds * 1000;
  const [row] = await db
    .insert(rateLimit)
    .values({ key: `shop:${key}`, count: 1, lastRequest: now })
    .onConflictDoUpdate({
      target: rateLimit.key,
      set: {
        count: sql`case when ${rateLimit.lastRequest} < ${cutoff} then 1 else ${rateLimit.count} + 1 end`,
        // For our keys this column holds the start of the window.
        lastRequest: sql`case when ${rateLimit.lastRequest} < ${cutoff} then ${now} else ${rateLimit.lastRequest} end`,
      },
    })
    .returning({ count: rateLimit.count });
  if (Math.random() < 0.01) await db.delete(rateLimit).where(lt(rateLimit.lastRequest, now - 86_400_000));
  return row.count <= max;
}

export async function clientIp() {
  const h = await headers();
  return h.get("x-real-ip") ?? h.get("x-forwarded-for")?.split(",")[0].trim() ?? "unknown";
}

export async function limitByIp(name: string, max: number, windowSeconds: number) {
  if (!(await allow(`${name}:${await clientIp()}`, max, windowSeconds)))
    throw new UserError("Too many tries. Please wait a few minutes and try again.");
}
