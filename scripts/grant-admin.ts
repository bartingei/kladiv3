import { eq } from "drizzle-orm";
import { db, pool } from "../src/db";
import { auditLog, user } from "../src/db/schema";

/** Usage: npm run admin:grant -- someone@example.com        (add --remove to take access away) */
async function main() {
  const email = process.argv.slice(2).find((a) => a.includes("@"))?.toLowerCase();
  const role = process.argv.includes("--remove") ? "customer" : "admin";
  if (!email) throw new Error("Give the email of an existing account.");
  const [row] = await db.update(user).set({ role }).where(eq(user.email, email)).returning();
  if (!row) throw new Error(`There is no account for ${email}. Sign up on the site first.`);
  await db.insert(auditLog).values({ userId: row.id, action: `Role set to ${role} from the command line` });
  console.log(`${email} is now: ${role}`);
  if (role === "admin" && !row.emailVerified) console.warn("This address has not been confirmed yet. Make sure the account really belongs to that person.");
}

main().catch((e) => { console.error(e.message); process.exitCode = 1; }).finally(() => pool.end());
