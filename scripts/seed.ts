/**
 * Fills an empty database with the Kladi 2.0 catalogue. Names, prices and photos come from that site.
 * SAMPLE DATA: sizes, stock counts, conditions and old prices were made up so every feature can be tried.
 */
import { sql } from "drizzle-orm";
import { db, pool } from "../src/db";
import { banners, categories, products, promotions, variants } from "../src/db/schema";
import { slugify } from "../src/lib/format";

/** Photos of single colours, for the pieces that come in several. Some were made from the one photo the old site had. */
const colourPhotos: Record<string, string[]> = {
  "linen-shirt": ["Navy", "White", "Light blue"], joggers: ["Black", "Grey"], "sun-hat": ["Beige", "Grey", "Cream", "Black"], "leather-belt": ["Black", "Brown"], "womens-flats": ["Brown", "Navy", "Black"],
};
const colourImagesOf = (image: string) => Object.fromEntries((colourPhotos[image] ?? []).map((c) => [c, `/images/products/colours/${image}-${slugify(c)}.jpg`]));

const cats = ["Jackets", "Tops", "Trousers", "Dresses and skirts", "Shoes", "Bags and accessories", "Sets"] as const;
type Cat = (typeof cats)[number];
type Dep = "women" | "men" | "kids" | "unisex";
type Row = [name: string, price: number, image: string, cat: Cat, dep: Dep, colours: string, sizes: string, was?: number];

const rows: Row[] = [
  ["Corduroy Sherpa Jacket", 850, "vintage-jacket", "Jackets", "men", "Brown", "M", 1200],
  ["Classic White Sneakers", 1200, "sneakers-white", "Shoes", "unisex", "White", "39,41,42"],
  ["Wave Graphic Hoodie", 950, "graphic-hoodie", "Tops", "unisex", "Beige", "M,L"],
  ["Denim Shorts", 850, "denim-shorts", "Trousers", "men", "Blue", "30,32,34"],
  ["Black T-Shirts (3-Pack)", 899, "black-tshirts", "Tops", "unisex", "Black", "S,M,L,XL"],
  ["Vintage Track Jacket", 799, "track-jacket", "Jackets", "men", "Navy", "L", 1100],
  ["Classic Denim Jacket", 2500, "denim-jacket", "Jackets", "men", "Blue", "M,L"],
  ["Ripped Slim Jeans", 1800, "ripped-jeans", "Trousers", "men", "Grey", "30,32"],
  ["Oversized Hoodie", 1600, "oversized-hoodie", "Tops", "unisex", "White", "L,XL"],
  ["Linen Henley Shirt", 1400, "linen-shirt", "Tops", "men", "Navy,White,Light blue", "M,L"],
  ["Crossbody Bag", 2200, "leather-bag", "Bags and accessories", "unisex", "Black", "One size"],
  ["White Runner Sneakers", 5500, "air-max", "Shoes", "unisex", "White", "40,42,43"],
  ["Spider Crop Top", 900, "crop-top", "Tops", "women", "Black", "S,M"],
  ["Pleated Chino Trousers", 2000, "chino-pants", "Trousers", "men", "Cream", "32,34", 2600],
  ["Classic Bomber Jacket", 3200, "bomber-jacket", "Jackets", "men", "Grey", "M,L,XL"],
  ["Casual Slides", 1100, "slides", "Shoes", "unisex", "Black", "38,40,42,44"],
  ["Cartoon Print T-Shirt", 1000, "printed-tee", "Tops", "unisex", "Navy", "S,M,L"],
  ["Women's Ankle Boots", 3800, "ankle-boots", "Shoes", "women", "Brown", "37,38"],
  ["Men's Joggers", 1700, "joggers", "Trousers", "men", "Black,Grey", "M,L"],
  ["Cotton Baseball Cap", 1500, "sun-hat", "Bags and accessories", "unisex", "Beige,Grey,Cream,Black", "One size"],
  ["Leather Belt", 1200, "leather-belt", "Bags and accessories", "men", "Black,Brown", "One size"],
  ["Men's Formal Shoes", 4500, "formal-shoes", "Shoes", "men", "Black", "41,43"],
  ["Turtleneck Sweater", 2100, "turtleneck", "Tops", "men", "Navy", "M"],
  ["Lightweight Windbreaker", 2400, "windbreaker", "Jackets", "men", "Light blue", "M,L"],
  ["Women's Pleated Skirt", 1600, "pleated-skirt", "Dresses and skirts", "women", "Black", "XS,S,M"],
  ["Cargo Trousers", 2300, "cargo-pants", "Trousers", "men", "Black", "M,L,XL"],
  ["Knit Beanie", 800, "beanie", "Bags and accessories", "unisex", "Green", "One size"],
  ["Checked Flannel Shirt", 1900, "flannel-shirt", "Tops", "men", "Green", "L", 2400],
  ["Tassel Loafers", 3500, "loafers", "Shoes", "men", "Black", "40,42"],
  ["Mint Shirt and Shorts Set", 2700, "athleisure-set", "Sets", "men", "Green", "M,L"],
  ["Hooded Puffer Jacket", 4000, "puffer-jacket", "Jackets", "unisex", "Black", "S,M,L"],
  ["Aviator Sunglasses", 1200, "sunglasses", "Bags and accessories", "unisex", "Black", "One size"],
  ["Women's Chelsea Boots", 3600, "chelsea-boots", "Shoes", "women", "Black", "37,39"],
  ["Black Running Shoes", 2300, "sport-shoes", "Shoes", "men", "Black", "41,42,44"],
  ["Men's Polo Shirt", 1800, "polo-shirt", "Tops", "men", "Navy", "M,L,XL"],
  ["Men's Formal Trousers", 2700, "formal-pants", "Trousers", "men", "Navy", "32,34"],
  ["Women's Block Heels", 3900, "womens-heels", "Shoes", "women", "Black", "37,38,40"],
  ["Tie-Strap Maxi Dress", 3200, "maxi-dress", "Dresses and skirts", "women", "Black", "S,M,L"],
  ["Women's V-Neck Blouse", 2000, "blouse", "Tops", "women", "Blue", "M,L", 2500],
  ["Kids' Sneakers", 1000, "kids-sneakers", "Shoes", "kids", "Grey", "27,29,31"],
  ["Kids' Padded Jacket", 2800, "kids-jacket", "Jackets", "kids", "Orange", "6Y,8Y"],
  ["Wide-Leg Ripped Jeans", 1200, "kids-jeans", "Trousers", "kids", "Blue", "10Y,12Y"],
  ["Back-Print Hoodie", 2000, "unisex-hoodie", "Tops", "unisex", "White", "S,M,L"],
  ["Buckle Sandals", 2199, "unisex-sandals", "Shoes", "unisex", "Black", "39,41"],
  ["Striped Trainers", 2099, "unisex-trainers", "Shoes", "unisex", "White", "40,42"],
  ["Black Sports Cap", 900, "baseball-cap", "Bags and accessories", "unisex", "Black", "One size"],
  ["Women's Moccasin Flats", 2000, "womens-flats", "Shoes", "women", "Brown,Navy,Black", "37,38"],
  ["Daisy Knit Cardigan", 2800, "womens-cardigan", "Tops", "women", "Black", "M"],
  ["Kids' Winter Boots", 2200, "kids-winter-boots", "Shoes", "kids", "Grey", "28,30"],
  ["Men's Wool Coat", 5500, "mens-wool-coat", "Jackets", "men", "Grey", "L", 7000],
  ["Ankle Socks Set", 500, "socks-set", "Bags and accessories", "unisex", "", "One size"],
  ["Athletic Tracksuit", 3400, "athletic-set", "Sets", "men", "Black", "M,L,XL"],
];

async function main() {
  const [{ count }] = await db.select({ count: sql<number>`count(*)`.mapWith(Number) }).from(products);
  if (count) return console.log("There are products already, so nothing was changed.");
  await db.transaction(async (tx) => {
    const catRows = await tx.insert(categories).values(cats.map((name, position) => ({ name, slug: slugify(name), position }))).returning();
    for (const [i, [name, price, image, cat, department, colours, sizes, was]] of rows.entries()) {
      const condition = (["good", "excellent", "good", "excellent", "fair", "new"] as const)[i % 6];
      const [product] = await tx.insert(products).values({
        slug: slugify(name), name, price, compareAtPrice: was ?? null, department, condition,
        categoryId: catRows.find((c) => c.name === cat)!.id,
        images: [`/images/products/${image}.jpg`, ...Object.values(colourImagesOf(image))],
        colourImages: colourImagesOf(image),
        featured: ["graphic-hoodie", "ankle-boots", "track-jacket", "womens-cardigan", "vintage-jacket", "flannel-shirt", "chino-pants", "unisex-trainers"].includes(image),
        createdAt: new Date(Date.now() - i * 3_600_000),
      }).returning();
      const options = colours.split(",").flatMap((colour) => sizes.split(",").map((size) => ({ colour, size })));
      await tx.insert(variants).values(options.map((o, n) => ({
        ...o, productId: product.id, sku: `P${product.id}-${slugify(`${o.size} ${o.colour}`)}`.toUpperCase(),
        // Mostly single pieces, as in a real thrift shop, with a few that have already gone.
        stock: options.length > 1 && (i + n) % 7 === 0 ? 0 : 1 + ((i * 3 + n) % 3),
      })));
    }
    await tx.insert(promotions).values([
      { code: "KARIBU10", type: "percent", value: 10, minSubtotal: 1000 },
      { code: "FREEDEL", type: "free_delivery", minSubtotal: 5000 },
    ]);
    await tx.insert(banners).values([
      { kind: "bar", title: "10% off orders over Ksh. 1,000 with code KARIBU10", linkLabel: "Shop new in", linkHref: "/shop" },
      { kind: "popup", title: "Hear about new pieces first", body: "Most pieces are one of a kind. Get an email when new ones go up.", collectEmail: true },
    ]);
  });
  console.log(`Added ${rows.length} products.`);
}

main().catch((e) => { console.error(e); process.exitCode = 1; }).finally(() => pool.end());
