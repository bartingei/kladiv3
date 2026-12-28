import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { shop } from "@/config/shop";
import "./globals.css";

const figtree = localFont({ src: "./fonts/figtree.woff2", weight: "300 900", variable: "--font-figtree", display: "swap" });

export const metadata: Metadata = {
  metadataBase: new URL(shop.url),
  title: { default: `${shop.name}: pre-loved clothes, shoes and bags in Kenya`, template: `%s | ${shop.name}` },
  description: shop.description,
  openGraph: { siteName: shop.name, type: "website", locale: "en_KE", images: ["/images/share.jpg"] },
  robots: shop.isTest ? { index: false, follow: false } : undefined,
  twitter: { card: "summary_large_image" },
};
export const viewport: Viewport = { themeColor: "#333333" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-KE" className={figtree.variable}>
      <body>{children}</body>
    </html>
  );
}
