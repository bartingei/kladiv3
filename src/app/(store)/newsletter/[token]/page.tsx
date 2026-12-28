import { eq } from "drizzle-orm";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { confirmSubscription } from "@/actions/customer";
import { shop } from "@/config/shop";
import { db } from "@/db";
import { subscribers } from "@/db/schema";

export const metadata: Metadata = { title: "Newsletter", robots: { index: false }, referrer: "no-referrer" };

/** A button does the change, not the link itself, because mail scanners open links on their own. */
export default async function NewsletterPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const [row] = await db.select().from(subscribers).where(eq(subscribers.token, token));
  if (!row) notFound();
  const on = !!row.confirmedAt && !row.unsubscribedAt;
  return (
    <div className="wrap max-w-xl py-24 text-center">
      <h1 className="text-gold">{on ? "You are on the list" : "Get our newsletter?"}</h1>
      <p className="my-5">{on ? `We will email ${row.email} when new pieces arrive at ${shop.name}.` : `We will only email ${row.email} if you say yes here.`}</p>
      <form action={confirmSubscription.bind(null, token, !on)}><button className={`btn ${on ? "btn-line" : "btn-buy"}`}>{on ? "Stop the emails" : "Yes, sign me up"}</button></form>
    </div>
  );
}
