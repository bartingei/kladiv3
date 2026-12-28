import type { Metadata } from "next";
import { cookies } from "next/headers";
import Image from "next/image";
import Link from "next/link";
import { JsonLd } from "@/components/json-ld";
import { ProductGrid } from "@/components/product-card";
import { shop } from "@/config/shop";
import { getCategories, lowestPrice, newArrivals, recommend, saleProducts } from "@/lib/catalogue";
import { money } from "@/lib/format";
import { parseRecent, RECENT_COOKIE } from "@/lib/recent";

export const metadata: Metadata = { alternates: { canonical: "/" } };

const budgets = [
  { label: "Under 1,000", href: "/shop?max=1000&sort=price-low" },
  { label: "1,000 to 2,000", href: "/shop?min=1000&max=2000&sort=price-low" },
  { label: "2,000 to 3,500", href: "/shop?min=2000&max=3500&sort=price-low" },
  { label: "Over 3,500", href: "/shop?min=3500&sort=price-low" },
];

export default async function HomePage() {
  const recent = parseRecent((await cookies()).get(RECENT_COOKIE)?.value);
  const [from, arrivals, sale, forYou, categories] = await Promise.all([lowestPrice(), newArrivals(8), saleProducts(4), recommend(recent, 4), getCategories()]);
  return (
    <>
      <JsonLd data={{
        "@context": "https://schema.org", "@type": "ClothingStore", name: shop.name, url: shop.url, description: shop.description,
        image: `${shop.url}/images/hero.jpg`, currenciesAccepted: "KES", ...(shop.whatsapp ? { telephone: `+${shop.whatsapp}` } : {}),
      }} />
      <section className="relative grid md:grid-cols-2">
        <Link href="/shop" className="group relative block aspect-[4/5] md:aspect-auto md:h-[calc(100svh-6rem)] md:min-h-[34rem]">
          <Image src="/images/hero.jpg" alt="A person in a hat and checked shirt sits in front of a full rail of second-hand clothes" fill preload sizes="(min-width: 768px) 50vw, 100vw" className="object-cover object-[60%_50%]" />
          <span className="caps absolute left-0 top-0 bg-white px-3 py-2.5 text-green group-hover:underline md:px-4">Shop new in</span>
        </Link>
        <Link href="/shop?sale=1" className="group relative block aspect-[3/2] md:aspect-auto">
          <Image src="/images/rack-knits.jpg" alt="Knitwear on a rail" fill preload sizes="(min-width: 768px) 50vw, 100vw" className="object-cover" />
          <span className="caps absolute left-0 top-0 bg-white px-3 py-2.5 text-green group-hover:underline md:px-4">Shop the sale</span>
        </Link>
        <h1 id="wordmark" style={{ "--letters": shop.name.length } as React.CSSProperties} className="wordmark pointer-events-none absolute inset-x-0 top-[66vw] text-center md:top-1/2 md:-translate-y-1/2">{shop.name}</h1>
      </section>

      <div className="wrap py-4 md:flex md:justify-between md:gap-10">
        <p lang="sw" className="caps">Kladi yako, furaha yetu</p>
        <p className="max-w-xl max-md:mt-1">Pre-loved clothes, shoes and bags{from ? `, from ${money(from)}` : ""}. Many are one of a kind, so when it is gone, it is gone.</p>
      </div>

      <section className="border-y border-line md:flex" aria-labelledby="budget">
        <h2 id="budget" className="flex min-h-12 shrink-0 items-center px-3 md:px-4">What is your budget?</h2>
        <ul className="grid flex-1 grid-cols-2 gap-px bg-line max-md:border-t max-md:border-line md:grid-cols-4 md:pl-px">
          {budgets.map((b) => <li key={b.href}><Link href={b.href} className="flex min-h-12 items-center bg-white px-3 text-green -outline-offset-2 hover:bg-tile md:px-4">{b.label}</Link></li>)}
        </ul>
      </section>

      <section aria-labelledby="new">
        <SectionHead id="new" title="New in" href="/shop" link="See everything" />
        <ProductGrid products={arrivals} />
      </section>

      <section className="grid md:grid-cols-2" aria-labelledby="cats">
        <div className="relative aspect-[3/2] md:aspect-auto"><Image src="/images/rack-colour.jpg" alt="A rail of bright printed shirts" fill sizes="(min-width: 768px) 50vw, 100vw" className="object-cover" /></div>
        <div className="border-b border-line md:border-t">
          <h2 id="cats" className="wrap flex h-12 items-center">Categories</h2>
          <ul>
            {categories.filter((c) => c.count).map((c) => (
              <li key={c.id} className="border-t border-line">
                <Link href={`/shop/${c.slug}`} className="caps wrap flex min-h-12 items-center justify-between gap-4 text-green -outline-offset-2 hover:bg-tile md:min-h-16">{c.name}<span className="text-muted tabular-nums">{c.count}</span></Link>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {forYou.length ? <section aria-labelledby="you"><SectionHead id="you" title="Because of what you looked at" /><ProductGrid products={forYou} /></section> : null}
      {sale.length ? <section aria-labelledby="sale"><SectionHead id="sale" title="Marked down" href="/shop?sale=1" link="See the whole sale" /><ProductGrid products={sale} /></section> : null}
    </>
  );
}

function SectionHead({ id, title, href, link }: { id: string; title: string; href?: string; link?: string }) {
  return (
    <div className="wrap flex min-h-12 items-center justify-between gap-4 pt-1">
      <h2 id={id}>{title}</h2>
      {href ? <Link href={href} className="flex min-h-11 items-center text-green hover:underline">{link}</Link> : null}
    </div>
  );
}
