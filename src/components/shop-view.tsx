import Link from "next/link";
import { conditions, departments } from "@/config/shop";
import { activeFilterCount, filterOptions, parseFilters, searchProducts, sorts, type RawParams } from "@/lib/catalogue";
import { Filters } from "./filters";
import { SortSelect } from "./filters";
import { ProductGrid } from "./product-card";

const toOptions = (o: Record<string, string>) => Object.entries(o).map(([value, label]) => ({ value, label }));
const plain = (values: string[]) => values.map((value) => ({ value, label: value }));

export async function ShopView({ params, category, title }: { params: RawParams; category: string | null; title: string }) {
  const filters = parseFilters(params, category);
  const path = category ? `/shop/${category}` : "/shop";
  const [{ items, total, pages }, options] = await Promise.all([searchProducts(filters), filterOptions(filters.category)]);
  const pageHref = (page: number) => {
    const query = new URLSearchParams();
    for (const [key, value] of Object.entries(params)) if (key !== "page") for (const v of [value ?? []].flat()) query.append(key, v);
    if (page > 1) query.set("page", String(page));
    return query.size ? `${path}?${query}` : path;
  };
  const count = activeFilterCount(filters);
  return (
    <div className="wrap py-8">
      <h1 className="text-5xl">{filters.q ? <>Results for “{filters.q}”</> : title}</h1>
      <div className="mt-6 grid gap-6 lg:grid-cols-[15rem_1fr] lg:gap-10">
        <div>
          <Filters
            key={JSON.stringify(params)} action={path} q={filters.q} sort={filters.sort} min={filters.min} max={filters.max} sale={filters.sale} count={count}
            groups={[
              { name: "department", title: "For", options: toOptions(departments), selected: filters.department },
              { name: "size", title: "Size", options: plain(options.sizes), selected: filters.size },
              { name: "colour", title: "Colour", options: plain(options.colours), selected: filters.colour },
              { name: "condition", title: "Condition", options: toOptions(Object.fromEntries(Object.entries(conditions).map(([k, v]) => [k, v.label]))), selected: filters.condition },
            ]}
          />
        </div>
        <div>
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
            <p role="status">{total} {total === 1 ? "piece" : "pieces"}{count || filters.q ? <> <Link className="link ml-2" href={path}>Clear all</Link></> : null}</p>
            <SortSelect sorts={toOptions(sorts)} value={filters.sort} path={path} />
          </div>
          {items.length ? <ProductGrid products={items} priority={4} /> : (
            <div className="panel"><h2 className="text-2xl">Nothing matches that yet</h2><p className="mt-2">Try fewer filters or another word. New pieces are added often.</p><Link href={path} className="btn btn-line mt-4">Clear all</Link></div>
          )}
          {pages > 1 ? (
            <nav aria-label="Pages" className="mt-10 flex items-center justify-between gap-3">
              {filters.page > 1 ? <Link className="btn btn-line" rel="prev" href={pageHref(filters.page - 1)}>Previous</Link> : <span />}
              <span>Page {filters.page} of {pages}</span>
              {filters.page < pages ? <Link className="btn btn-line" rel="next" href={pageHref(filters.page + 1)}>Next</Link> : <span />}
            </nav>
          ) : null}
        </div>
      </div>
    </div>
  );
}
