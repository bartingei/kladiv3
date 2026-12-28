import { desc } from "drizzle-orm";
import type { Metadata } from "next";
import { db } from "@/db";
import { subscribers } from "@/db/schema";
import { formatDate } from "@/lib/format";
import { requireAdmin } from "@/lib/session";

export const metadata: Metadata = { title: "Newsletter" };

export default async function SubscribersPage() {
  await requireAdmin();
  const list = await db.select().from(subscribers).orderBy(desc(subscribers.id)).limit(500);
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-4"><h1 className="text-4xl">Newsletter</h1><a href="/admin/subscribers/export" className="btn btn-line">Download the list (CSV)</a></div>
      <p className="mt-2 max-w-2xl text-muted">The download has only people who confirmed and have not left, with each person&apos;s own link to stop the emails. Put that link in every newsletter you send.</p>
      <div className="panel mt-5 overflow-x-auto !p-0"><table className="table"><thead><tr><th>Email</th><th>Signed up</th><th>Status</th></tr></thead>
        <tbody>{list.map((s) => <tr key={s.id}><td>{s.email}</td><td>{formatDate(s.createdAt)}</td><td>{s.unsubscribedAt ? "Left" : s.confirmedAt ? "Confirmed" : "Has not confirmed"}</td></tr>)}</tbody></table>{list.length ? null : <p className="p-4">Nobody has signed up yet.</p>}</div>
    </>
  );
}
