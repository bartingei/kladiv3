import Link from "next/link";
import type { ReactNode } from "react";
import { subscribe } from "@/actions/customer";
import { departments, shop, sampleLink, samples } from "@/config/shop";
import type { getCategories } from "@/lib/catalogue";
import type { MenuGroup } from "@/lib/menu";
import { whatsappLink } from "@/lib/whatsapp";
import { ActionForm } from "./form";
import { HeaderSheet } from "./header-parts";
import { DropDown, MegaMenu } from "./hover-menu";
import {
  AdminIcon, BagIcon, CartIcon, DownIcon, DressIcon, FacebookIcon, HeartIcon, HelpIcon, HomeIcon, InstagramIcon, JacketIcon, KidsIcon, LinkedInIcon, MailIcon, MastercardIcon, MenIcon, MenuIcon, OrdersIcon, SearchIcon,
  SetsIcon, ShirtIcon, ShoesIcon, StoreIcon, TagIcon, TikTokIcon, TrousersIcon, TruckIcon, UserIcon, VisaIcon, WhatsAppIcon, WomenIcon, XIcon, YouTubeIcon,
} from "./icons";
import { Logo } from "./logo";
import { SearchForm } from "./search-form";

type Categories = Awaited<ReturnType<typeof getCategories>>;
const groupIcons: Record<string, ReactNode> = {
  women: <WomenIcon />, men: <MenIcon />, kids: <KidsIcon />, jackets: <JacketIcon />, tops: <ShirtIcon />, trousers: <TrousersIcon />, "dresses-and-skirts": <DressIcon />, shoes: <ShoesIcon />,
  "bags-and-accessories": <BagIcon />, sets: <SetsIcon />, sale: <TagIcon />, other: <TagIcon />,
};
const iconLink = "relative grid size-11 place-items-center text-xl hover:text-gold-dark";

export function Header({ menu, cartCount, signedIn, isAdmin }: { menu: MenuGroup[]; cartCount: number; signedIn: boolean; isAdmin: boolean }) {
  const chat = whatsappLink(`Hello ${shop.name}, I have a question.`);
  const account = [
    ...(signedIn ? [{ label: "Your account and orders", href: "/account", icon: <UserIcon /> }] : [{ label: "Login", href: "/login", icon: <UserIcon /> }, { label: "Make an account", href: "/signup", icon: <OrdersIcon /> }]),
    { label: "Wish list", href: "/wishlist", icon: <HeartIcon filled /> },
    ...(isAdmin ? [{ label: "Admin", href: "/admin", icon: <AdminIcon /> }] : []),
  ];
  const help = [
    { label: "Track an order", href: "/track", icon: <TruckIcon /> }, { label: "Delivery and returns", href: "/help", icon: <HelpIcon /> }, { label: "Contact us", href: "/contact", icon: <MailIcon /> },
    ...(chat ? [{ label: "Chat on WhatsApp", href: chat, icon: <WhatsAppIcon />, external: true }] : []),
  ];
  const groups: MenuGroup[] = [...menu, { id: "sale", label: "Sale", href: "/shop?sale=1", sections: [] }];
  const cartLabel = `Cart, ${cartCount} ${cartCount === 1 ? "item" : "items"}`;
  const row = "flex min-h-11 items-center gap-3 font-bold text-gold";
  return (
    <header className="contents">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-2 focus:top-2 focus:z-50 focus:bg-white focus:p-3 focus:text-ink">Skip to content</a>
      <div className="glass-light sticky top-0 z-30">
        <div className="mx-auto flex h-16 max-w-[80rem] items-center gap-3 pl-5 pr-2 lg:gap-8 lg:px-5">
          <Link href="/" className="mr-auto shrink-0 text-ink lg:mr-0"><Logo className="h-9 lg:h-11" /></Link>
          <div className="hidden min-w-0 flex-1 lg:block"><SearchForm label="Search" /></div>
          <div className="flex items-center lg:gap-3">
            <div className="hidden items-center gap-3 lg:flex">
              <DropDown label="Account" icon={<UserIcon />} links={account} />
              <DropDown label="Help" icon={<HelpIcon />} links={help} />
            </div>
            <div className="lg:hidden"><HeaderSheet label="Search" icon={<SearchIcon />} className={iconLink}><div className="on-dark px-5 pb-5"><SearchForm autoFocus /></div></HeaderSheet></div>
            <Link href={account[0].href} className={`${iconLink} lg:hidden`} aria-label={account[0].label}><UserIcon /></Link>
            <Link href="/cart" className="flex min-h-11 items-center gap-2 px-2 font-bold hover:text-gold-dark" aria-label={cartLabel}>
              <span className="relative text-2xl">
                <CartIcon />
                {cartCount ? <span className="absolute -right-2.5 -top-2.5 grid h-5 min-w-5 place-items-center rounded-full bg-red px-1 text-xs font-bold leading-none text-white">{cartCount > 99 ? "99+" : cartCount}</span> : null}
              </span>
              <span className="ml-1 hidden lg:inline">Cart</span>
            </Link>
            <div className="lg:hidden">
              <HeaderSheet label="Menu" icon={<MenuIcon />} className={iconLink}>
                <nav aria-label="Menu" className="px-5 pb-6">
                  <Link href="/" className={row}><HomeIcon />Home</Link>
                  <Link href="/shop" className={row}><StoreIcon />Everything in the shop</Link>
                  {menu.map((g) => (
                    <details key={g.id} name="menu" className="group border-t border-white/15">
                      <summary className="flex min-h-12 list-none items-center gap-3 font-bold [&::-webkit-details-marker]:hidden">{groupIcons[g.id] ?? groupIcons.other}{g.label}<DownIcon size={12} className="ml-auto transition-transform group-open:rotate-180" /></summary>
                      <ul className="grid grid-cols-2 gap-x-4 pb-2 pl-7">
                        {[{ label: `All ${g.label.toLowerCase()}`, href: g.href }, ...g.sections[0].links].map((l) => <li key={l.href}><Link href={l.href} className="flex min-h-11 items-center">{l.label}</Link></li>)}
                      </ul>
                    </details>
                  ))}
                  <div className="grid grid-cols-2 gap-x-4 border-t border-white/15 pt-2">
                    <Link href="/shop?sale=1" className={row}><TagIcon />Sale</Link>
                    {[...account, ...help].map((l) => ("external" in l && l.external ? <a key={l.href} href={l.href} target="_blank" rel="noopener" className={row}>{l.icon}{l.label}</a> : <Link key={l.href} href={l.href} className={row}>{l.icon}{l.label}</Link>))}
                  </div>
                </nav>
              </HeaderSheet>
            </div>
          </div>
        </div>
      </div>
      <MegaMenu groups={groups} icons={groupIcons} />
    </header>
  );
}

export const TestStrip = () => (shop.isTest ? <p className="bg-dark px-4 py-2 text-center text-sm font-bold text-white">This is a test shop. Nothing here is for sale and no money is taken.</p> : null);

function FooterList({ title, links }: { title: string; links: (readonly [string, string])[] }) {
  return (
    <section>
      <h2 className="mb-2 text-sm uppercase">{title}</h2>
      <ul>{links.map(([label, href]) => <li key={href}>{href.startsWith("http") ? <a href={href} target="_blank" rel="noopener" className={footerLink}>{label}</a> : <Link href={href} className={footerLink}>{label}</Link>}</li>)}</ul>
    </section>
  );
}
const footerLink = "inline-flex min-h-11 items-center text-sm text-[#e5e7eb] hover:text-gold hover:underline lg:min-h-7";

export function Footer({ signedIn, categories }: { signedIn: boolean; categories: Categories }) {
  const chat = whatsappLink(`Hello ${shop.name}, I have a question.`);
  const social = ([
    ["Facebook", shop.social.facebook, <FacebookIcon key="i" />], ["Instagram", shop.social.instagram, <InstagramIcon key="i" />], ["X", shop.social.x, <XIcon key="i" />],
    ["YouTube", shop.social.youtube, <YouTubeIcon key="i" />], ["LinkedIn", shop.social.linkedin, <LinkedInIcon key="i" />], ["TikTok", shop.social.tiktok, <TikTokIcon key="i" />],
  ] as [string, string, ReactNode][]).map(([name, href, icon]) => [name, href || (samples ? sampleLink(name) : ""), icon] as const).filter(([, href]) => href);
  const contact = ([
    ["Address", shop.address, null, samples?.address], ["Phone number", shop.phone, `tel:${shop.phone.replace(/[^+\d]/g, "")}`, samples?.phone],
    ["WhatsApp", shop.whatsapp && `+${shop.whatsapp}`, chat, samples?.whatsapp], ["Email", shop.supportEmail, `mailto:${shop.supportEmail}`, samples?.email],
  ] as [string, string, string | null, string | undefined][]).filter(([, value, , sample]) => value || sample);
  return (
    <footer className="on-dark text-white">
      <div className="bg-dark py-8">
        <div className="wrap grid items-center gap-6 lg:grid-cols-[1fr_2fr]">
          <div><Logo className="h-14" hanger="text-gold" /><p className="mt-2 text-[#e5e7eb]" lang="sw">{shop.tagline}</p></div>
          <div>
            <h2 className="text-lg">New to {shop.name}?</h2>
            <p className="mb-3 text-sm text-[#e5e7eb]">Subscribe to our newsletter and hear first when new pieces arrive.</p>
            <ActionForm action={subscribe} submit="Subscribe" className="flex max-w-lg flex-wrap gap-2 [&>div]:w-full" buttonClass="btn border border-white bg-transparent hover:bg-white hover:text-ink" resetOnSuccess>
              <span className="relative min-w-0 flex-1"><MailIcon size={18} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted" /><input name="email" type="email" required autoComplete="email" aria-label="Your email" placeholder="Enter your email" className="field pl-11!" /></span>
            </ActionForm>
            <p className="mt-3 text-xs text-[#e5e7eb]">You can unsubscribe at any time, as described in our <Link className="link" href="/privacy">privacy notice</Link>.</p>
          </div>
        </div>
      </div>
      <div className="bg-[#4a4a4f] py-8">
        <div className="wrap grid grid-cols-2 gap-x-6 gap-y-8 lg:grid-cols-4">
          <FooterList title="Need help?" links={[...(chat ? [["Chat with us", chat] as const] : []), ["Help with orders", "/help"], ["Contact us", "/contact"], ["Track your order", "/track"]]} />
          <FooterList title="Useful links" links={[["Delivery", "/help#delivery"], ["How to pay", "/help#payment"], ["What the conditions mean", "/help#conditions"], ["Returns", "/help#returns"], signedIn ? ["Your account", "/account"] : ["Login", "/login"], ["Wish list", "/wishlist"]]} />
          <FooterList title={`About ${shop.name}`} links={[["Our mission", "/#about"], ["Gallery", "/#gallery"], ["Terms", "/terms"], ["Privacy notice", "/privacy"]]} />
          <FooterList title="Shop for" links={[["Women", "/shop?department=women"], ["Men", "/shop?department=men"], ["Kids", "/shop?department=kids"], ["Sale", "/shop?sale=1"]].map(([l, h]) => [departments[l.toLowerCase() as "women"] ?? l, h] as const)} />
          <section className="col-span-2">
            <h2 className="mb-2 text-sm uppercase">Contact us</h2>
            <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1.5 text-sm">
              <div className="contents"><dt className="text-[#c9cbd0]">Business name</dt><dd>{shop.name}</dd></div>
              {contact.map(([label, value, href, sample]) => <div key={label} className="contents"><dt className="text-[#c9cbd0]">{label}</dt><dd>{!value ? <>{sample} <span className="text-[#c9cbd0]">(sample)</span></> : href ? <a href={href} className="hover:text-gold hover:underline">{value}</a> : value}</dd></div>)}
            </dl>
          </section>
          {social.length ? (
            <section className="col-span-2 lg:col-span-1">
              <h2 className="mb-1 text-sm uppercase">Join us on</h2>
              <ul className="-ml-3 flex flex-wrap">{social.map(([name, href, icon]) => <li key={name}><a href={href} {...(href.startsWith("http") ? { target: "_blank", rel: "noopener" } : {})} aria-label={`${shop.name} on ${name}`} title={`${shop.name} on ${name}`} className="grid size-11 place-items-center text-xl hover:text-gold">{icon}</a></li>)}</ul>
            </section>
          ) : null}
          <section className="col-span-2 lg:col-span-1">
            <h2 className="mb-2 text-sm uppercase">Payment methods</h2>
            <ul className="flex items-center gap-4 text-4xl">
              <li className="rounded-sm border-2 border-white px-2 py-1 text-base font-bold leading-none">M-PESA</li>
              <li><VisaIcon role="img" aria-label="Visa" /></li><li><MastercardIcon role="img" aria-label="Mastercard" /></li>
            </ul>
          </section>
          <nav aria-label="Categories" className="col-span-full">
            <ul className="grid grid-cols-2 gap-x-6 sm:grid-cols-4 lg:grid-cols-7">{categories.filter((c) => c.count).map((c) => <li key={c.id}><Link href={`/shop/${c.slug}`} className={footerLink}>{c.name}</Link></li>)}</ul>
          </nav>
          <p className="col-span-full border-t border-white/30 pt-6 text-sm">&copy; {new Date().getFullYear()} {shop.name}. All rights reserved.</p>
        </div>
      </div>
    </footer>
  );
}
