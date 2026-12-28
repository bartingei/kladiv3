import Link from "next/link";
import { conditions, departments, shop } from "@/config/shop";
import { filterOptions, getCategories, searchProducts } from "@/lib/cached";
import { activeFilterCount, parseFilters, sorts, type RawParams } from "@/lib/catalogue";
import { Filters, SortSelect } from "./filters";
import { Photo } from "./photo";
import { ProductGrid } from "./product-card";
import { SearchForm } from "./search-form";

const toOptions = (o: Record<string, string>) => Object.entries(o).map(([value, label]) => ({ value, label }));
const plain = (values: string[]) => values.map((value) => ({ value, label: value }));

export async function ShopView({ params, category, title }: { params: RawParams; category: string | null; title: string }) {
  const filters = parseFilters(params, category);
  const path = category ? `/shop/${category}` : "/shop";
  const [{ items, total, pages }, options, categories] = await Promise.all([searchProducts(filters, category), filterOptions(filters.category, category), getCategories()]);
  const pageHref = (page: number) => {
    const query = new URLSearchParams();
    for (const [key, value] of Object.entries(params)) if (key !== "page") for (const v of [value ?? []].flat()) query.append(key, v);
    if (page > 1) query.set("page", String(page));
    return query.size ? `${path}?${query}` : path;
  };
  const count = activeFilterCount(filters);
  return (
    <>
      <section className="hero min-h-[50dvh]">
        <Photo name="shop" first />
        <h1>{filters.q ? <>Results for “{filters.q}”</> : title}</h1>
        <p>Streetwear Essentials, Unmatched Vibes</p>
        <div className="glass-clear mt-6 w-full max-w-xl rounded-lg p-3 lg:hidden"><SearchForm key={filters.q} defaultValue={filters.q} /></div>
      </section>
      <nav aria-label="Breadcrumb" className="wrap pt-5 text-sm"><Link className="link" href="/">Home</Link> / {category || filters.q ? <><Link className="link" href="/shop">Shop</Link> / {filters.q ? "Search" : title}</> : "Shop"}</nav>
      <nav aria-label="Categories" className="wrap pt-4">
        <ul className="flex flex-wrap justify-center gap-2.5">
          {[["All", "/shop", !category && !filters.sale] as const, ...categories.filter((c) => c.count).map((c) => [c.name, `/shop/${c.slug}`, c.slug === category] as const), ["Sale", "/shop?sale=1", !category && filters.sale] as const].map(([label, href, on]) => (
            <li key={href}><Link href={href} aria-current={on ? "page" : undefined} className="chip">{label}</Link></li>
          ))}
        </ul>
      </nav>
      <h2 className="pt-8 text-center">{title === shop.name ? "All Products" : "Products"}</h2>
      <div className="mx-auto max-w-[100rem] items-start pt-5 lg:grid lg:grid-cols-[17rem_1fr] lg:pl-5">
        <Filters
          key={JSON.stringify(params)} action={path} q={filters.q} sort={filters.sort} min={filters.min} max={filters.max} sale={filters.sale} stock={filters.stock} availability={options.availability} count={count}
          groups={[
            { name: "department", title: "For", options: toOptions(departments), selected: filters.department },
            { name: "size", title: "Size", options: plain(options.sizes), selected: filters.size },
            { name: "colour", title: "Colour", options: plain(options.colours), selected: filters.colour },
            { name: "condition", title: "Condition", options: toOptions(Object.fromEntries(Object.entries(conditions).map(([k, v]) => [k, v.label]))), selected: filters.condition },
          ]}
        />
        <div className="min-w-0">
          <div className="mx-auto flex max-w-[87.5rem] flex-wrap items-center justify-between gap-3 px-5 pt-4 lg:pt-0">
            <p role="status">{total} {total === 1 ? "piece" : "pieces"}{count || filters.q ? <> <Link className="link ml-2" href={path}>Clear all</Link></> : null}</p>
            <SortSelect sorts={toOptions(sorts)} value={filters.sort} path={path} />
          </div>
          {items.length ? <ProductGrid products={items} priority={4} /> : (
            <div className="wrap py-8"><div className="panel p-10 text-center"><p className="text-lg font-bold">Nothing matches that yet</p><p className="mt-2">Try fewer filters or another word. New pieces are added often.</p><Link href={path} className="btn btn-line mt-5">Clear all</Link></div></div>
          )}
          {pages > 1 ? (
            <nav aria-label="Pages" className="wrap flex items-center justify-center gap-5 py-6">
              {filters.page > 1 ? <Link className="btn btn-line" rel="prev" href={pageHref(filters.page - 1)}>Previous</Link> : null}
              <span>Page {filters.page} of {pages}</span>
              {filters.page < pages ? <Link className="btn btn-line" rel="next" href={pageHref(filters.page + 1)}>Next</Link> : null}
            </nav>
          ) : null}
        </div>
      </div>
      <div className="h-12" />
    </>
  );
}
