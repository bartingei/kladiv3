import { and, asc, desc, eq, gt } from "drizzle-orm";
import { unstable_cache } from "next/cache";
import { db } from "@/db";
import { categories, products, variants } from "@/db/schema";
import { departments, type Department } from "@/config/shop";
import { sortSizes } from "@/lib/catalogue";

export type MenuLink = { label: string; href: string };
export type MenuGroup = { id: string; label: string; href: string; sections: { title: string; links: MenuLink[] }[] };
type Row = { category: string; categoryName: string; department: Department; size: string; colour: string; name: string; slug: string };

const LIST = 8;
const people = ["women", "men", "kids"] as const;
const suits = (row: Row, d: Department) => row.department === d || (row.department === "unisex" && d !== "kids");
const unique = (values: string[]) => [...new Set(values.filter(Boolean))];

/** The lists under each heading in the header. They only offer what can be bought, so no link leads to an empty page. */
export function buildMenu(rows: Row[]): MenuGroup[] {
  const group = (id: string, label: string, path: string, query: Record<string, string>, mine: Row[], first: { title: string; links: MenuLink[] }): MenuGroup => {
    const link = (extra: Record<string, string>) => { const q = new URLSearchParams({ ...query, ...extra }).toString(); return q ? `${path}?${q}` : path; };
    return {
      id, label, href: link({}),
      sections: [
        first,
        { title: "Size", links: sortSizes(unique(mine.map((r) => r.size))).slice(0, LIST).map((size) => ({ label: size, href: link({ size }) })) },
        { title: "Colour", links: unique(mine.map((r) => r.colour)).sort().slice(0, LIST).map((colour) => ({ label: colour, href: link({ colour }) })) },
        { title: "Newest pieces", links: unique(mine.map((r) => r.slug)).slice(0, LIST).map((slug) => ({ label: mine.find((r) => r.slug === slug)!.name, href: `/product/${slug}` })) },
      ].filter((s) => s.links.length),
    };
  };
  const byPerson = people.map((d) => {
    const mine = rows.filter((r) => suits(r, d));
    const names = new Map(mine.map((r) => [r.category, r.categoryName]));
    return group(d, departments[d], "/shop", { department: d }, mine, { title: `${departments[d]}${d === "kids" ? "'" : "'s"} pieces`, links: [...names].map(([slug, label]) => ({ label, href: `/shop/${slug}?department=${d}` })) });
  });
  const byCategory = [...new Map(rows.map((r) => [r.category, r.categoryName]))].map(([slug, label]) => {
    const mine = rows.filter((r) => r.category === slug);
    return group(slug, label, `/shop/${slug}`, {}, mine, { title: "Shop for", links: people.filter((d) => mine.some((r) => suits(r, d))).map((d) => ({ label: departments[d], href: `/shop/${slug}?department=${d}` })) });
  });
  return [...byPerson, ...byCategory].filter((g) => g.sections.length > 1);
}

/** Kept for a minute, because every page shows it. */
export const getMenu = unstable_cache(async () => {
  const rows = await db.select({ category: categories.slug, categoryName: categories.name, department: products.department, size: variants.size, colour: variants.colour, name: products.name, slug: products.slug })
    .from(variants).innerJoin(products, eq(products.id, variants.productId)).innerJoin(categories, eq(categories.id, products.categoryId))
    .where(and(eq(products.active, true), gt(variants.stock, 0))).orderBy(asc(categories.position), asc(categories.name), desc(products.createdAt), desc(products.id));
  return buildMenu(rows);
}, ["header-menu"], { revalidate: 60 });
