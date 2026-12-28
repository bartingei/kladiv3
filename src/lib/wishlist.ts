import { eq } from "drizzle-orm";
import { cache } from "react";
import { db } from "@/db";
import { wishlistItems } from "@/db/schema";
import { getUser } from "./session";

export const getWishedIds = cache(async () => {
  const user = await getUser();
  if (!user) return new Set<number>();
  const rows = await db.select({ id: wishlistItems.productId }).from(wishlistItems).where(eq(wishlistItems.userId, user.id));
  return new Set(rows.map((r) => r.id));
});
