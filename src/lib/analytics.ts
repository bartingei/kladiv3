import { sql } from "drizzle-orm";
import { cache } from "react";
import { shop } from "@/config/shop";
import { db } from "@/db";
import type { paymentNames } from "./format";
import { comments, orderItems, orders, payments, products, promotions, reviews, messages, subscribers, variants } from "@/db/schema";

export const ranges = { "7": "7 days", "30": "30 days", "90": "90 days", "365": "1 year" } as const;
export type Range = keyof typeof ranges;
export const readRange = (days: string | undefined): Range => (days && Object.hasOwn(ranges, days) ? (days as Range) : "30");

export type Day = { day: string; revenue: number; orders: number; profit: number; pieces: number; inPerson: number };
/** How many categories have a colour of their own on the charts. The rest are shown together. */
const CATEGORY_COLOURS = 7;

/** Sales count from the day the money arrived, in Nairobi time. Cancelled orders are left out. */
export const isSale = sql`o.paid_at is not null and o.status <> 'cancelled'`;
/** What one line of an order brought in, with its share of the order's discount taken off. Delivery fees are not part of it. */
export const itemSales = sql`(i.quantity * i.price * (1 - o.discount::numeric / greatest(o.subtotal, 1)))`;
/** Null while the buying cost is not known, so that sums leave the line out instead of counting it as pure profit. */
export const itemProfit = sql`(${itemSales} - i.quantity * i.cost)`;
const rows = async <T>(query: ReturnType<typeof sql>) => (await db.execute(query)).rows as T[];

export async function salesReport(range: Range) {
  const days = Number(range);
  const tz = shop.timeZone;
  const today = sql`(now() at time zone ${tz})::date`;
  const from = sql`((${today} - ${days - 1}::int)::timestamp at time zone ${tz})`;
  const before = sql`((${today} - ${2 * days - 1}::int)::timestamp at time zone ${tz})`;
  type Sum = { revenue: number; orders: number; pieces: number; profit: number; noCost: number; estimated: number; inPerson: number; inPersonOrders: number };
  const total = (a: ReturnType<typeof sql>, b: ReturnType<typeof sql>) => rows<Sum>(sql`
    select coalesce(sum(o.total), 0)::int as revenue, count(*)::int as orders,
      coalesce(sum((select sum(i.quantity) from ${orderItems} i where i.order_id = o.id)), 0)::int as pieces,
      coalesce(sum((select sum(${itemProfit}) from ${orderItems} i where i.order_id = o.id)), 0)::int as profit,
      coalesce(sum((select sum(i.quantity) from ${orderItems} i where i.order_id = o.id and i.cost is null)), 0)::int as "noCost",
      coalesce(sum((select sum(i.quantity) from ${orderItems} i where i.order_id = o.id and i.cost_estimated)), 0)::int as estimated,
      coalesce(sum(o.total) filter (where o.channel = 'in_person'), 0)::int as "inPerson",
      count(*) filter (where o.channel = 'in_person')::int as "inPersonOrders"
    from ${orders} o where ${isSale} and o.paid_at >= ${a} and o.paid_at < ${b}`);
  const [[now], [previous], byDay, top, byCategory, byMethod, codes, [funnel], times, [stock]] = await Promise.all([
    total(from, sql`now() + interval '1 minute'`),
    total(before, from),
    rows<Day>(sql`
      select to_char(d, 'YYYY-MM-DD') as day, coalesce(sum(o.total), 0)::int as revenue, count(o.id)::int as orders,
        coalesce(sum(l.profit), 0)::int as profit, coalesce(sum(l.pieces), 0)::int as pieces, coalesce(sum(o.total) filter (where o.channel = 'in_person'), 0)::int as "inPerson"
      from generate_series((${today} - ${days - 1}::int)::timestamp, ${today}::timestamp, interval '1 day') d
      left join ${orders} o on ${isSale} and (o.paid_at at time zone ${tz})::date = d::date
      left join lateral (select sum(${itemProfit}) as profit, sum(i.quantity) as pieces from ${orderItems} i where i.order_id = o.id) l on true
      group by d order by d`),
    rows<{ name: string; image: string | null; pieces: number; sales: number; profit: number | null; noCost: number }>(sql`
      select max(i.name) as name, max(i.image) as image, sum(i.quantity)::int as pieces, sum(${itemSales})::int as sales, sum(${itemProfit})::int as profit,
        coalesce(sum(i.quantity) filter (where i.cost is null), 0)::int as "noCost"
      from ${orderItems} i join ${orders} o on o.id = i.order_id where ${isSale} and o.paid_at >= ${from}
      group by i.product_id, case when i.product_id is null then i.name end order by sales desc limit 6`),
    rows<{ slot: number | null; name: string; sales: number }>(sql`
      with places as (select id, name, row_number() over (order by position, id)::int as slot from categories)
      select case when c.slot <= ${CATEGORY_COLOURS} then c.slot end as slot, max(case when c.slot <= ${CATEGORY_COLOURS} then c.name else 'Other' end) as name, sum(${itemSales})::int as sales
      from ${orderItems} i join ${orders} o on o.id = i.order_id left join ${products} p on p.id = i.product_id left join places c on c.id = p.category_id
      where ${isSale} and o.paid_at >= ${from} group by 1 order by 1 nulls last`),
    rows<{ provider: keyof typeof paymentNames; orders: number; revenue: number }>(sql`
      select y.provider, count(distinct o.id)::int as orders, sum(y.amount)::int as revenue
      from ${payments} y join ${orders} o on o.id = y.order_id where ${isSale} and y.status = 'succeeded' and y.refunded_at is null and o.paid_at >= ${from} group by 1 order by 3 desc`),
    rows<{ code: string; orders: number; discount: number }>(sql`
      select o.promo_code as code, count(*)::int as orders, sum(o.discount)::int as discount
      from ${orders} o where ${isSale} and o.promo_code is not null and o.paid_at >= ${from} group by 1 order by 2 desc limit 5`),
    rows<{ placed: number; paid: number; sent: number; delivered: number }>(sql`
      select count(*)::int as placed, count(*) filter (where o.paid_at is not null)::int as paid,
        count(*) filter (where o.status in ('shipped', 'delivered'))::int as sent, count(*) filter (where o.status = 'delivered')::int as delivered from ${orders} o where o.channel = 'online' and o.created_at >= ${from}`),
    // Weekday 1 is Monday. The day is cut into blocks of three hours.
    rows<{ weekday: number; block: number; orders: number }>(sql`
      select extract(isodow from o.paid_at at time zone ${tz})::int as weekday, floor(extract(hour from o.paid_at at time zone ${tz}) / 3)::int as block, count(*)::int as orders
      from ${orders} o where ${isSale} and o.paid_at >= ${from} group by 1, 2`),
    rows<{ fine: number; low: number; out: number }>(sql`
      select count(*) filter (where v.stock > ${shop.lowStock})::int as fine, count(*) filter (where v.stock between 1 and ${shop.lowStock})::int as low, count(*) filter (where v.stock = 0)::int as out
      from ${variants} v join ${products} p on p.id = v.product_id where p.active and not v.archived`),
  ]);
  return { now, previous, byDay, top, byCategory, byMethod, codes, funnel, times, stock };
}

const PROFIT_ROWS = 200;

/** Profit on pieces: what they sold for, after discounts, less what they cost to buy. */
export async function profitReport(range: Range) {
  const from = sql`(((now() at time zone ${shop.timeZone})::date - ${Number(range) - 1}::int)::timestamp at time zone ${shop.timeZone})`;
  const sold = sql`from ${orderItems} i join ${orders} o on o.id = i.order_id where ${isSale} and o.paid_at >= ${from}`;
  type Row = { productId: number | null; name: string; pieces: number; sales: number; noCost: number; estimated: number; cost: number | null; profit: number | null; knownSales: number };
  const sums = sql`sum(i.quantity)::int as pieces, coalesce(sum(${itemSales}), 0)::int as sales, coalesce(sum(i.quantity) filter (where i.cost is null), 0)::int as "noCost",
    coalesce(sum(i.quantity) filter (where i.cost_estimated and i.cost is not null), 0)::int as estimated, sum(i.quantity * i.cost)::int as cost, sum(${itemProfit})::int as profit, coalesce(sum(${itemSales}) filter (where i.cost is not null), 0)::int as "knownSales"`;
  const [[total], list, [stock], [guesses]] = await Promise.all([
    rows<Omit<Row, "productId" | "name" | "pieces"> & { pieces: number | null }>(sql`select ${sums} ${sold}`),
    rows<Row>(sql`select i.product_id as "productId", max(i.name) as name, ${sums} ${sold}
      group by i.product_id, case when i.product_id is null then i.name end order by profit desc nulls last, sales desc limit ${PROFIT_ROWS + 1}`),
    rows<{ pieces: number; noCost: number; cost: number; price: number }>(sql`
      select coalesce(sum(v.stock), 0)::int as pieces, coalesce(sum(v.stock) filter (where p.cost is null), 0)::int as "noCost",
        coalesce(sum(v.stock * p.cost), 0)::int as cost, coalesce(sum(v.stock * p.price) filter (where p.cost is not null), 0)::int as price
      from ${variants} v join ${products} p on p.id = v.product_id where not v.archived and v.stock > 0`),
    rows<{ count: number }>(sql`select count(*)::int as count from ${products} where cost_estimated`),
  ]);
  return { total, estimatedProducts: guesses.count, list: list.slice(0, PROFIT_ROWS), more: list.length > PROFIT_ROWS, stock };
}

/** Counts that need someone to act, shown on the dashboard and next to the menu. */
export const todo = cache(async () => {
  const [row] = await rows<Record<"toPack" | "toShip" | "refunds" | "reviews" | "comments" | "messages" | "low" | "subscribers" | "codes", number>>(sql`select
    (select count(*) from ${orders} where status = 'paid')::int as "toPack",
    (select count(*) from ${orders} where status = 'packed')::int as "toShip",
    (select count(*) from ${orders} where refund_due)::int as refunds,
    (select count(*) from ${reviews} where status = 'pending')::int as reviews,
    (select count(*) from ${comments} where status = 'pending')::int as comments,
    (select count(*) from ${messages} where not handled)::int as messages,
    (select count(*) from ${variants} v join ${products} p on p.id = v.product_id where p.active and not v.archived and v.stock <= ${shop.lowStock})::int as low,
    (select count(*) from ${subscribers} where confirmed_at is not null and unsubscribed_at is null)::int as subscribers,
    (select count(*) from ${promotions} where active)::int as codes`);
  return row;
});
