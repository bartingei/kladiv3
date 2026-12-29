import type { Metadata } from "next";
import Link from "next/link";
import { joinStaff } from "@/actions/staff";
import { ActionForm } from "@/components/form";
import { shop } from "@/config/shop";
import { getUser, worksHere } from "@/lib/session";
import { findInvite } from "@/lib/staff";

export const metadata: Metadata = { title: "Join the staff", robots: { index: false }, referrer: "no-referrer" };

export default async function JoinPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const [invite, user] = await Promise.all([findInvite(token), getUser()]);
  const next = encodeURIComponent(`/staff/join/${token}`);
  return (
    <div className="wrap max-w-xl! py-10">
      <h1 className="page-title">Join the {shop.name} staff</h1>
      <section className="panel grid gap-4">
        {worksHere(user) ? <><p>You are signed in as <strong className="break-all">{user!.email}</strong>, which already has access.</p><Link className="btn btn-buy" href="/admin">Open the admin area</Link></>
          : !invite ? <p>This invitation was already used or is too old. Ask the owner for a new one.</p>
          : user ? <><p>Hello {invite.name}. You are signed in as <strong className="break-all">{user.email}</strong>. This account will be able to handle orders, in-person sales, stock and messages.</p>
              <ActionForm action={joinStaff} submit="Join with this account" buttonClass="btn btn-buy w-full"><input type="hidden" name="token" value={token} /></ActionForm></>
          : <><p>Hello {invite.name}. You need an account first. Then you come back here to join.</p><Link className="btn btn-buy" href={`/signup?next=${next}`}>Make an account</Link><Link className="btn btn-line" href={`/login?next=${next}`}>I already have one</Link></>}
      </section>
    </div>
  );
}
