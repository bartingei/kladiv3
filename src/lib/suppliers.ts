import { sql } from "drizzle-orm";
import { db } from "@/db";
import { orderItems, orders, products, purchases, suppliers, variants } from "@/db/schema";
import { isSale, itemProfit, itemSales } from "./analytics";

export type SupplierRow = {
  id: number; name: string; phone: string; place: string; notes: string; active: boolean;
  bought: number; owed: number; products: number; inStock: number; sold: number; sales: number; profit: number | null; noCost: number; estimated: number;
};

/** Each supplier with what was bought there and how their pieces sell. Sales count for the supplier the product has now. */
export async function supplierReport(id?: number) {
  const { rows } = await db.execute(sql`
    select s.id, s.name, s.phone, s.place, s.notes, s.active,
      coalesce(b.bought, 0)::int as bought, coalesce(b.owed, 0)::int as owed, coalesce(p.products, 0)::int as products, coalesce(p.stock, 0)::int as "inStock",
      coalesce(i.sold, 0)::int as sold, coalesce(i.sales, 0)::int as sales, i.profit::int as profit, coalesce(i."noCost", 0)::int as "noCost", coalesce(i.estimated, 0)::int as estimated
    from ${suppliers} s
    left join (select supplier_id, sum(amount) as bought, sum(amount - paid) as owed from ${purchases} group by 1) b on b.supplier_id = s.id
    left join (
      select p.supplier_id, count(distinct p.id) as products, sum(v.stock) as stock
      from ${products} p left join ${variants} v on v.product_id = p.id and not v.archived where p.supplier_id is not null group by 1
    ) p on p.supplier_id = s.id
    left join (
      select p.supplier_id, sum(i.quantity) as sold, sum(${itemSales}) as sales, sum(${itemProfit}) as profit,
        sum(i.quantity) filter (where i.cost is null) as "noCost", sum(i.quantity) filter (where i.cost_estimated and i.cost is not null) as estimated
      from ${orderItems} i join ${orders} o on o.id = i.order_id join ${products} p on p.id = i.product_id
      where ${isSale} and p.supplier_id is not null group by 1
    ) i on i.supplier_id = s.id
    ${id === undefined ? sql`` : sql`where s.id = ${id}`}
    order by s.active desc, lower(s.name), s.id`);
  return rows as SupplierRow[];
}
