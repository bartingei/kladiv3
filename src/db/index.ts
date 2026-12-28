import { drizzle, type NodePgDatabase } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "./schema";
import { supabaseCa } from "./supabase-ca";

const globalForDb = globalThis as unknown as { pool?: Pool };

// No connection is opened until the first query, so a build works without a database.
export const pool =
  globalForDb.pool ?? new Pool({
    connectionString: process.env.DATABASE_URL, max: Number(process.env.DATABASE_POOL_MAX ?? 5),
    ssl: /@[^/]*\.supabase\.com[:/]/.test(process.env.DATABASE_URL ?? "") ? { ca: supabaseCa } : undefined,
  });
if (process.env.NODE_ENV !== "production") globalForDb.pool = pool;

export const db = drizzle(pool, { schema });
export type Db = NodePgDatabase<typeof schema>;
/** Either the database or an open transaction. */
export type Tx = Db | Parameters<Parameters<Db["transaction"]>[0]>[0];
