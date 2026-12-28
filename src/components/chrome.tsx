import Form from "next/form";
import Link from "next/link";
import { subscribe } from "@/actions/customer";
import { departments, shop } from "@/config/shop";
import type { getCategories } from "@/lib/catalogue";
import { whatsappLink } from "@/lib/whatsapp";
import { ActionForm } from "./form";
import { HeaderName, HeaderSheet } from "./header-parts";
import { BagIcon, HeartIcon, MenuIcon, SearchIcon, UserIcon } from "./icons";

type Categories = Awaited<ReturnType<typeof getCategories>>;
const cell = "relative grid size-12 place-items-center hover:bg-tile";

function SearchForm() {
  return (
    <Form action="/shop" role="search" className="flex">
      <input name="q" type="search" required maxLength={80} autoFocus aria-label="Search the shop" placeholder="Jackets, boots, bags" className="h-14 min-w-0 flex-1 px-3 text-base -outline-offset-2 md:px-4" />
      <button className="btn btn-buy h-14">Search</button>
    </Form>
  );
}

export function Header({ categories, cartCount, signedIn, isAdmin }: { categories: Categories; cartCount: number; signedIn: boolean; isAdmin: boolean }) {
  const links: [string, string][] = [["New in", "/shop"], ...categories.filter((c) => c.count).map((c) => [c.name, `/shop/${c.slug}`] as [string, string]), ["Sale", "/shop?sale=1"]];
  const account = signedIn ? "Your account" : "Sign in";
  return (
    <header className="sticky top-0 z-30 border-b border-line bg-white">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:z-50 focus:bg-white focus:p-3">Skip to content</a>
      <div className="grid grid-cols-[1fr_auto_1fr] items-center xl:grid-cols-[auto_1fr_auto]">
        <div className="flex xl:hidden">
          <HeaderSheet label="Menu" icon={<MenuIcon />} className={`${cell} border-r border-line`}>
            <nav aria-label="Menu">
              <ul>{[...links, ["Wish list", "/wishlist"], ["Track an order", "/track"], ["Help", "/help"], ...(isAdmin ? [["Admin", "/admin"]] : [])].map(([label, href]) => (
                <li key={href} className="border-b border-line"><Link href={href} className="caps flex min-h-12 items-center px-3 text-green md:px-4">{label}</Link></li>
              ))}</ul>
            </nav>
          </HeaderSheet>
          <HeaderSheet label="Search" icon={<SearchIcon />} className={`${cell} border-r border-line`}><SearchForm /></HeaderSheet>
        </div>
        <HeaderName name={shop.name} />
        <nav aria-label="Shop" className="hidden min-w-0 overflow-x-auto [scrollbar-width:none] xl:block">
          <ul className="caps flex whitespace-nowrap">
            {links.map(([label, href]) => <li key={href}><Link href={href} className="flex h-12 items-center px-2.5 -outline-offset-2 hover:underline hover:underline-offset-4">{label}</Link></li>)}
          </ul>
        </nav>
        <nav aria-label="Your things" className="flex justify-end">
          {isAdmin ? <Link href="/admin" className="caps hidden h-12 place-items-center px-3 hover:underline xl:grid">Admin</Link> : null}
          <div className="hidden xl:block"><HeaderSheet label="Search" icon={<SearchIcon />} className={`${cell} border-l border-line`}><SearchForm /></HeaderSheet></div>
          <Link href="/wishlist" className={`${cell} hidden! border-l border-line xl:grid!`} aria-label="Wish list"><HeartIcon /></Link>
          <Link href={signedIn ? "/account" : "/login"} className={`${cell} border-l border-line`} aria-label={account}><UserIcon /></Link>
          <Link href="/cart" className={`${cell} border-l border-line`} aria-label={`Cart, ${cartCount} ${cartCount === 1 ? "item" : "items"}`}>
            <BagIcon />
            {cartCount ? <span className="absolute inset-x-0 top-[1.2rem] text-center text-xs font-semibold leading-4 tabular-nums">{cartCount}</span> : null}
          </Link>
        </nav>
      </div>
    </header>
  );
}

export function Footer() {
  const chat = whatsappLink(`Hello ${shop.name}, I have a question.`);
  const column = (title: string, links: [string, string][]) => (
    <nav aria-label={title}>
      <h2 className="mb-2">{title}</h2>
      <ul>{links.map(([label, href]) => <li key={href}><Link href={href} className="flex min-h-11 items-center text-green hover:underline md:min-h-8">{label}</Link></li>)}</ul>
    </nav>
  );
  return (
    <footer className="mt-20 border-t border-line pb-24 pt-6 md:pb-6">
      <div className="wrap grid gap-10 sm:grid-cols-2 lg:grid-cols-[1.6fr_1fr_1fr]">
        <div className="sm:col-span-2 lg:col-span-1">
          <h2>Get an email when new pieces arrive</h2>
          <div className="mt-4 max-w-md">
            <ActionForm action={subscribe} submit="Sign up" className="flex flex-wrap [&>div]:w-full" buttonClass="btn btn-buy" resetOnSuccess>
              <input name="email" type="email" required autoComplete="email" aria-label="Your email" placeholder="name@example.com" className="field min-w-0 flex-1" />
            </ActionForm>
          </div>
          <p className="mt-3 text-sm text-muted">You can stop the emails at any time. See our <Link className="link" href="/privacy">privacy notice</Link>.</p>
        </div>
        {column("Shop", [["Everything", "/shop"], ...Object.entries(departments).filter(([k]) => k !== "unisex").map(([k, v]) => [v, `/shop?department=${k}`] as [string, string]), ["Sale", "/shop?sale=1"]])}
        {column("Help", [["Track an order", "/track"], ["Delivery, payment and returns", "/help"], ["Contact us", "/contact"], ["Terms", "/terms"], ["Privacy", "/privacy"]])}
      </div>
      <div className="wrap mt-10 flex flex-wrap justify-between gap-3 text-sm text-muted">
        <p>© {new Date().getFullYear()} {shop.name}. {shop.tagline}.</p>
        {chat ? <a className="link" href={chat} target="_blank" rel="noopener">Chat on WhatsApp</a> : null}
      </div>
    </footer>
  );
}
