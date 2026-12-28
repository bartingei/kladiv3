import type { Metadata } from "next";
import Image from "next/image";
import { JsonLd } from "@/components/json-ld";
import { ShopView } from "@/components/shop-view";
import { shop } from "@/config/shop";

export const metadata: Metadata = { alternates: { canonical: "/" } };

const gallery = [4, 1, 2, 5, 6, 7, 8, 9];

/** The one page with every item. The logo opens it at the items. */
export default function HomePage() {
  return (
    <>
      <JsonLd data={{
        "@context": "https://schema.org", "@type": "ClothingStore", name: shop.name, url: shop.url, description: shop.description,
        image: `${shop.url}/images/share.jpg`, currenciesAccepted: "KES", ...(shop.whatsapp ? { telephone: `+${shop.whatsapp}` } : {}),
      }} />
      <ShopView params={{}} category={null} title={shop.name} />

      <section id="about" aria-label="About us" className="scroll-mt-20 mx-5 mt-14 grid content-center gap-5 rounded-tl-[6rem] rounded-br-[6rem] bg-green-soft px-10 py-14 md:mx-8 md:min-h-[21.875rem] md:rounded-tl-[21.875rem] md:rounded-br-[21.875rem] md:px-24">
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
