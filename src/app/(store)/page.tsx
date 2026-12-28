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
      <section className="bg-ink text-white">
        <div className="wrap grid items-end gap-6 md:grid-cols-[1.1fr_1fr] md:gap-12">
          <div className="order-last pb-10 md:order-none md:py-16">
            <h1 className="text-[clamp(3rem,9vw,6.5rem)] text-gold" lang="sw">Kladi yako, furaha yetu</h1>
            <p className="mt-5 max-w-md text-lg">Pre-loved clothes, shoes and bags{from ? `, from ${money(from)}` : ""}. Many are one of a kind, so when it is gone, it is gone.</p>
            <div className="mt-7 flex flex-wrap gap-3">
              <Link href="/shop" className="btn bg-gold text-ink hover:bg-white">Shop new in</Link>
              <Link href="/shop?sale=1" className="btn border-white hover:bg-white hover:text-ink">See the sale</Link>
            </div>
          </div>
          <div className="relative -mx-[clamp(1rem,4vw,2.5rem)] aspect-[5/4] md:mx-0 md:aspect-[4/5] md:max-h-[38rem] md:w-full">
            <Image src="/images/hero.jpg" alt="A person in a hat and checked shirt sits in front of a full rail of second-hand clothes" fill preload sizes="(min-width: 768px) 45vw, 100vw" className="object-cover" />
          </div>
        </div>
      </section>

      <section className="wrap mt-10" aria-labelledby="budget">
        <h2 id="budget" className="text-2xl">What is your budget?</h2>
        <ul className="mt-4 grid grid-cols-2 gap-3 md:grid-cols-4">
          {budgets.map((b) => <li key={b.href}><Link href={b.href} className="tag tag-large w-full !text-xl hover:bg-ink hover:text-gold sm:!text-2xl">{b.label}</Link></li>)}
        </ul>
      </section>

      <section className="wrap mt-14" aria-labelledby="new">
        <div className="mb-5 flex items-end justify-between gap-4"><h2 id="new" className="text-4xl">New in</h2><Link href="/shop" className="link font-semibold">See everything</Link></div>
        <ProductGrid products={arrivals} />
      </section>

      <section className="mt-16 bg-white py-10" aria-labelledby="cats">
        <div className="wrap grid gap-8 md:grid-cols-[1fr_1.4fr] md:items-center">
          <div className="relative aspect-[3/2] md:aspect-square"><Image src="/images/rack-colour.jpg" alt="A rail of bright printed shirts" fill sizes="(min-width: 768px) 40vw, 92vw" className="rounded-sm object-cover" /></div>
          <div>
            <h2 id="cats" className="sr-only">Categories</h2>
            <ul>
              {categories.filter((c) => c.count).map((c) => (
                <li key={c.id} className="border-b border-line last:border-0">
                  <Link href={`/shop/${c.slug}`} className="display flex items-baseline justify-between gap-4 py-3 text-3xl hover:text-green lg:text-4xl">{c.name}<span className="text-lg text-muted">{c.count}</span></Link>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      {forYou.length ? <section className="wrap mt-16" aria-labelledby="you"><h2 id="you" className="mb-5 text-4xl">Because of what you looked at</h2><ProductGrid products={forYou} /></section> : null}
      {sale.length ? (
        <section className="wrap mt-16" aria-labelledby="sale">
          <div className="mb-5 flex items-end justify-between gap-4"><h2 id="sale" className="text-4xl">Marked down</h2><Link href="/shop?sale=1" className="link font-semibold">See the whole sale</Link></div>
          <ProductGrid products={sale} />
        </section>
      ) : null}
    </>
  );
}
