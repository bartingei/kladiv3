import type { Metadata } from "next";
import Link from "next/link";
import { cancelInvite, endStaffAccess, inviteStaff } from "@/actions/owner";
import { ConfirmButton } from "@/components/admin/confirm-button";
import { CopyLink } from "@/components/admin/copy-link";
import { ActionForm, Field } from "@/components/form";
import { CheckIcon, CloseIcon, WhatsAppIcon } from "@/components/icons";
import { shop } from "@/config/shop";
import { formatDate } from "@/lib/format";
import { requireAdmin } from "@/lib/session";
import { INVITE_DAYS, inviteUrl, listTeam } from "@/lib/staff";

export const metadata: Metadata = { title: "Staff" };

const can = ["Pack orders, send them with a rider and mark them delivered", "Record in-person sales", "Correct the stock", "Answer messages"];
const cannot = ["See buying costs, profit, expenses, suppliers or total sales", "Cancel or refund an order, or undo a sale", "Change products, prices, promotions or reviews", "Invite or remove staff"];

export default async function StaffPage() {
  await requireAdmin();
  const [team, invites] = await listTeam();
  return (
    <>
      <h1>Staff</h1>
      <p className="mt-2 max-w-3xl text-muted">Give the people who help you their own account, so that you never share yours. Everything they change is listed under their name in <Link className="link" href="/admin/activity">Activity</Link>.</p>
      <div className="panel relative mt-5 overflow-x-auto !p-0">
        <table className="table"><thead><tr><th>Name</th><th>Email</th><th>Access</th><th><span className="sr-only">Change</span></th></tr></thead>
          <tbody>{team.map((u) => (
            <tr key={u.id}><td className="font-semibold">{u.name}</td><td className="min-w-44 break-all">{u.email}</td><td>{u.role === "admin" ? "Owner, everything" : "Staff"}</td>
              <td><div className="flex flex-wrap items-center gap-x-5"><Link className="link inline-flex min-h-11 items-center" href={`/admin/activity?who=${encodeURIComponent(u.id)}`}>What they did</Link>{u.role === "staff" ? <ConfirmButton action={endStaffAccess.bind(null, u.id)} label="Remove" question={`Stop ${u.name}'s access now?`} yes="Remove" /> : null}</div></td></tr>
          ))}</tbody></table>
      </div>
      <div className="mt-5 grid grid-cols-[minmax(0,1fr)] items-start gap-4 xl:grid-cols-2">
        <section className="panel"><h2>Invite someone</h2>
          <ActionForm action={inviteStaff} submit="Make a link" className="grid gap-4 [&>button]:justify-self-start" resetOnSuccess><Field id="name" label="Their name" required maxLength={100} autoComplete="off" hint={`You get a link to send them. It works once, for ${INVITE_DAYS} days.`} /></ActionForm>
          {invites.length ? (
            <ul className="mt-5 grid gap-5 border-t border-line pt-4">{invites.map((i) => {
              const url = inviteUrl(i.token);
              return (
                <li key={i.id} className="grid gap-2">
                  <p><strong>{i.name}</strong> <span className="text-muted">has not joined yet. The link works until {formatDate(i.expiresAt, true)}.</span></p>
                  <CopyLink url={url} label={`Link for ${i.name}`} />
                  <div className="flex flex-wrap items-center gap-x-5 gap-y-2"><a className="btn btn-line btn-small" href={`https://wa.me/?text=${encodeURIComponent(`Hello ${i.name}, this link gives you a staff account at ${shop.name}. It is only for you: ${url}`)}`} target="_blank" rel="noopener"><WhatsAppIcon /> Send on WhatsApp</a>
                    <ConfirmButton action={cancelInvite.bind(null, i.id)} label="Cancel the link" question="Stop this link?" yes="Stop it" /></div>
                </li>
              );
            })}</ul>
          ) : null}
        </section>
        <section className="panel"><h2>What staff can do</h2>
          <ul className="grid gap-2">{can.map((c) => <li key={c} className="flex items-baseline gap-3"><CheckIcon className="shrink-0 text-green-dark" size={14} />{c}</li>)}</ul>
          <h3 className="mt-5 mb-2">What only you can do</h3>
          <ul className="grid gap-2">{cannot.map((c) => <li key={c} className="flex items-baseline gap-3"><CloseIcon className="shrink-0 text-red" size={14} />{c}</li>)}</ul>
        </section>
      </div>
    </>
  );
}
