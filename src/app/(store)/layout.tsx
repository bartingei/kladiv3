import { and, desc, eq, gt, isNull, lte, or } from "drizzle-orm";
import Link from "next/link";
import { after } from "next/server";
import { Footer, Header } from "@/components/chrome";
import { ChatButton } from "@/components/chat-button";
import { Popup } from "@/components/popup";
import { shop } from "@/config/shop";
import { db } from "@/db";
import { banners } from "@/db/schema";
import { getCart } from "@/lib/cart";
import { getCategories } from "@/lib/catalogue";
import { getMenu } from "@/lib/menu";
import { releaseExpiredSometimes } from "@/lib/orders";
import { getUser } from "@/lib/session";
import { whatsappLink } from "@/lib/whatsapp";

export default async function StoreLayout({ children }: { children: React.ReactNode }) {
  after(releaseExpiredSometimes);
  const now = new Date();
  const [categories, menu, cart, user, live] = await Promise.all([
    getCategories(), getMenu(), getCart(), getUser(),
    db.select().from(banners).where(and(
      eq(banners.active, true), or(isNull(banners.startsAt), lte(banners.startsAt, now)), or(isNull(banners.endsAt), gt(banners.endsAt, now)),
    )).orderBy(desc(banners.id)),
  ]);
  const bar = live.find((b) => b.kind === "bar");
  const popup = live.find((b) => b.kind === "popup");
  const chat = whatsappLink(`Hello ${shop.name}, I have a question.`);
  return (
    <>
      {shop.isTest ? <p className="bg-dark px-4 py-2 text-center text-sm font-bold text-white">This is a test shop. Nothing here is for sale and no money is taken.</p> : null}
      {bar ? (
        <p className="bg-gold px-4 py-2 text-center text-sm font-bold text-ink">
          {bar.title}{bar.linkHref ? <> <Link className="link whitespace-nowrap" href={bar.linkHref}>{bar.linkLabel || "See more"}</Link></> : null}
        </p>
      ) : null}
      <Header menu={menu} cartCount={cart.count} signedIn={!!user} isAdmin={user?.role === "admin"} />
      <main id="main">{children}</main>
      <Footer signedIn={!!user} categories={categories} />
      {popup ? <Popup banner={popup} /> : null}
      {chat ? <ChatButton href={chat} label={`Chat with ${shop.name} on WhatsApp`} /> : null}
    </>
  );
}
