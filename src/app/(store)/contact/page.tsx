import type { Metadata } from "next";
import { sendMessage } from "@/actions/customer";
import { ActionForm, Field } from "@/components/form";
import { ReturnIcon, SendIcon, TruckIcon, WhatsAppIcon } from "@/components/icons";
import { Photo } from "@/components/photo";
import { samples, shop } from "@/config/shop";
import { whatsappLink } from "@/lib/whatsapp";

export const metadata: Metadata = { title: "Contact us", description: `Send ${shop.name} a message about an order, delivery, a return or a piece in the shop.`, alternates: { canonical: "/contact" } };
const subjects = ["My order", "Delivery", "Returns and exchanges", "Payment", "A piece in the shop", "Selling or working together", "Something else"];

const sampleNames = ["WhatsApp", "Facebook", "Instagram", "X", "YouTube", "LinkedIn", "TikTok"];

export default async function ContactPage({ searchParams }: { searchParams: Promise<{ sample?: string }> }) {
  const { sample } = await searchParams;
  const missing = samples && sampleNames.find((name) => name === sample);
  const chat = whatsappLink(`Hello ${shop.name}, I have a question.`);
  const ways = [
    ...(chat ? [{ title: "Chat on WhatsApp", note: "The quickest way to ask about a piece.", href: chat, icon: <WhatsAppIcon /> }] : []),
    { title: "Track an order", note: "See where your order is now.", href: "/track", icon: <TruckIcon /> },
    { title: "Delivery and returns", note: "Fees, times and how to send a piece back.", href: "/help", icon: <ReturnIcon /> },
  ];
  return (
    <section className="photo-band text-white">
      <Photo name="store" first />
      <div className="wrap grid gap-x-14 gap-y-6 py-10 lg:grid-cols-2 lg:grid-rows-[auto_1fr] lg:py-16">
        <div>
          <h1 className="photo-title">We will be glad to hear from you</h1>
          <p className="mt-4 max-w-md text-lg">Ask us about an order, a delivery, a return or a piece you like. We reply by email.</p>
        </div>
        <div className="sheet rounded-lg bg-ground p-5 text-ink shadow-float sm:p-8 lg:col-start-2 lg:row-span-2 lg:row-start-1">
          <h2 className="text-gold-dark">Send a message</h2>
          {missing ? <p className="mt-3 rounded-md border border-gold-dark p-3"><strong>The {missing} link is only a sample.</strong> The real one goes here when it is ready. You can send a message below.</p> : null}
          <ActionForm action={sendMessage} submit={<><SendIcon /> Send message</>} className="mt-5 grid gap-4" buttonClass="btn btn-buy w-full" resetOnSuccess>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field id="name" label="Name" autoComplete="name" required maxLength={100} />
              <Field id="email" label="Email" type="email" autoComplete="email" required />
            </div>
            <label className="label mb-0!">Subject<select name="subject" required defaultValue="" className="field mt-1"><option value="" disabled>Choose</option>{subjects.map((s) => <option key={s}>{s}</option>)}</select></label>
            <label className="label mb-0!">Message<textarea name="body" required minLength={5} maxLength={4000} className="field mt-1" /></label>
          </ActionForm>
        </div>
        <ul className="grid content-start gap-3 lg:max-w-md">
          {ways.map(({ title, note, href, icon }) => (
            <li key={title}>
              <a href={href} {...(href.startsWith("http") ? { target: "_blank", rel: "noopener" } : {})} className="glass-clear flex min-h-11 items-center gap-4 rounded-md p-3 transition-colors hover:border-gold">
                <span className="grid size-11 shrink-0 place-items-center rounded-full bg-gold text-xl text-ink">{icon}</span>
                <span><strong className="block">{title}</strong><span className="text-sm">{note}</span></span>
              </a>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
