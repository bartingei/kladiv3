import { desc, eq } from "drizzle-orm";
import type { Metadata } from "next";
import Link from "next/link";
import { db } from "@/db";
import { auditLog, user } from "@/db/schema";
import { formatDate } from "@/lib/format";
import { requireAdmin } from "@/lib/session";

export const metadata: Metadata = { title: "Activity" };

export default async function ActivityPage({ searchParams }: { searchParams: Promise<{ who?: string }> }) {
  await requireAdmin();
  const { who } = await searchParams;
  const list = await db.select({ id: auditLog.id, action: auditLog.action, target: auditLog.target, at: auditLog.createdAt, name: user.name }).from(auditLog).leftJoin(user, eq(user.id, auditLog.userId)).where(who ? eq(auditLog.userId, who) : undefined).orderBy(desc(auditLog.id)).limit(200);
  return (
    <>
      <h1>Activity</h1><p className="mt-2 text-muted">What you and your staff changed, newest first.{who ? <> Only one person is shown. <Link className="link" href="/admin/activity">Show everyone</Link></> : null}</p>
      <div className="panel mt-5 overflow-x-auto !p-0"><table className="table"><thead><tr><th>When</th><th>Who</th><th>What</th><th>Details</th></tr></thead><tbody>{list.map((l) => <tr key={l.id}><td className="whitespace-nowrap">{formatDate(l.at, true)}</td><td>{l.name ?? "Removed account"}</td><td>{l.action}</td><td className="break-all text-sm">{l.target}</td></tr>)}</tbody></table>{list.length ? null : <p className="p-4">Nothing yet.</p>}</div>
    </>
  );
}
