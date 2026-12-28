"use server";

import { APIError } from "better-auth/api";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { mergeGuestCart } from "@/lib/cart";
import { auth, googleEnabled } from "@/lib/auth";
import { attempt, UserError, type FormState } from "@/lib/errors";
import { safePath } from "@/lib/format";
import { allow, limitByIp } from "@/lib/rate-limit";

const email = z.email("Type an email address like name@example.com.").transform((e) => e.toLowerCase());
const password = z.string().min(10, "Use at least 10 characters for the password.").max(128);

function read<T extends z.ZodType>(schema: T, form: FormData): z.infer<T> {
  const parsed = schema.safeParse(Object.fromEntries(form));
  if (!parsed.success) throw new UserError(parsed.error.issues[0].message);
  return parsed.data;
}

export async function signIn(_: FormState, form: FormData): Promise<FormState> {
  const result = await attempt(async () => {
    const body = read(z.object({ email, password: z.string().min(1, "Type your password.").max(128) }), form);
    await limitByIp("sign-in", 20, 900);
    if (!(await allow(`sign-in:${body.email}`, 10, 900))) throw new UserError("Too many tries. Please wait 15 minutes, or reset your password.");
    try {
      const { user } = await auth.api.signInEmail({ body, headers: await headers() });
      await mergeGuestCart(user.id);
    } catch (error) {
      if (error instanceof APIError) throw new UserError("That email and password do not match.");
      throw error;
    }
  });
  if (result.ok) redirect(safePath(form.get("next")));
  return result;
}

export async function signUp(_: FormState, form: FormData): Promise<FormState> {
  const result = await attempt(async () => {
    const body = read(z.object({ name: z.string().trim().min(2, "Type your name.").max(100), email, password }), form);
    await limitByIp("sign-up", 10, 3600);
    try {
      const { user } = await auth.api.signUpEmail({ body, headers: await headers() });
      await mergeGuestCart(user.id);
    } catch (error) {
      if (error instanceof APIError) throw new UserError("We could not make an account with those details. If you already have one, sign in.");
      throw error;
    }
  });
  if (result.ok) redirect(safePath(form.get("next")));
  return result;
}

export async function signOut() {
  await auth.api.signOut({ headers: await headers() });
  redirect("/");
}

export async function signInWithGoogle(form: FormData) {
  const next = encodeURIComponent(safePath(form.get("next")));
  if (!googleEnabled) redirect(`/signup?error=google&next=${next}`);
  const { url } = await auth.api.signInSocial({ body: { provider: "google", callbackURL: `/auth/complete?next=${next}`, errorCallbackURL: "/login" }, headers: await headers() });
  if (url) redirect(url);
}

export async function requestReset(_: FormState, form: FormData): Promise<FormState> {
  return attempt(async () => {
    const body = read(z.object({ email }), form);
    await limitByIp("reset", 5, 3600);
    await auth.api.requestPasswordReset({ body: { ...body, redirectTo: "/reset-password" } });
    return { ok: true, message: "If there is an account with that email, a link is on its way." };
  });
}

export async function resetPassword(_: FormState, form: FormData): Promise<FormState> {
  const result = await attempt(async () => {
    const body = read(z.object({ password, token: z.string().min(1, "This link is not complete.") }), form);
    try {
      await auth.api.resetPassword({ body: { newPassword: body.password, token: body.token } });
    } catch (error) {
      if (error instanceof APIError) throw new UserError("This link has expired. Ask for a new one.");
      throw error;
    }
  });
  if (result.ok) redirect("/login?reset=1");
  return result;
}
