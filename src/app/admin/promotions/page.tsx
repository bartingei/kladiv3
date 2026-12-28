import { desc } from "drizzle-orm";
import type { Metadata } from "next";
import { saveBanner, savePromotion, setActive } from "@/actions/admin";
import { ActionForm, Field } from "@/components/form";
import { db } from "@/db";
import { banners, promotions } from "@/db/schema";
import { formatDate, money } from "@/lib/format";
import { requireAdmin } from "@/lib/session";

export const metadata: Metadata = { title: "Promotions" };

const Dates = ({ prefix }: { prefix: string }) => (
  <>
    <label className="label">Starts (optional)<input type="datetime-local" name="startsAt" id={`${prefix}-starts`} className="field mt-1" /></label>
    <label className="label">Ends (optional)<input type="datetime-local" name="endsAt" id={`${prefix}-ends`} className="field mt-1" /></label>
  </>
);
const period = (r: { startsAt: Date | null; endsAt: Date | null }) => [r.startsAt && `from ${formatDate(r.startsAt, true)}`, r.endsAt && `until ${formatDate(r.endsAt, true)}`].filter(Boolean).join(" ") || "Always";
const Toggle = ({ kind, id, active }: { kind: "promotion" | "banner"; id: number; active: boolean }) => <form action={setActive.bind(null, kind, id, !active)}><button className="link min-h-11">{active ? "Turn off" : "Turn on"}</button></form>;

export default async function PromotionsPage() {
  await requireAdmin();
  const [codes, notes] = await Promise.all([db.select().from(promotions).orderBy(desc(promotions.id)), db.select().from(banners).orderBy(desc(banners.id))]);
  return (
    <>
      <h1 className="text-4xl">Promotions</h1>
      <p className="mt-2 text-muted">To put one piece on sale, fill in its old price on the product page.</p>
      <section className="panel mt-6 overflow-x-auto"><h2 className="text-2xl">Discount codes</h2>
        <table className="table mt-2"><thead><tr><th>Code</th><th>Gives</th><th>Minimum</th><th>Used</th><th>When</th><th>Status</th><th><span className="sr-only">Change</span></th></tr></thead>
          <tbody>{codes.map((c) => <tr key={c.id}><td className="font-bold">{c.code}</td><td>{c.type === "percent" ? `${c.value}% off` : c.type === "fixed" ? `${money(c.value)} off` : "Free delivery"}</td><td>{c.minSubtotal ? money(c.minSubtotal) : "None"}</td><td>{c.uses}{c.maxUses ? ` of ${c.maxUses}` : ""}</td><td>{period(c)}</td><td>{c.active ? "On" : "Off"}</td><td><Toggle kind="promotion" id={c.id} active={c.active} /></td></tr>)}</tbody></table>
        <details className="mt-4"><summary className="link min-h-11">Add a code</summary>
          <ActionForm action={savePromotion} submit="Add code" className="mt-3 grid max-w-3xl gap-4 sm:grid-cols-2" resetOnSuccess>
            <Field id="code" label="Code" required maxLength={30} autoCapitalize="characters" placeholder="KARIBU10" />
            <label className="label">Gives<select name="type" className="field mt-1"><option value="percent">A percentage off</option><option value="fixed">Shillings off</option><option value="free_delivery">Free delivery</option></select></label>
            <Field id="value" label="How much" type="number" min={0} hint="The percentage or the shillings. Leave empty for free delivery." />
            <Field id="minSubtotal" label="Minimum spend in KSh (optional)" type="number" min={0} />
            <Field id="maxUses" label="Most times it can be used (optional)" type="number" min={1} /><span className="hidden sm:block" />
            <Dates prefix="code" />
          </ActionForm></details>
      </section>
      <section className="panel mt-4 overflow-x-auto"><h2 className="text-2xl">Banners and pop-ups</h2><p className="mt-1 text-muted">The newest one of each kind that is on is the one customers see. Each visitor sees a pop-up once.</p>
        <table className="table mt-2"><thead><tr><th>Kind</th><th>Text</th><th>When</th><th>Status</th><th><span className="sr-only">Change</span></th></tr></thead>
          <tbody>{notes.map((b) => <tr key={b.id}><td>{b.kind === "bar" ? "Top banner" : "Pop-up"}</td><td><strong>{b.title}</strong>{b.body ? <><br />{b.body}</> : null}{b.collectEmail ? <><br /><span className="text-sm text-muted">Asks for an email</span></> : null}</td><td>{period(b)}</td><td>{b.active ? "On" : "Off"}</td><td><Toggle kind="banner" id={b.id} active={b.active} /></td></tr>)}</tbody></table>
        <details className="mt-4"><summary className="link min-h-11">Add a banner or pop-up</summary>
          <ActionForm action={saveBanner} submit="Add it" className="mt-3 grid max-w-3xl gap-4 sm:grid-cols-2" resetOnSuccess>
            <label className="label">Kind<select name="kind" className="field mt-1"><option value="bar">Top banner</option><option value="popup">Pop-up</option></select></label>
            <Field id="title" label="Main line" required maxLength={120} />
            <label className="label sm:col-span-2">More text (pop-ups only)<textarea name="body" maxLength={400} className="field mt-1" /></label>
            <Field id="linkLabel" label="Link text (optional)" maxLength={40} /><Field id="linkHref" label="Link address (optional)" placeholder="/shop?sale=1" maxLength={300} />
            <Dates prefix="banner" />
            <label className="flex min-h-11 items-center gap-3 sm:col-span-2"><input type="checkbox" name="collectEmail" className="size-5 accent-ink" />Ask for an email for the newsletter (pop-ups only)</label>
          </ActionForm></details>
      </section>
    </>
  );
}
