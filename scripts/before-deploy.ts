import { execSync } from "node:child_process";

/** Runs before a build on Vercel. Only the live site has a database there, so other copies skip this. */
if (process.env.VERCEL_ENV === "production") {
  execSync("npm run db:migrate", { stdio: "inherit" });
  // Fills an empty shop with the sample catalogue. Turn it off once there are real products.
  if (process.env.SEED_SAMPLE_DATA === "true") execSync("npm run db:seed", { stdio: "inherit" });
  if (process.env.ADMIN_EMAILS) execSync("npm run admin:grant -- --from-settings", { stdio: "inherit" });
}
