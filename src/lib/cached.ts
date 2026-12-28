import { desc, eq } from "drizzle-orm";
import { unstable_cache } from "next/cache";
import { cache } from "react";
import { db } from "@/db";
import { banners } from "@/db/schema";
import * as catalogue from "./catalogue";

/**
 * Lists that are the same for every visitor, kept between visits so that a page does not ask the database for them each time.
 * `revalidatePath("/", "layout")` empties them, so everything that changes a product, its stock or a banner has to call it.
 * The minute is for what changes outside a request, such as unpaid orders that expire. A new release starts afresh.
 * The product page, the cart and the checkout do not use these: they always read the real stock.
 */
const keep = <A extends unknown[], R>(name: string, read: (...args: A) => Promise<R>) =>
  unstable_cache(read, [name, process.env.VERCEL_DEPLOYMENT_ID ?? ""], { revalidate: 60 });

export const lowestPrice = keep("lowest-price", catalogue.lowestPrice);
export const everythingInStock = keep("everything", catalogue.everythingInStock);
export const newThisWeek = keep("new-this-week", catalogue.newThisWeek);
export const saleProducts = keep("sale", catalogue.saleProducts);
export const getCategories = cache(keep("categories", catalogue.getCategories));

const keptSearch = keep("search", catalogue.searchProducts);
const keptOptions = keep("filter-options", catalogue.filterOptions);

/** Whole lists are kept. Searches and filters are not: they come from the address, so there is no end to them. */
export function searchProducts(f: catalogue.Filters, page: string | null) {
  const whole = !f.q && f.category === page && f.page === 1 && catalogue.activeFilterCount({ ...f, sale: false }) === 0;
  return whole ? keptSearch(f) : catalogue.searchProducts(f);
}
export const filterOptions = (category: string | null, page: string | null) => (category === page ? keptOptions : catalogue.filterOptions)(category);

const activeBanners = keep("banners", () => db.select().from(banners).where(eq(banners.active, true)).orderBy(desc(banners.id)));
/** The dates are checked on every visit, so a banner starts and stops on time. Kept dates come back as text. */
export async function getBanners() {
  const now = Date.now();
  return (await activeBanners()).filter((b) => (!b.startsAt || +new Date(b.startsAt) <= now) && (!b.endsAt || +new Date(b.endsAt) > now));
}
