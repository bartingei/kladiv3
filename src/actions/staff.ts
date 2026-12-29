"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { attempt, type FormState } from "@/lib/errors";
import { read } from "@/lib/form-input";
import { requireUser } from "@/lib/session";
import { acceptInvite } from "@/lib/staff";

/** For the person who was invited. The secret in the link is what lets them in. */
export async function joinStaff(_: FormState, form: FormData): Promise<FormState> {
  const user = await requireUser("/admin");
  const result = await attempt(async () => acceptInvite(read(z.object({ token: z.string().min(1).max(100) }), form).token, user.id));
  if (result.ok) redirect("/admin/orders");
  return result;
}
