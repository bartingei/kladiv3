import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { signIn } from "@/actions/auth";
import { AuthPage, AuthProblem } from "@/components/auth-pages";
import { ActionForm, Field } from "@/components/form";
import { safePath } from "@/lib/format";
import { getUser } from "@/lib/session";

export const metadata: Metadata = { title: "Login", robots: { index: false } };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string; reset?: string; error?: string }> }) {
  const params = await searchParams;
  const next = safePath(params.next);
  if (await getUser()) redirect(next);
  return (
    <AuthPage title="Welcome back" intro="Login to see your orders and your wish list." next={next} google>
      {params.reset ? <p className="rounded-sm bg-green-soft px-3 py-2 text-green-dark">Your password is changed. Sign in with the new one.</p> : null}
      <AuthProblem code={params.error} />
      <ActionForm action={signIn} submit="Login" buttonClass="btn btn-buy w-full" className="grid gap-4">
        <input type="hidden" name="next" value={next} />
        <Field id="email" label="Email" type="email" autoComplete="email" required />
        <Field id="password" label="Password" type="password" autoComplete="current-password" required />
      </ActionForm>
      <p className="flex flex-wrap justify-between gap-3"><Link className="link" href={`/signup?next=${encodeURIComponent(next)}`}>Make an account</Link><Link className="link" href="/forgot-password">Forgot your password?</Link></p>
    </AuthPage>
  );
}
