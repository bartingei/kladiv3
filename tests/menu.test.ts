import { expect, it, vi } from "vitest";
import { buildMenu } from "@/lib/menu";

vi.mock("next/cache", () => ({ unstable_cache: (fn: unknown) => fn }));

const piece = (name: string, category: string, department: "women" | "men" | "kids" | "unisex", size: string, colour = "") => ({ name, slug: name.toLowerCase(), category, categoryName: category.toUpperCase(), department, size, colour });

it("builds the header lists from what is in stock", () => {
  const menu = buildMenu([piece("Coat", "jackets", "men", "L", "Navy"), piece("Coat", "jackets", "men", "M", "Navy"), piece("Boots", "shoes", "kids", "30"), piece("Cap", "bags", "unisex", "One size", "Red")]);
  expect(menu.map((g) => g.id)).toEqual(["women", "men", "kids", "jackets", "shoes", "bags"]);
  const men = menu[1];
  expect(men.href).toBe("/shop?department=men");
  expect(men.sections[0].links).toEqual([{ label: "JACKETS", href: "/shop/jackets?department=men" }, { label: "BAGS", href: "/shop/bags?department=men" }]);
  expect(men.sections[1].links.map((l) => l.label)).toEqual(["M", "L", "One size"]);
  expect(men.sections.at(-1)!.links).toEqual([{ label: "Coat", href: "/product/coat" }, { label: "Cap", href: "/product/cap" }]);
  expect(menu[2].sections[0].links.map((l) => l.label)).toEqual(["SHOES"]);
  expect(menu[4].sections.map((s) => s.title)).toEqual(["Shop for", "Size", "Newest pieces"]);
});
