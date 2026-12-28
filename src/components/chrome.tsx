import Link from "next/link";
import type { ReactNode } from "react";
import { subscribe } from "@/actions/customer";
import { shop } from "@/config/shop";
import type { getCategories } from "@/lib/catalogue";
import { whatsappLink } from "@/lib/whatsapp";
import { ActionForm } from "./form";
import { HeaderSheet } from "./header-parts";
import { AdminIcon, CartIcon, HeartIcon, HomeIcon, MailIcon, MenuIcon, SearchIcon, SendIcon, StoreIcon, TruckIcon, UserIcon, WhatsAppIcon } from "./icons";
import { SearchForm } from "./search-form";

type Categories = Awaited<ReturnType<typeof getCategories>>;
const navLink = "flex h-14 items-center font-bold hover:text-white hover:underline";
const iconLink = "relative grid size-11 place-items-center text-xl hover:text-white";

export function Header({ categories, cartCount, signedIn, isAdmin }: { categories: Categories; cartCount: number; signedIn: boolean; isAdmin: boolean }) {
  const links: [string, string, ReactNode][] = [["Home", "/", <HomeIcon key="i" />], ["Shop", "/shop", <StoreIcon key="i" />], ["Contact", "/contact", <MailIcon key="i" />], ...(isAdmin ? [["Admin", "/admin", <AdminIcon key="i" />] as [string, string, ReactNode]] : [])];
  const account: [string, string, ReactNode] = signedIn ? ["Your account", "/account", <UserIcon key="i" />] : ["Login", "/login", <UserIcon key="i" />];
  const menu: [string, string, ReactNode][] = [...links, account, ["Wish list", "/wishlist", <HeartIcon key="i" filled />], ["Track an order", "/track", <TruckIcon key="i" />]];
  return (
    <header className="glass-dark sticky top-0 z-30 h-14 text-gold">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:z-50 focus:bg-white focus:p-3 focus:text-ink">Skip to content</a>
      <div className="flex h-14 items-center justify-between gap-4 pl-5 pr-3">
        <Link href="/" className="text-[2rem] font-bold uppercase leading-none">{shop.name}</Link>
        <nav aria-label="Main" className="flex items-center">
          <ul className="mr-4 hidden gap-5 md:flex">{links.map(([label, href]) => <li key={href}><Link href={href} className={navLink}>{label}</Link></li>)}</ul>
          <HeaderSheet label="Search" icon={<SearchIcon />} className={iconLink}><div className="px-5 pb-5"><SearchForm autoFocus /></div></HeaderSheet>
          <Link href="/wishlist" className={`${iconLink} max-md:hidden`} aria-label="Wish list" title="Wish list"><HeartIcon filled /></Link>
          <Link href={account[1]} className={iconLink} aria-label={account[0]} title={account[0]}><UserIcon /></Link>
          <Link href="/cart" className={iconLink} aria-label={`Cart, ${cartCount} ${cartCount === 1 ? "item" : "items"}`} title="Cart">
            <CartIcon />
            {cartCount ? <span className="absolute right-0 top-0 grid h-5 min-w-5 place-items-center rounded-full bg-red px-1 text-xs font-bold leading-none text-white ring-2 ring-dark">{cartCount > 99 ? "99+" : cartCount}</span> : null}
          </Link>
          <div className="md:hidden">
            <HeaderSheet label="Menu" icon={<MenuIcon />} className={iconLink}>
              <nav aria-label="Menu" className="grid grid-cols-2 gap-x-6 px-5 pb-6">
                <ul>{menu.map(([label, href, icon]) => <li key={href}><Link href={href} className="flex min-h-11 items-center gap-3 font-bold text-gold"><span className="grid w-5 place-items-center">{icon}</span>{label}</Link></li>)}</ul>
                <ul>{[...categories.filter((c) => c.count).map((c) => [c.name, `/shop/${c.slug}`]), ["Sale", "/shop?sale=1"]].map(([label, href]) => <li key={href}><Link href={href} className="flex min-h-11 items-center">{label}</Link></li>)}</ul>
              </nav>
            </HeaderSheet>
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
    <footer className="on-dark bg-dark py-12 text-center text-white">
      <div className="wrap grid gap-8 md:grid-cols-4">
        <FooterColumn title={shop.name}><p className="text-[#d1d5db]" lang="sw">{shop.tagline}</p></FooterColumn>
        <FooterColumn title="Quick Links">{footerLinks([["Home", "/"], ["Shop", "/shop"], ["Sale", "/shop?sale=1"], ["Wish list", "/wishlist"], signedIn ? ["Your account", "/account"] : ["Login", "/login"]])}</FooterColumn>
        <FooterColumn title="Customer Service">{footerLinks([["Contact Us", "/contact"], ["Track an order", "/track"], ["Delivery, payment and returns", "/help"], ["Terms", "/terms"], ["Privacy", "/privacy"]])}</FooterColumn>
        <FooterColumn title="Connect With Us">
          {chat ? <a className="inline-flex min-h-11 items-center gap-2 text-[#d1d5db] hover:text-white md:min-h-8" href={chat} target="_blank" rel="noopener"><WhatsAppIcon size={20} /> Chat on WhatsApp</a> : null}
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
