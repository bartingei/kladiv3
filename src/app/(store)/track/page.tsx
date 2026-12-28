import type { Metadata } from "next";
import { trackOrder } from "@/actions/customer";
import { ActionForm, Field } from "@/components/form";

export const metadata: Metadata = { title: "Track an order", description: "See where your order is with your order number and phone or email.", alternates: { canonical: "/track" } };

export default function TrackPage() {
  return (
    <div className="wrap max-w-xl py-10">
      <h1 className="text-5xl">Track an order</h1>
      <ActionForm action={trackOrder} submit="Find my order" className="panel mt-6 grid gap-4">
        <Field id="number" label="Order number" placeholder="K00012" required hint="It is in your confirmation email." />
        <Field id="contact" label="Phone or email used for the order" required />
      </ActionForm>
    </div>
  );
}
