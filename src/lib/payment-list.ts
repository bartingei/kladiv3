import { and, desc, eq, gte, ilike, or, sql, type SQL } from "drizzle-orm";
import { shop } from "@/config/shop";
import { db } from "@/db";
import { orders, payments } from "@/db/schema";
import { parseOrderNumber, type paymentNames } from "./format";

export type PaymentFilter = { method?: keyof typeof paymentNames; result?: "succeeded" | "refunded" | "pending" | "failed"; channel?: "online" | "in_person"; days?: number; q?: string };
export const PAYMENTS_PAGE = 50;

/** Every payment attempt, newest first, with the money that came in and went back for the whole filter. */
export async function listPayments(filter: PaymentFilter, page: number) {
  const where: (SQL | undefined)[] = [
    filter.method && eq(payments.provider, filter.method),
    filter.result === "refunded" ? sql`${payments.refundedAt} is not null` : filter.result && eq(payments.status, filter.result),
    filter.channel && eq(orders.channel, filter.channel),
    filter.days ? gte(payments.createdAt, sql`(((now() at time zone ${shop.timeZone})::date - ${filter.days - 1}::int)::timestamp at time zone ${shop.timeZone})`) : undefined,
  ];
  if (filter.q) {
    const like = `%${filter.q.replace(/[\\%_]/g, "\\$&")}%`;
    const number = parseOrderNumber(filter.q);
    where.push(or(ilike(payments.receipt, like), ilike(payments.reference, like), ilike(orders.name, like), number ? eq(orders.number, number) : undefined));
  }
  const sum = (when: SQL) => sql<number>`coalesce(sum(${payments.amount}) filter (where ${payments.status} = 'succeeded' and ${when}), 0)`.mapWith(Number);
  const [list, methods] = await Promise.all([
    db.select({
      id: payments.id, at: payments.createdAt, provider: payments.provider, status: payments.status, amount: payments.amount, receipt: payments.receipt,
      message: payments.message, refundedAt: payments.refundedAt, orderId: orders.id, number: orders.number, name: orders.name, channel: orders.channel, refundDue: orders.refundDue,
    }).from(payments).innerJoin(orders, eq(orders.id, payments.orderId)).where(and(...where))
      .orderBy(desc(payments.createdAt), desc(payments.id)).limit(PAYMENTS_PAGE + 1).offset((page - 1) * PAYMENTS_PAGE),
    db.select({
      provider: payments.provider, received: sum(sql`true`), returned: sum(sql`${payments.refundedAt} is not null`),
      count: sql<number>`count(*) filter (where ${payments.status} = 'succeeded')`.mapWith(Number),
    }).from(payments).innerJoin(orders, eq(orders.id, payments.orderId)).where(and(...where)).groupBy(payments.provider).orderBy(payments.provider),
  ]);
  const total = (key: "received" | "returned" | "count") => methods.reduce((s, m) => s + m[key], 0);
  return {
    list: list.slice(0, PAYMENTS_PAGE), more: list.length > PAYMENTS_PAGE, methods: methods.filter((m) => m.count),
    received: total("received"), returned: total("returned"), count: total("count"),
  };
}
