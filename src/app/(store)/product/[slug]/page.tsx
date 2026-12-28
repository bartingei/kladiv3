import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { submitReview } from "@/actions/customer";
import { BuyBox, RememberView } from "@/components/buy-box";
import { ActionForm } from "@/components/form";
import { Gallery } from "@/components/gallery";
import { Stars, WhatsAppIcon } from "@/components/icons";
import { JsonLd } from "@/components/json-ld";
import { PriceTag, ProductGrid } from "@/components/product-card";
import { WishButton } from "@/components/wish-button";
import { conditions, departments, shop } from "@/config/shop";
import { getProduct, recommend, reviewState } from "@/lib/catalogue";
import { discountPercent, formatDate, money } from "@/lib/format";
import { getUser } from "@/lib/session";
import { whatsappLink } from "@/lib/whatsapp";
import { getWishedIds } from "@/lib/wishlist";

type Props = { params: Promise<{ slug: string }> };
const load = async (params: Props["params"]) => (await getProduct((await params).slug)) ?? notFound();

const summary = (p: Awaited<ReturnType<typeof load>>) =>
  (p.description || `${p.name} for ${money(p.price)}. ${conditions[p.condition].label} condition. Pay with M-Pesa or card.`).slice(0, 155);

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const product = await load(params);
  return {
    title: product.name,
    description: summary(product),
    alternates: { canonical: `/product/${product.slug}` },
    openGraph: { title: product.name, description: summary(product), url: `/product/${product.slug}`, images: product.images.slice(0, 1) },
  };
}

export default async function ProductPage({ params }: Props) {
  const product = await load(params);
  const [user, wished, related] = await Promise.all([getUser(), getWishedIds(), recommend([product.id], 4)]);
  const canReview = user ? await reviewState(user.id, product.id) : "not-bought";
  const url = `${shop.url}/product/${product.slug}`;
  const stock = product.variants.reduce((sum, v) => sum + v.stock, 0);
  const off = discountPercent(product.price, product.compareAtPrice);
  const chat = whatsappLink(`Hello ${shop.name}, I would like to ask about: ${product.name} (${money(product.price)})\n${url}`);
  return (
    <div className="wrap py-6">
      <JsonLd data={{
        "@context": "https://schema.org", "@type": "Product", name: product.name, url, description: summary(product),
        image: product.images.map((i) => `${shop.url}${i}`), category: product.category.name,
        ...(product.brand ? { brand: { "@type": "Brand", name: product.brand } } : {}),
        offers: {
          "@type": "Offer", price: product.price, priceCurrency: "KES", url,
          availability: `https://schema.org/${stock ? "InStock" : "SoldOut"}`,
          itemCondition: `https://schema.org/${product.condition === "new" ? "NewCondition" : "UsedCondition"}`,
        },
        ...(product.ratingCount ? { aggregateRating: { "@type": "AggregateRating", ratingValue: product.ratingAverage.toFixed(1), reviewCount: product.ratingCount } } : {}),
      }} />
      <JsonLd data={{
        "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: [
          { "@type": "ListItem", position: 1, name: "Shop", item: `${shop.url}/shop` },
          { "@type": "ListItem", position: 2, name: product.category.name, item: `${shop.url}/shop/${product.category.slug}` },
          { "@type": "ListItem", position: 3, name: product.name },
        ],
      }} />
      <RememberView id={product.id} />
      <nav aria-label="Breadcrumb" className="mb-4 text-sm"><Link className="link" href="/shop">Shop</Link> / <Link className="link" href={`/shop/${product.category.slug}`}>{product.category.name}</Link></nav>
      <div className="grid gap-8 lg:grid-cols-[1.1fr_1fr] lg:gap-14">
        <Gallery images={product.images} name={product.name} />
        <div className="grid content-start gap-6">
          <div>
            <h1 className="text-5xl">{product.name}</h1>
            {product.ratingCount ? <a href="#reviews" className="mt-2 inline-flex items-center gap-2"><Stars value={product.ratingAverage} /> {product.ratingCount} {product.ratingCount === 1 ? "review" : "reviews"}</a> : null}
            <p className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1"><PriceTag price={product.price} was={product.compareAtPrice} large />{off ? <span><s className="text-muted"><span className="sr-only">Was </span>{money(product.compareAtPrice!)}</s> <strong className="ml-1 text-red">{off}% off</strong></span> : null}</p>
          </div>
          <BuyBox variants={product.variants.map(({ id, size, colour, stock }) => ({ id, size, colour, stock }))} />
          <div className="grid gap-2 sm:grid-cols-2">
            <WishButton productId={product.id} slug={product.slug} name={product.name} wished={wished.has(product.id)} withLabel />
            {chat ? <a className="btn btn-line" href={chat} target="_blank" rel="noopener"><WhatsAppIcon /> Ask on WhatsApp</a> : null}
          </div>
          {product.description ? <p className="whitespace-pre-line">{product.description}</p> : null}
          <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 border-t border-line pt-5">
            <dt className="font-semibold">Condition</dt><dd>{conditions[product.condition].label}. {conditions[product.condition].note}</dd>
            {product.brand ? <><dt className="font-semibold">Brand</dt><dd>{product.brand}</dd></> : null}
            <dt className="font-semibold">For</dt><dd>{departments[product.department]}</dd>
            <dt className="font-semibold">Delivery</dt><dd><Link className="link" href="/help">See fees and returns</Link></dd>
          </dl>
        </div>
      </div>

      <section id="reviews" className="mt-16 grid gap-6 border-t border-line pt-8 lg:grid-cols-[1fr_1.4fr]" aria-labelledby="reviews-title">
        <div>
          <h2 id="reviews-title" className="text-3xl">Reviews</h2>
          {canReview === "can-review" ? (
            <ActionForm action={submitReview} submit="Send review" className="mt-4 grid gap-3">
              <input type="hidden" name="productId" value={product.id} />
              <label className="label">Rating<select name="rating" required defaultValue="" className="field mt-1"><option value="" disabled>Choose</option><option value="5">5 stars: love it</option><option value="4">4 stars: good</option><option value="3">3 stars: fine</option><option value="2">2 stars: not great</option><option value="1">1 star: bad</option></select></label>
              <label className="label">Your review<textarea name="body" required maxLength={2000} className="field mt-1" /></label>
            </ActionForm>
          ) : <p className="mt-2 text-muted">{canReview === "reviewed" ? "Thank you for your review." : "Only customers who bought this piece can review it."}</p>}
        </div>
        {product.reviews.length ? (
          <ul className="grid gap-4">
            {product.reviews.map((r) => (
              <li key={r.id} className="panel"><Stars value={r.rating} /><p className="mt-2 whitespace-pre-line">{r.body}</p><p className="mt-2 text-sm text-muted">{r.name.split(" ")[0]}, {formatDate(r.createdAt)}</p></li>
            ))}
          </ul>
        ) : <p>No reviews yet.</p>}
      </section>

      {related.length ? <section className="mt-16" aria-labelledby="related"><h2 id="related" className="mb-5 text-3xl">You might also like</h2><ProductGrid products={related} /></section> : null}
    </div>
  );
}
