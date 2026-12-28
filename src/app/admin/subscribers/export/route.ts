import { and, isNotNull, isNull } from "drizzle-orm";
import { shop } from "@/config/shop";
import { db } from "@/db";
import { subscribers } from "@/db/schema";
import { audit, requireAdmin } from "@/lib/session";

/** Quotes a cell, and stops spreadsheets from running text that starts like a formula. */
const cell = (text: string) => `"${(/^[=+\-@\t\r]/.test(text) ? `'${text}` : text).replace(/"/g, '""')}"`;

export async function GET() {
  const admin = await requireAdmin();
  const list = await db.select().from(subscribers).where(and(isNotNull(subscribers.confirmedAt), isNull(subscribers.unsubscribedAt)));
  await audit(admin.id, "Downloaded newsletter list", `${list.length} people`);
  const csv = ["email,unsubscribe_link", ...list.map((s) => `${cell(s.email)},${cell(`${shop.url}/newsletter/${s.token}`)}`)].join("\r\n");
  return new Response(csv, { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": 'attachment; filename="newsletter.csv"', "Cache-Control": "no-store" } });
}
