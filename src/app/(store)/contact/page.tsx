import type { Metadata } from "next";
import { sendMessage } from "@/actions/customer";
import { ActionForm, Field } from "@/components/form";
import { shop } from "@/config/shop";
import { whatsappLink } from "@/lib/whatsapp";

export const metadata: Metadata = { title: "Contact us", description: `Send ${shop.name} a message about an order, delivery, a return or a piece in the shop.`, alternates: { canonical: "/contact" } };
const subjects = ["My order", "Delivery", "Returns and exchanges", "Payment", "A piece in the shop", "Selling or working together", "Something else"];

export default function ContactPage() {
  const chat = whatsappLink(`Hello ${shop.name}, I have a question.`);
  return (
    <div className="bg-ground"><div className="wrap max-w-xl py-16">
      <h1 className="text-center text-2xl">We will be glad to hear from you</h1>
      {chat ? <p className="mt-3 text-center">The quickest way is <a className="link" href={chat} target="_blank" rel="noopener">WhatsApp</a>. Or send a message here and we will reply by email.</p> : null}
      <ActionForm action={sendMessage} submit="Send" className="mt-8 grid gap-5 rounded-lg bg-white p-8 shadow-[0_8px_20px_rgba(0,0,0,.2)]" buttonClass="btn btn-send justify-self-start" resetOnSuccess>
        <Field id="name" label="Name" autoComplete="name" required maxLength={100} />
        <Field id="email" label="Email" type="email" autoComplete="email" required />
        <label className="label">Subject<select name="subject" required defaultValue="" className="field mt-1"><option value="" disabled>Choose</option>{subjects.map((s) => <option key={s}>{s}</option>)}</select></label>
        <label className="label">Message<textarea name="body" required minLength={5} maxLength={4000} className="field mt-1" /></label>
      </ActionForm>
    </div></div>
  );
}
