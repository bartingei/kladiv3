import { desc, eq, sql } from "drizzle-orm";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { addPurchase, deletePurchase, payPurchase, setSupplierActive } from "@/actions/owner";
import { ConfirmButton } from "@/components/admin/confirm-button";
import { SupplierForm } from "@/components/admin/supplier-form";
import { ActionForm, Field } from "@/components/form";
import { CallIcon, WhatsAppIcon } from "@/components/icons";
import { shop } from "@/config/shop";
import { db } from "@/db";
import { products, purchases, variants } from "@/db/schema";
import { formatDay, money, today } from "@/lib/format";
import { phoneText } from "@/lib/rider";
import { requireAdmin } from "@/lib/session";
import { supplierReport } from "@/lib/suppliers";
import { whatsappLink } from "@/lib/whatsapp";

export const metadata: Metadata = { title: "Supplier" };
const SHOWN = 200;

const Fact = ({ label, value, note, bad }: { label: string; value: string; note?: string; bad?: boolean }) => (
  <div className="panel"><dt className="text-muted">{label}</dt><dd className={`mt-1 text-3xl font-bold ${bad ? "text-red" : ""}`}>{value}</dd>{note ? <dd className="mt-1 text-sm text-muted">{note}</dd> : null}</div>
);

export default async function SupplierPage({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const { id: raw } = await params;
  if (!/^\d{1,9}$/.test(raw)) notFound();
  const id = Number(raw);
  const [[s], bought, pieces] = await Promise.all([
    supplierReport(id),
    db.select().from(purchases).where(eq(purchases.supplierId, id)).orderBy(desc(purchases.boughtOn), desc(purchases.id)).limit(SHOWN),
    db.select({ id: products.id, name: products.name, price: products.price, cost: products.cost, costEstimated: products.costEstimated, stock: sql<number>`coalesce(sum(${variants.stock}) filter (where not ${variants.archived}), 0)::int` })
      .from(products).leftJoin(variants, eq(variants.productId, products.id)).where(eq(products.supplierId, id)).groupBy(products.id).orderBy(desc(products.id)).limit(SHOWN),
  ]);
  if (!s) notFound();
  const chat = s.phone ? whatsappLink(`Hello ${s.name}, this is ${shop.name}.`, s.phone) : null;
  const profitNote = [s.estimated ? "Uses estimated buying costs" : "", s.noCost ? `${s.noCost} sold without a buying cost` : ""].filter(Boolean).join(". ");
  return (
    <>
      <Link className="link" href="/admin/suppliers">All suppliers</Link>
      <h1 className="mt-2 wrap-anywhere">{s.name}</h1>
      <p className="mt-1 text-muted">{[s.place, s.active ? "" : "Not used now"].filter(Boolean).join(". ")}</p>
      {s.phone ? <p className="mt-3 flex flex-wrap gap-3"><a className="btn btn-line btn-small" href={`tel:+${s.phone}`}><CallIcon /> {phoneText(s.phone)}</a>{chat ? <a className="btn btn-line btn-small" href={chat} target="_blank" rel="noopener"><WhatsAppIcon /> WhatsApp</a> : null}</p> : null}
      <dl className="mt-5 grid gap-4 sm:grid-cols-3">
        <Fact label="Bought for" value={money(s.bought)} />
        <Fact label="Still owed" value={money(s.owed)} bad={s.owed > 0} />
        <Fact label="Profit on their pieces" value={s.sold && s.profit === null ? "Not known" : money(s.profit ?? 0)} note={`${s.sold} sold, ${s.inStock} left. ${profitNote}`.trim()} />
      </dl>
      <section className="panel mt-5"><h2>Add a purchase</h2>
        <ActionForm key={bought[0]?.id ?? 0} action={addPurchase} submit="Add purchase" buttonClass="btn btn-buy justify-self-start" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          <input type="hidden" name="supplierId" value={id} />
          <div className="xl:col-span-2"><Field id="what" label="What you bought" required maxLength={200} placeholder="Bale of denim jackets" autoComplete="off" /></div>
          <Field id="boughtOn" label="Bought on" type="date" required defaultValue={today()} max={today()} />
          <Field id="amount" label="Cost of it all in KSh" type="number" min={1} required />
          <Field id="paid" label="Paid so far in KSh (optional)" type="number" min={0} hint="Leave it empty if you paid it all." />
          <Field id="pieces" label="How many pieces (optional)" type="number" min={1} hint="Shows what one piece cost you." />
        </ActionForm>
        <p className="mt-4 text-sm text-muted">This does not change your stock or your profit. Add the pieces under Products, with what one piece cost you.</p>
      </section>
      <div className="panel relative mt-5 overflow-x-auto !p-0">
        <table className="table"><thead><tr><th>Bought on</th><th>What</th><th>Pieces</th><th>One piece</th><th>Cost</th><th>Still owed</th><th><span className="sr-only">Change</span></th></tr></thead>
          <tbody>{bought.map((p) => {
            const owed = p.amount - p.paid;
            return (
              <tr key={p.id}><td className="whitespace-nowrap">{formatDay(p.boughtOn)}</td><td className="min-w-44 wrap-anywhere">{p.what}</td><td>{p.pieces}</td><td className="whitespace-nowrap">{p.pieces ? money(p.amount / p.pieces) : ""}</td><td className="whitespace-nowrap font-semibold">{money(p.amount)}</td>
                <td>{owed ? <><strong className="whitespace-nowrap text-red">{money(owed)}</strong>
                  <ActionForm key={p.paid} action={payPurchase} submit="Paid" buttonClass="btn btn-line btn-small" className="mt-1 flex flex-wrap items-center gap-2"><input type="hidden" name="purchaseId" value={p.id} /><input name="pay" type="number" min={1} max={owed} required defaultValue={owed} aria-label={`Paid now for ${p.what} in KSh`} className="field !w-28" /></ActionForm></> : "Paid"}</td>
                <td><ConfirmButton action={deletePurchase.bind(null, p.id)} label="Delete" question="Delete it?" yes="Delete" /></td></tr>
            );
          })}</tbody></table>
        {bought.length ? null : <p className="p-4">No purchases yet.</p>}
      </div>
      <div className="mt-5 grid grid-cols-[minmax(0,1fr)] items-start gap-4 xl:grid-cols-2">
        <section className="panel overflow-x-auto"><h2>Their pieces in your shop</h2>
          {pieces.length ? <table className="table"><thead><tr><th>Product</th><th>Buying cost</th><th>Price</th><th>In stock</th></tr></thead><tbody>{pieces.map((p) => <tr key={p.id}><td><Link className="link" href={`/admin/products/${p.id}`}>{p.name}</Link></td><td className="whitespace-nowrap">{p.cost === null ? <span className="text-muted">Not known</span> : money(p.cost)}{p.costEstimated ? <span className="block text-sm text-muted">Estimate</span> : null}</td><td className="whitespace-nowrap">{money(p.price)}</td><td>{p.stock}</td></tr>)}</tbody></table>
            : <p className="text-muted">None yet. Open a product and choose {s.name} under &quot;Bought from&quot;.</p>}
        </section>
        <section className="panel"><h2>Details</h2><SupplierForm key={`${s.name} ${s.phone} ${s.place} ${s.notes}`} supplier={s} />
          <form action={setSupplierActive.bind(null, id, !s.active)} className="mt-4 border-t border-line pt-2"><button className="link min-h-11">{s.active ? "Stop using this supplier" : "Use this supplier again"}</button></form>
        </section>
      </div>
    </>
  );
}
