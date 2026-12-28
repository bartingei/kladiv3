import type { Metadata } from "next";
import { requestReset } from "@/actions/auth";
import { AuthPage } from "@/components/auth-pages";
import { ActionForm, Field } from "@/components/form";

export const metadata: Metadata = { title: "Forgot your password", robots: { index: false } };

export default function ForgotPage() {
  return (
    <AuthPage title="Forgot your password?">
      <ActionForm action={requestReset} submit="Email me a link" className="grid gap-4"><Field id="email" label="Email" type="email" autoComplete="email" required /></ActionForm>
    </AuthPage>
  );
}
