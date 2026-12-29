import { desc, sql } from "drizzle-orm";
import { db } from "@/db";
import { expenses } from "@/db/schema";
import type { Range } from "./analytics";
import { shop } from "@/config/shop";

/** The order decides the colour on the chart, so new ones go before "other". */
export const expenseCategories = {
  rent: "Rent", wages: "Wages", transport: "Transport", packaging: "Packaging", power: "Electricity and water", phone: "Phone and internet",
  advertising: "Advertising", fees: "Licences and fees", repairs: "Repairs and cleaning", other: "Other",
} as const;
export type ExpenseCategory = keyof typeof expenseCategories;

const inRange = (range: Range) => sql`${expenses.spentOn} > (now() at time zone ${shop.timeZone})::date - ${Number(range)}::int`;
const sum = sql<number>`coalesce(sum(${expenses.amount}), 0)::int`;

export const expenseTotal = async (range: Range) => (await db.select({ total: sum }).from(expenses).where(inRange(range)))[0].total;

const SHOWN = 200;
export async function expenseReport(range: Range) {
  const [groups, list] = await Promise.all([
    db.select({ category: expenses.category, total: sum }).from(expenses).where(inRange(range)).groupBy(expenses.category),
    db.select().from(expenses).where(inRange(range)).orderBy(desc(expenses.spentOn), desc(expenses.id)).limit(SHOWN + 1),
  ]);
  return {
    total: groups.reduce((s, g) => s + g.total, 0), list: list.slice(0, SHOWN), more: list.length > SHOWN,
    byCategory: (Object.keys(expenseCategories) as ExpenseCategory[]).map((id, i) => ({ slot: i + 1, name: expenseCategories[id], total: groups.find((g) => g.category === id)?.total ?? 0 })),
  };
}
