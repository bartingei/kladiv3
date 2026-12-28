import { asc, desc } from "drizzle-orm";
import type { Metadata } from "next";
import { setHandled } from "@/actions/admin";
import { db } from "@/db";
import { messages } from "@/db/schema";
import { formatDate } from "@/lib/format";
import { requireAdmin } from "@/lib/session";

export const metadata: Metadata = { title: "Messages" };

export default async function MessagesPage() {
  await requireAdmin();
  const list = await db.select().from(messages).orderBy(asc(messages.handled), desc(messages.id)).limit(200);
  return (
    <>
      <h1 className="text-4xl">Messages</h1>
      <ul className="mt-5 grid gap-3">{list.map((m) => (
        <li key={m.id} className="panel"><p><strong>{m.subject}</strong> <span className="text-muted">{m.name}, {formatDate(m.createdAt, true)}{m.handled ? ". Done" : ""}</span></p><p className="my-2 whitespace-pre-line break-words">{m.body}</p>
          <div className="flex flex-wrap gap-3"><a className="btn btn-buy btn-small" href={`mailto:${m.email}?subject=${encodeURIComponent(`Re: ${m.subject}`)}`}>Reply by email</a><form action={setHandled.bind(null, m.id, !m.handled)}><button className="btn btn-line btn-small">{m.handled ? "Not done yet" : "Mark as done"}</button></form></div></li>
      ))}</ul>
      {list.length ? null : <p>No messages yet.</p>}
    </>
  );
}
