import { and, eq, inArray, ne } from "drizzle-orm";
import { db, pool } from "../src/db";
import { auditLog, user } from "../src/db/schema";

/** Runs before each release. The build log can be read by others, so it does not name anyone. */
async function grantFromSettings() {
  const emails = (process.env.ADMIN_EMAILS ?? "").toLowerCase().split(",").map((e) => e.trim()).filter(Boolean);
  if (!emails.length) return;
  // Only confirmed addresses: anyone can sign up with an address that is not theirs.
  const rows = await db.update(user).set({ role: "admin" }).where(and(inArray(user.email, emails), eq(user.emailVerified, true), ne(user.role, "admin"))).returning({ id: user.id });
  for (const row of rows) await db.insert(auditLog).values({ userId: row.id, action: "Role set to admin from the site settings" });
  console.log(`New admins from the site settings: ${rows.length}`);
}

/** Usage: npm run admin:grant -- someone@example.com        (add --remove to take access away) */
async function main() {
  if (process.argv.includes("--from-settings")) return grantFromSettings();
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
