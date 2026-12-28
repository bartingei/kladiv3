import type { Metadata, Viewport } from "next";
import { shop } from "@/config/shop";
import "./globals.css";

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
    <html lang="en-KE">
      <body>{children}</body>
    </html>
  );
}
