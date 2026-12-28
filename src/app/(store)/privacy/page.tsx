import type { Metadata } from "next";
import Link from "next/link";
import { shop } from "@/config/shop";

export const metadata: Metadata = { title: "Privacy notice", alternates: { canonical: "/privacy" } };

export default function PrivacyPage() {
  return (
    <div className="wrap py-10">
      <div className="prose">
        <h1 className="page-title">Privacy notice</h1>
        <h2>What {shop.name} keeps, and why</h2>
        <ul>
          <li><strong>Orders</strong>: your name, phone, email, address and what you bought, so we can deliver it and answer questions.</li>
          <li><strong>Accounts</strong>: your name, email, wish list, and a scrambled form of your password that we cannot read. We also keep the internet address and browser of each sign-in, for security.</li>
          <li><strong>Newsletter</strong>: your email, once you confirm it. Every email has a link to stop.</li>
          <li><strong>Messages, reviews and comments</strong>: what you write. Reviews and comments show your first name, and reviews say if you bought the piece. Only the shop sees how you rate an order.</li>
        </ul>
        <h2>Who else is involved</h2>
        <p>Paystack handles M-Pesa and card payments, and gets your email address and, for M-Pesa, the number that pays. Safaricom handles the M-Pesa side. Resend delivers our emails. Our hosting providers store the data. Riders and couriers get the name, phone, address and any note for a delivery, and we may send these to them on WhatsApp. If you open the pickup map, the map pictures come from OpenStreetMap, which sees your internet address. If you ask the map to show where you are, that stays in your browser. We do not sell your details.</p>
        <h2>Cookies</h2>
        <p>We use cookies to remember your cart, keep you signed in, and remember up to eight pieces you looked at, so the home page can suggest similar ones. There are no advertising cookies.</p>
        <h2>Your choices</h2>
        <p>Under Kenya&apos;s Data Protection Act you can ask to see, correct or delete your details. <Link className="link" href="/contact">Contact us</Link> and we will do it, except for records we must keep by law.</p>
      </div>
    </div>
  );
}
