import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { signUp } from "@/actions/auth";
import { AuthPage } from "@/components/auth-pages";
import { ActionForm, Field } from "@/components/form";
import { safePath } from "@/lib/format";
import { getUser } from "@/lib/session";

export const metadata: Metadata = { title: "Make an account", robots: { index: false } };

export default async function SignupPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const next = safePath((await searchParams).next);
  if (await getUser()) redirect(next);
  return (
    <AuthPage title="Make an account" next={next} google>
      <p className="mb-4">Save pieces to a wish list, see your orders and review what you bought.</p>
      <ActionForm action={signUp} submit="Make my account" buttonClass="btn btn-line" className="grid gap-4">
        <input type="hidden" name="next" value={next} />
        <Field id="name" label="Name" autoComplete="name" required />
        <Field id="email" label="Email" type="email" autoComplete="email" required />
        <Field id="password" label="Password" type="password" autoComplete="new-password" minLength={10} required hint="At least 10 characters." />
      </ActionForm>
      <p className="mt-4 text-sm text-muted">By making an account you accept our <Link className="link" href="/terms">terms</Link> and <Link className="link" href="/privacy">privacy notice</Link>.</p>
      <p className="mt-3"><Link className="link" href={`/login?next=${encodeURIComponent(next)}`}>I already have an account</Link></p>
    </AuthPage>
  );
}
