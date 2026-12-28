import type { Metadata } from "next";
import { permanentRedirect } from "next/navigation";
import { ShopView } from "@/components/shop-view";
import { shop } from "@/config/shop";
import { parseFilters, type RawParams } from "@/lib/catalogue";

type Props = { searchParams: Promise<RawParams> };

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const params = await searchParams;
  const { q } = parseFilters(params);
  return {
    title: q ? `Search: ${q}` : "Shop everything",
    description: "Browse second-hand jackets, tops, trousers, dresses, shoes and bags. Filter by size, colour, condition and price.",
    // Filtered lists repeat the same products, so search engines are pointed at the plain pages.
    robots: { index: false, follow: true },
  };
}

export default async function ShopPage({ searchParams }: Props) {
  const params = await searchParams;
  // Every item is on the home page. This page is for searches and filters.
  if (!Object.keys(params).length) permanentRedirect("/");
  return <ShopView params={params} category={null} title={params.sale === "1" ? "Sale" : shop.name} />;
}
