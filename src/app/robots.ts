import type { MetadataRoute } from "next";
import { shop } from "@/config/shop";

export const dynamic = "force-dynamic";

export default function robots(): MetadataRoute.Robots {
  // Test and preview copies of the site should not end up in search results.
  if (shop.isTest || (process.env.VERCEL_ENV && process.env.VERCEL_ENV !== "production")) return { rules: { userAgent: "*", disallow: "/" } };
  return { rules: { userAgent: "*", disallow: ["/admin", "/api/", "/account", "/cart", "/checkout", "/orders/", "/auth/"] }, sitemap: `${shop.url}/sitemap.xml` };
}
