import type { Metadata } from "next";
import { cookies } from "next/headers";
import Image from "next/image";
import Link from "next/link";
import { DepartmentFilter } from "@/components/department-filter";
import { JsonLd } from "@/components/json-ld";
import { Photo } from "@/components/photo";
import { ProductGrid } from "@/components/product-card";
import { SearchForm } from "@/components/search-form";
import { Slider } from "@/components/slider";
import { departments, shop } from "@/config/shop";
import { everythingInStock, lowestPrice, newThisWeek, saleProducts } from "@/lib/cached";
import { recommend } from "@/lib/catalogue";
import { money } from "@/lib/format";
import { parseRecent, RECENT_COOKIE } from "@/lib/recent";

export const metadata: Metadata = { alternates: { canonical: "/" } };

const people = ["women", "men", "kids"] as const;
const gallery = [4, 1, 2, 5, 6, 7, 8, 9];

export default async function HomePage() {
  const recent = parseRecent((await cookies()).get(RECENT_COOKIE)?.value);
  const [from, everything, week, sale, forYou] = await Promise.all([lowestPrice(), everythingInStock(), newThisWeek(12), saleProducts(10), recommend(recent, 10)] );
  return (
    <>
      <JsonLd data={{
        "@context": "https://schema.org", "@type": "ClothingStore", name: shop.name, url: shop.url, description: shop.description,
        image: `${shop.url}/images/share.jpg`, currenciesAccepted: "KES", ...(shop.whatsapp ? { telephone: `+${shop.whatsapp}` } : {}),
      }} />
      <section className="hero min-h-dvh">
        <Photo name="store" first />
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
          <a href="#items" className="btn btn-line">See all items</a>
        </div>
      </section>

      {/* Right after opening, everything is new, and then the list below says it all. */}
      {week.items.length && week.total < everything.length ? (
        <section className="pt-10" aria-label="New this week">
          <Slider label="New this week" heading={<h2>New this week <span className="ml-1 inline-grid h-6 min-w-6 place-items-center rounded-full bg-gold px-1.5 align-middle text-sm text-ink">{week.total}<span className="sr-only"> pieces</span></span></h2>}>
            <ProductGrid products={week.items} row />
          </Slider>
        </section>
      ) : null}
      <section id="items" className="scroll-mt-20 pt-10" aria-labelledby="all-items">
        <h2 id="all-items" className="text-center text-[2rem]">All items</h2>
        <DepartmentFilter options={people.filter((d) => everything.some((p) => p.department === d)).map((d) => ({ value: d, label: departments[d] }))}><ProductGrid products={everything} /></DepartmentFilter>
      </section>

      {forYou.length ? <section className="pt-6" aria-label="Because of what you looked at"><Slider label="Because of what you looked at" heading={<h2>Because of what you looked at</h2>}><ProductGrid products={forYou} row /></Slider></section> : null}
      {sale.length ? (
        <section className="photo-band glass-cards mt-10 py-10 text-white" aria-label="On sale">
          <Photo name="shop" />
          <Slider label="On sale" heading={<h2 className="text-gold">On sale</h2>}><div className="text-ink"><ProductGrid products={sale} row /></div></Slider>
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
