import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { signUp } from "@/actions/auth";
import { AuthPage, AuthProblem } from "@/components/auth-pages";
import { ActionForm, Field } from "@/components/form";
import { safePath } from "@/lib/format";
import { getUser } from "@/lib/session";

export const metadata: Metadata = { title: "Make an account", robots: { index: false } };

export default async function SignupPage({ searchParams }: { searchParams: Promise<{ next?: string; error?: string }> }) {
  const { next: wanted, error } = await searchParams;
  const next = safePath(wanted);
  if (await getUser()) redirect(next);
  return (
    <AuthPage title="Make an account" intro="Save pieces to a wish list, see your orders and leave reviews and comments." next={next} google>
      <AuthProblem code={error} />
      <ActionForm action={signUp} submit="Make my account" buttonClass="btn btn-buy w-full" className="grid gap-4">
        <input type="hidden" name="next" value={next} />
        <Field id="name" label="Full name" autoComplete="name" required />
        <Field id="email" label="Email" type="email" autoComplete="email" required />
        <Field id="password" label="Password" type="password" autoComplete="new-password" minLength={10} required hint="At least 10 characters." />
      </ActionForm>
      <p className="text-sm text-muted">By making an account you accept our <Link className="link" href="/terms">terms</Link> and <Link className="link" href="/privacy">privacy notice</Link>.</p>
      <p>Already have an account? <Link className="link font-semibold" href={`/login?next=${encodeURIComponent(next)}`}>Login</Link></p>
    </AuthPage>
  );
}
