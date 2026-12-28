import type { Metadata } from "next";
import { cookies } from "next/headers";
import Image from "next/image";
import Link from "next/link";
import { JsonLd } from "@/components/json-ld";
import { ProductGrid } from "@/components/product-card";
import { shop } from "@/config/shop";
import { lowestPrice, newArrivals, recommend, saleProducts } from "@/lib/catalogue";
import { money } from "@/lib/format";
import { parseRecent, RECENT_COOKIE } from "@/lib/recent";

export const metadata: Metadata = { alternates: { canonical: "/" } };

const gallery = [4, 1, 2, 5, 6, 7, 8, 9];

export default async function HomePage() {
  const recent = parseRecent((await cookies()).get(RECENT_COOKIE)?.value);
  const [from, arrivals, sale, forYou] = await Promise.all([lowestPrice(), newArrivals(6), saleProducts(5), recommend(recent, 5)]);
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
        <Link href="/shop" className="btn btn-line mt-6">Shop Now</Link>
      </section>

      <section className="pt-10" aria-labelledby="featured">
        <h2 id="featured" className="text-center">Featured Items</h2>
        <ProductGrid products={arrivals}>
          <li className="card relative">
            <div className="p-3"><div className="relative aspect-square"><Image src="/images/share.jpg" alt="" fill sizes="(min-width: 768px) 280px, 90vw" className="object-contain" /></div></div>
            <div className="flex flex-1 flex-col gap-2.5 px-4 pb-[1.125rem] pt-3.5">
              <h3 className="text-[0.9375rem]">View More</h3>
              <Link href="/shop" className="btn btn-buy btn-small mt-auto after:absolute after:inset-0">Shop</Link>
            </div>
          </li>
        </ProductGrid>
      </section>

      {forYou.length ? <section className="pt-10" aria-labelledby="you"><h2 id="you" className="px-5 text-center">Because of what you looked at</h2><ProductGrid products={forYou} /></section> : null}
      {sale.length ? <section className="pt-10" aria-labelledby="sale"><h2 id="sale" className="text-center">On Sale</h2><ProductGrid products={sale} /><p className="text-center"><Link href="/shop?sale=1" className="btn btn-line">See the whole sale</Link></p></section> : null}

      <section aria-label="About us" className="mx-5 mt-14 grid content-center gap-5 rounded-tl-[6rem] rounded-br-[6rem] bg-green-soft px-10 py-14 md:mx-8 md:min-h-[21.875rem] md:rounded-tl-[21.875rem] md:rounded-br-[21.875rem] md:px-24">
        <div><h2 className="text-[1.17rem] text-red">Our Mission</h2><p>To empower self-expression through bold, sustainable fashion that speaks without words.</p></div>
        <div><h2 className="text-[1.17rem] text-red">Our Vision</h2><p>To become a leading force in urban fashion, known for creativity, sustainability, and authenticity worldwide.</p></div>
      </section>

      <section className="py-14" aria-labelledby="gallery">
        <h2 id="gallery" className="text-center text-[2rem]">Gallery</h2>
        <ul className="wrap mt-8 grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-4">
          {gallery.map((n) => <li key={n} className="overflow-hidden rounded-[10px] bg-white p-1.5 shadow-[10px_10px_25px_rgba(0,0,0,.4)] transition-transform duration-300 hover:scale-105 sm:p-2.5"><Image src={`/images/gallery/${n}.webp`} alt="" width={640} height={640} sizes="(min-width: 1024px) 280px, 45vw" className="aspect-square w-full object-cover" /></li>)}
        </ul>
      </section>
    </>
  );
}
