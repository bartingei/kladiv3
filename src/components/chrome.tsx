import Form from "next/form";
import Link from "next/link";
import { subscribe } from "@/actions/customer";
import { departments, shop } from "@/config/shop";
import type { getCategories } from "@/lib/catalogue";
import { whatsappLink } from "@/lib/whatsapp";
import { ActionForm } from "./form";
import { BagIcon, HeartIcon, SearchIcon, UserIcon } from "./icons";

type Categories = Awaited<ReturnType<typeof getCategories>>;
const iconLink = "relative grid size-11 place-items-center hover:text-gold";

export function Header({ categories, cartCount, signedIn, isAdmin }: { categories: Categories; cartCount: number; signedIn: boolean; isAdmin: boolean }) {
  return (
    <header className="bg-ink text-white">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:z-50 focus:bg-gold focus:p-3 focus:text-ink">Skip to content</a>
      <div className="wrap grid grid-cols-[auto_1fr] items-center gap-x-4 gap-y-1 pt-2 md:grid-cols-[auto_1fr_auto]">
        <Link href="/" className="display py-2 text-3xl text-gold uppercase">{shop.name}</Link>
        <nav aria-label="Your things" className="-mr-2 flex justify-end md:order-last">
          {isAdmin ? <Link href="/admin" className="grid h-11 place-items-center px-3 font-semibold hover:text-gold">Admin</Link> : null}
          <Link href={signedIn ? "/account" : "/login"} className={iconLink} aria-label={signedIn ? "Your account" : "Sign in"}><UserIcon /></Link>
          <Link href="/wishlist" className={iconLink} aria-label="Wish list"><HeartIcon /></Link>
          <Link href="/cart" className={iconLink} aria-label={`Cart, ${cartCount} ${cartCount === 1 ? "item" : "items"}`}>
            <BagIcon />
            {cartCount ? <span className="absolute right-0 top-0 grid h-5 min-w-5 place-items-center rounded-full bg-gold px-1 text-xs font-bold text-ink">{cartCount}</span> : null}
          </Link>
        </nav>
        <Form action="/shop" role="search" className="relative col-span-2 md:col-span-1 md:max-w-xl">
          <input name="q" type="search" required maxLength={80} aria-label="Search the shop" placeholder="Search jackets, boots, bags" className="field border-white pr-12 text-ink" />
          <button aria-label="Search" className="absolute inset-y-0 right-0 grid w-12 place-items-center text-ink"><SearchIcon /></button>
        </Form>
      </div>
      <nav aria-label="Shop" className="wrap overflow-x-auto [scrollbar-width:none]">
        <ul className="flex gap-6 whitespace-nowrap font-semibold">
          <li><Link href="/shop" className="block py-3 hover:text-gold">New in</Link></li>
          {categories.filter((c) => c.count).map((c) => <li key={c.id}><Link href={`/shop/${c.slug}`} className="block py-3 hover:text-gold">{c.name}</Link></li>)}
          <li><Link href="/shop?sale=1" className="block py-3 pr-4 text-gold hover:text-white">Sale</Link></li>
        </ul>
      </nav>
    </header>
  );
}

export function Footer() {
  const chat = whatsappLink(`Hello ${shop.name}, I have a question.`);
  const column = (title: string, links: [string, string][]) => (
    <nav aria-label={title}>
      <h2 className="mb-2 text-xl text-gold">{title}</h2>
      <ul>{links.map(([label, href]) => <li key={href}><Link href={href} className="inline-block py-1.5 hover:underline">{label}</Link></li>)}</ul>
    </nav>
  );
  return (
    <footer className="mt-20 bg-ink pb-24 pt-12 text-white md:pb-12">
      <div className="wrap grid gap-10 sm:grid-cols-2 lg:grid-cols-[1.6fr_1fr_1fr]">
        <div className="sm:col-span-2 lg:col-span-1">
          <h2 className="text-3xl">Get an email when new pieces arrive</h2>
          <div className="mt-4 max-w-md">
            <ActionForm action={subscribe} submit="Sign up" className="flex flex-wrap gap-2 [&>div]:w-full" buttonClass="btn bg-gold text-ink hover:bg-white" resetOnSuccess>
              <input name="email" type="email" required autoComplete="email" aria-label="Your email" placeholder="name@example.com" className="field min-w-0 flex-1 text-ink" />
            </ActionForm>
          </div>
          <p className="mt-3 text-sm text-line">You can stop the emails at any time. See our <Link className="link" href="/privacy">privacy notice</Link>.</p>
        </div>
        {column("Shop", [["Everything", "/shop"], ...Object.entries(departments).filter(([k]) => k !== "unisex").map(([k, v]) => [v, `/shop?department=${k}`] as [string, string]), ["Sale", "/shop?sale=1"]])}
        {column("Help", [["Track an order", "/track"], ["Delivery, payment and returns", "/help"], ["Contact us", "/contact"], ["Terms", "/terms"], ["Privacy", "/privacy"]])}
      </div>
      <div className="wrap mt-10 flex flex-wrap justify-between gap-3 text-sm text-line">
        <p>© {new Date().getFullYear()} {shop.name}. {shop.tagline}.</p>
        {chat ? <a className="link" href={chat} target="_blank" rel="noopener">Chat on WhatsApp</a> : null}
      </div>
    </footer>
  );
}
