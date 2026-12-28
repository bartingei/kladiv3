import type { Metadata } from "next";
import { trackOrder } from "@/actions/customer";
import { ActionForm, Field } from "@/components/form";

export const metadata: Metadata = { title: "Track an order", description: "See where your order is with your order or tracking number and phone or email.", alternates: { canonical: "/track" } };

export default function TrackPage() {
  return (
    <div className="wrap max-w-xl py-11">
      <h1 className="page-title">Track an order</h1>
      <ActionForm action={trackOrder} submit="Find my order" className="panel grid gap-4">
        <Field id="number" label="Order number or tracking number" placeholder="K00012" required hint="The order number is in your confirmation email. You get the tracking number when the order is sent." />
        <Field id="contact" label="Phone or email used for the order" required />
      </ActionForm>
    </div>
  );
}
