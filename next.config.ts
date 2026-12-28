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
  },
  experimental: { serverActions: { bodySizeLimit: "4mb" } },
  /** Vercel gives the site more than one address. Google sign-in only works on the one in SITE_URL, so pages on the other one lead there. */
  async redirects() {
    const site = process.env.SITE_URL?.replace(/\/$/, "");
    const other = process.env.VERCEL_PROJECT_PRODUCTION_URL;
    if (process.env.VERCEL_ENV !== "production" || !site || !other || new URL(site).host === other) return [];
    return [{ source: "/:path((?!api/).*)", has: [{ type: "host", value: other.replaceAll(".", "\\.") }], destination: `${site}/:path`, permanent: false }];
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
    ];
  },
};

export default config;
