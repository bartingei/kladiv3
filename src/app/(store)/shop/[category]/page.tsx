import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ShopView } from "@/components/shop-view";
import { getCategories } from "@/lib/cached";
import { parseFilters, type RawParams } from "@/lib/catalogue";

type Props = { params: Promise<{ category: string }>; searchParams: Promise<RawParams> };
const find = async (slug: string) => (await getCategories()).find((c) => c.slug === slug) ?? notFound();

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const category = await find((await params).category);
  const query = await searchParams;
  const { page } = parseFilters(query);
  const filtered = Object.keys(query).some((k) => k !== "page");
  return {
    title: `Second-hand ${category.name.toLowerCase()}`,
    description: `Pre-loved ${category.name.toLowerCase()} in Kenya, with sizes, condition and photos. Pay with M-Pesa or card.`,
    ...(filtered ? { robots: { index: false, follow: true } } : { alternates: { canonical: `/shop/${category.slug}${page > 1 ? `?page=${page}` : ""}` } }),
  };
}

export default async function CategoryPage({ params, searchParams }: Props) {
  const category = await find((await params).category);
  return <ShopView params={await searchParams} category={category.slug} title={category.name} />;
}
