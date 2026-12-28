import Form from "next/form";
import Link from "next/link";
import type { ReactNode } from "react";
import { subscribe } from "@/actions/customer";
import { shop } from "@/config/shop";
import type { getCategories } from "@/lib/catalogue";
import { whatsappLink } from "@/lib/whatsapp";
import { ActionForm } from "./form";
import { HeaderSheet } from "./header-parts";
import { MenuIcon, SearchIcon, SendIcon } from "./icons";

type Categories = Awaited<ReturnType<typeof getCategories>>;
const navLink = "flex h-14 items-center font-bold hover:text-white hover:underline";

export function Header({ categories, cartCount, signedIn, isAdmin }: { categories: Categories; cartCount: number; signedIn: boolean; isAdmin: boolean }) {
  const links: [string, string][] = [["Home", "/"], ["Shop", "/shop"], ["Contact", "/contact"], ["Wish list", "/wishlist"], signedIn ? ["Account", "/account"] : ["Login", "/login"], ...(isAdmin ? [["Admin", "/admin"] as [string, string]] : [])];
  return (
    <header className="glass-dark sticky top-0 z-30 h-14 text-gold">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:z-50 focus:bg-white focus:p-3 focus:text-ink">Skip to content</a>
      <div className="flex items-center justify-between gap-4 px-5">
        <Link href="/" className="text-[2rem] font-bold uppercase leading-none">{shop.name}</Link>
        <nav aria-label="Main" className="flex items-center gap-5">
          <ul className="hidden gap-5 md:flex">{links.map(([label, href]) => <li key={href}><Link href={href} className={navLink}>{label}</Link></li>)}</ul>
          <Link href="/cart" className={`${navLink} whitespace-nowrap`} aria-label={`Cart, ${cartCount} ${cartCount === 1 ? "item" : "items"}`}>Cart ({cartCount})</Link>
          <div className="-mr-2 flex">
            <HeaderSheet label="Search" icon={<SearchIcon />} className="grid size-11 place-items-center hover:text-white">
              <Form action="/shop" role="search" className="flex gap-2 px-5 pb-5">
                <input name="q" type="search" required maxLength={80} autoFocus aria-label="Search the shop" placeholder="Search jackets, boots, bags" className="field min-w-0 flex-1" />
                <button className="btn btn-buy">Search</button>
              </Form>
            </HeaderSheet>
            <div className="md:hidden">
              <HeaderSheet label="Menu" icon={<MenuIcon />} className="grid size-11 place-items-center hover:text-white">
                <nav aria-label="Menu" className="grid grid-cols-2 gap-x-6 px-5 pb-6">
                  <ul>{links.map(([label, href]) => <li key={href}><Link href={href} className="flex min-h-11 items-center font-bold text-gold">{label}</Link></li>)}</ul>
                  <ul>{[...categories.filter((c) => c.count).map((c) => [c.name, `/shop/${c.slug}`]), ["Sale", "/shop?sale=1"]].map(([label, href]) => <li key={href}><Link href={href} className="flex min-h-11 items-center">{label}</Link></li>)}</ul>
                </nav>
              </HeaderSheet>
            </div>
          </div>
        </nav>
      </div>
    </header>
  );
}

function FooterColumn({ title, children }: { title: string; children: ReactNode }) {
  return <div><h2 className="mb-3 text-lg text-gold">{title}</h2>{children}</div>;
}
const footerLinks = (links: [string, string][]) => (
  <ul>{links.map(([label, href]) => <li key={href}><Link href={href} className="inline-flex min-h-11 items-center text-[#d1d5db] hover:text-white md:min-h-8">{label}</Link></li>)}</ul>
);

export function Footer({ signedIn }: { signedIn: boolean }) {
  const chat = whatsappLink(`Hello ${shop.name}, I have a question.`);
  return (
    <footer className="bg-dark py-12 text-center text-white">
      <div className="wrap grid gap-8 md:grid-cols-4">
        <FooterColumn title={shop.name}><p className="text-[#d1d5db]" lang="sw">{shop.tagline}</p></FooterColumn>
        <FooterColumn title="Quick Links">{footerLinks([["Home", "/"], ["Shop", "/shop"], ["Sale", "/shop?sale=1"], ["Wish list", "/wishlist"], signedIn ? ["Your account", "/account"] : ["Login", "/login"]])}</FooterColumn>
        <FooterColumn title="Customer Service">{footerLinks([["Contact Us", "/contact"], ["Track an order", "/track"], ["Delivery, payment and returns", "/help"], ["Terms", "/terms"], ["Privacy", "/privacy"]])}</FooterColumn>
        <FooterColumn title="Connect With Us">
          {chat ? <a className="inline-flex min-h-11 items-center text-[#d1d5db] hover:text-white md:min-h-8" href={chat} target="_blank" rel="noopener">Chat on WhatsApp</a> : null}
          <p className="mb-2 mt-2 text-[#d1d5db]">Subscribe to our newsletter</p>
          <ActionForm action={subscribe} submit={<><SendIcon /><span className="sr-only">Sign up</span></>} pendingLabel="…" className="mx-auto flex max-w-sm flex-wrap [&>div]:w-full" buttonClass="btn btn-send rounded-l-none" resetOnSuccess>
            <input name="email" type="email" required autoComplete="email" aria-label="Your email" placeholder="Your email" className="field min-w-0 flex-1 rounded-r-none border-transparent" />
          </ActionForm>
        </FooterColumn>
      </div>
      <p className="wrap mt-8"><span className="block border-t border-[#374151] pt-8">&copy; {new Date().getFullYear()} {shop.name}. All rights reserved.</span></p>
    </footer>
  );
}
