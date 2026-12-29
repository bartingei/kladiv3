import Link from "next/link";
import { after } from "next/server";
import { Footer, Header, TestStrip } from "@/components/chrome";
import { ChatButton } from "@/components/chat-button";
import { Popup } from "@/components/popup";
import { shop } from "@/config/shop";
import { getCart } from "@/lib/cart";
import { getBanners, getCategories } from "@/lib/cached";
import { getMenu } from "@/lib/menu";
import { releaseExpiredSometimes } from "@/lib/orders";
import { getUser, worksHere } from "@/lib/session";
import { whatsappLink } from "@/lib/whatsapp";

export default async function StoreLayout({ children }: { children: React.ReactNode }) {
  after(releaseExpiredSometimes);
  const [categories, menu, cart, user, live] = await Promise.all([
    getCategories(), getMenu(), getCart(), getUser(), getBanners(),
  ]);
  const bar = live.find((b) => b.kind === "bar");
  const popup = live.find((b) => b.kind === "popup");
  const chat = whatsappLink(`Hello ${shop.name}, I have a question.`);
  return (
    <>
      <TestStrip />
      {bar ? (
        <p className="bg-gold px-4 py-2 text-center text-sm font-bold text-ink">
          {bar.title}{bar.linkHref ? <> <Link className="link whitespace-nowrap" href={bar.linkHref}>{bar.linkLabel || "See more"}</Link></> : null}
        </p>
      ) : null}
      <Header menu={menu} cartCount={cart.count} signedIn={!!user} isAdmin={worksHere(user)} />
      <main id="main">{children}</main>
      <Footer signedIn={!!user} categories={categories} />
      {popup ? <Popup banner={popup} /> : null}
      {chat ? <ChatButton href={chat} label={`Chat with ${shop.name} on WhatsApp`} /> : null}
    </>
  );
}
