import type { Metadata } from "next";
import { cookies } from "next/headers";
import Image from "next/image";
import Link from "next/link";
import { JsonLd } from "@/components/json-ld";
import { ProductGrid } from "@/components/product-card";
import { SearchForm } from "@/components/search-form";
import { Slider } from "@/components/slider";
import { Tabs } from "@/components/tabs";
import { departments, shop } from "@/config/shop";
import { featuredFor, lowestPrice, newArrivals, newThisWeek, recommend, saleProducts } from "@/lib/catalogue";
import { money } from "@/lib/format";
import { parseRecent, RECENT_COOKIE } from "@/lib/recent";

export const metadata: Metadata = { alternates: { canonical: "/" } };

const people = ["women", "men", "kids"] as const;
const gallery = [4, 1, 2, 5, 6, 7, 8, 9];

export default async function HomePage() {
  const recent = parseRecent((await cookies()).get(RECENT_COOKIE)?.value);
  const [from, arrivals, week, sale, forYou, ...byPerson] = await Promise.all([lowestPrice(), newArrivals(4), newThisWeek(12), saleProducts(10), recommend(recent, 10), ...people.map((d) => featuredFor(d, 4))]);
  return (
    <>
      <JsonLd data={{
        "@context": "https://schema.org", "@type": "ClothingStore", name: shop.name, url: shop.url, description: shop.description,
        image: `${shop.url}/images/share.jpg`, currenciesAccepted: "KES", ...(shop.whatsapp ? { telephone: `+${shop.whatsapp}` } : {}),
      }} />
      <section className="hero hero-store min-h-dvh">
        <h1>Welcome to {shop.name}</h1>
        <p className="max-w-3xl text-xl leading-snug">
          {shop.name} is a place where you can find unique and affordable second-hand clothes, shoes and bags{from ? `, from ${money(from)}` : ""}.
          Our mission is to promote sustainability by giving pre-loved items a new life.
        </p>
        <div className="glass-clear mt-8 grid w-full max-w-xl gap-3 rounded-lg p-4">
          <div className="lg:hidden"><SearchForm /></div>
          <nav aria-label="Shop for" className="grid grid-cols-3 gap-2">
            {people.map((d) => <Link key={d} href={`/shop?department=${d}`} className="chip chip-clear justify-center">{departments[d]}</Link>)}
          </nav>
          <Link href="/shop" className="btn btn-line">Shop Now</Link>
        </div>
      </section>

      <section className="pt-10" aria-labelledby="featured">
        <h2 id="featured" className="text-center">Featured Items</h2>
        <Tabs label="Show featured items for" tabs={[
          { name: "All", content: <ProductGrid products={arrivals}><ViewMore href="/shop" /></ProductGrid> },
          ...people.map((d, i) => ({ name: departments[d], content: <ProductGrid products={byPerson[i]}><ViewMore href={`/shop?department=${d}`} /></ProductGrid> })).filter((_, i) => byPerson[i].length),
        ]} />
      </section>

      {week.items.length ? (
        <section className="pt-10" aria-label="New this week">
          <Slider label="New this week" heading={<h2>New This Week <span className="ml-1 inline-grid h-6 min-w-6 place-items-center rounded-full bg-gold px-1.5 align-middle text-sm text-ink">{week.total}<span className="sr-only"> pieces</span></span></h2>}>
            <ProductGrid products={week.items} row />
          </Slider>
        </section>
      ) : null}
      {forYou.length ? <section className="pt-6" aria-label="Because of what you looked at"><Slider label="Because of what you looked at" heading={<h2>Because of what you looked at</h2>}><ProductGrid products={forYou} row /></Slider></section> : null}
      {sale.length ? (
        <section className="hero-shop photo-band glass-cards mt-10 py-10 text-white" aria-label="On sale">
          <Slider label="On sale" heading={<h2 className="text-gold">On Sale</h2>}><div className="text-ink"><ProductGrid products={sale} row /></div></Slider>
          <p className="text-center"><Link href="/shop?sale=1" className="btn btn-line">See the whole sale</Link></p>
        </section>
      ) : null}

      <section id="about" aria-label="About us" className="scroll-mt-20 mx-5 mt-14 grid content-center gap-5 rounded-tl-[6rem] rounded-br-[6rem] bg-ground shadow-raised px-10 py-14 md:mx-8 md:min-h-[21.875rem] md:rounded-tl-[21.875rem] md:rounded-br-[21.875rem] md:px-24">
        <div><h2 className="text-[1.17rem] text-red">Our Mission</h2><p>To empower self-expression through bold, sustainable fashion that speaks without words.</p></div>
        <div><h2 className="text-[1.17rem] text-red">Our Vision</h2><p>To become a leading force in urban fashion, known for creativity, sustainability, and authenticity worldwide.</p></div>
      </section>

      <section className="py-14" aria-labelledby="gallery">
        <h2 id="gallery" className="text-center text-[2rem]">Gallery</h2>
        <ul className="wrap mt-8 grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-4">
          {gallery.map((n) => <li key={n} className="overflow-hidden rounded-lg bg-ground p-1.5 shadow-raised transition-transform duration-300 hover:scale-105 sm:p-2.5"><Image src={`/images/gallery/${n}.webp`} alt="" width={640} height={640} sizes="(min-width: 1024px) 280px, 45vw" className="aspect-square w-full rounded-md object-cover" /></li>)}
        </ul>
      </section>
    </>
  );
}

function ViewMore({ href }: { href: string }) {
  return (
    <li className="card relative">
      <div className="p-3"><div className="well"><Image src="/images/share.jpg" alt="" fill sizes="(min-width: 768px) 280px, 90vw" className="object-contain" /></div></div>
      <div className="flex flex-1 flex-col gap-2.5 px-4 pb-[1.125rem] pt-3.5">
        <h3 className="text-[0.9375rem]">View More</h3>
        <Link href={href} className="btn btn-buy btn-small mt-auto after:absolute after:inset-0">Shop</Link>
      </div>
    </li>
  );
}
