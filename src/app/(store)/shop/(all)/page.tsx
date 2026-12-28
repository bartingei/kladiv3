import type { Metadata } from "next";
import { ShopView } from "@/components/shop-view";
import { shop } from "@/config/shop";
import { parseFilters, type RawParams } from "@/lib/catalogue";

type Props = { searchParams: Promise<RawParams> };

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const params = await searchParams;
  const { q, page } = parseFilters(params);
  const filtered = Object.keys(params).some((k) => k !== "page");
  return {
    title: q ? `Search: ${q}` : "Shop everything",
    description: "Browse second-hand jackets, tops, trousers, dresses, shoes and bags. Filter by size, colour, condition and price.",
    // Filtered lists repeat the same products, so search engines are pointed at the plain pages.
    ...(filtered ? { robots: { index: false, follow: true } } : { alternates: { canonical: page > 1 ? `/shop?page=${page}` : "/shop" } }),
  };
}

export default async function ShopPage({ searchParams }: Props) {
  const params = await searchParams;
  return <ShopView params={params} category={null} title={params.sale === "1" ? "Sale" : shop.name} />;
}
