import type { NextConfig } from "next";

const isDev = process.env.NODE_ENV !== "production";

const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https:",
  "font-src 'self'",
  `connect-src 'self'${isDev ? " ws:" : ""}`,
  "form-action 'self' https://checkout.paystack.com https://accounts.google.com",
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "object-src 'none'",
].join("; ");

const config: NextConfig = {
  poweredByHeader: false,
  turbopack: { root: __dirname },
  images: {
    localPatterns: [{ pathname: "/images/**" }, { pathname: "/media/**" }],
    formats: ["image/avif", "image/webp"],
    // Photos never change under the same address, so a resized copy is kept for a month.
    minimumCacheTTL: 60 * 60 * 24 * 31,
  },
  experimental: { serverActions: { bodySizeLimit: "4mb" } },
  /** Vercel gives the site more than one address. Google sign-in only works on the one in SITE_URL, so pages on the others lead there. */
  async redirects() {
    const site = process.env.SITE_URL?.replace(/\/$/, "");
    if (process.env.VERCEL_ENV !== "production" || !site) return [];
    return [{ source: "/:path((?!api/).*)", missing: [{ type: "host", value: new URL(site).host.replaceAll(".", "\\.") }], destination: `${site}/:path`, permanent: false }];
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "Content-Security-Policy", value: csp },
          { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(self)" },
        ],
      },
      { source: "/images/:path*", headers: [{ key: "Cache-Control", value: "public, max-age=604800, stale-while-revalidate=2592000" }] },
    ];
  },
};

export default config;
