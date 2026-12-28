import { sortSizes, type ProductCard } from "@/lib/catalogue";
import { getCart } from "@/lib/cart";
import { getWishedIds } from "@/lib/wishlist";
import { Card } from "./card";

export async function ProductGrid({ products, priority = 0, row = false }: { products: ProductCard[]; priority?: number; row?: boolean }) {
  const [wished, cart] = await Promise.all([getWishedIds(), getCart()]);
  return (
    <ul className={`mx-auto max-w-[87.5rem] ${row ? "flex gap-6 p-5 snap-x scroll-px-5 overflow-x-auto pb-8 [scrollbar-width:none]" : "grid grid-cols-2 gap-3.5 p-3.5 sm:grid-cols-[repeat(auto-fill,minmax(220px,1fr))] sm:gap-6 sm:p-5"}`}>
      {products.map((p, i) => (
        <Card key={p.id} product={{ ...p, sizes: sortSizes(p.sizes) }} wished={wished.has(p.id)} eager={i < priority} row={row}
          lines={cart.items.filter((l) => l.productId === p.id).map(({ variantId, quantity, stock, size, colour }) => ({ variantId, quantity, stock, size, colour }))} />
      ))}
    </ul>
  );
}
