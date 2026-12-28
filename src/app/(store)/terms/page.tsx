import type { Metadata } from "next";
import Link from "next/link";
import { shop } from "@/config/shop";

export const metadata: Metadata = { title: "Terms", alternates: { canonical: "/terms" } };

export default function TermsPage() {
  return (
    <div className="wrap py-10">
      <div className="prose">
        <h1 className="page-title">Terms</h1>
        <p className="mt-4">These terms apply when you buy from {shop.name} on this site.</p>
        <h2>The pieces</h2>
        <p>Most pieces are second-hand. Each page gives the size, the condition and photos. Colours can look a little different on a screen.</p>
        <h2>Orders and prices</h2>
        <p>Prices are in Kenya shillings. The delivery fee is shown before you pay. An order is accepted when your payment arrives. If a piece turns out not to be available after you paid, we refund you.</p>
        <h2>Discount codes</h2>
        <p>One code can be used per order. Codes can have a minimum spend, an end date or a limited number of uses.</p>
        <h2>Reviews and comments</h2>
        <p>Anyone with an account can review a piece or comment on it. Reviews from people who bought the piece here say so. We check reviews and comments before they show, and leave out those that are abusive or that share private details.</p>
        <h2>Returns</h2>
        <p>See <Link className="link" href="/help">Delivery, payment and returns</Link>. Nothing here takes away rights you have under Kenyan consumer law.</p>
      </div>
    </div>
  );
}
