import type { Metadata } from "next";
import Link from "next/link";
import { resetPassword } from "@/actions/auth";
import { AuthPage } from "@/components/auth-pages";
import { ActionForm, Field } from "@/components/form";

export const metadata: Metadata = { title: "Choose a new password", robots: { index: false }, referrer: "no-referrer" };

export default async function ResetPage({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const { token } = await searchParams;
  return (
    <AuthPage title="Choose a new password">
      {token ? (
        <ActionForm action={resetPassword} submit="Save password" className="grid gap-4">
          <input type="hidden" name="token" value={token} />
          <Field id="password" label="New password" type="password" autoComplete="new-password" minLength={10} required hint="At least 10 characters." />
        </ActionForm>
      ) : <p>This link has expired. <Link className="link" href="/forgot-password">Ask for a new one</Link>.</p>}
    </AuthPage>
  );
}
