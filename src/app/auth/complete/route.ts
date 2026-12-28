import { redirect } from "next/navigation";
import { mergeGuestCart } from "@/lib/cart";
import { safePath } from "@/lib/format";
import { getUser } from "@/lib/session";

/** Where Google sign-in lands, so the guest cart can be moved to the account. */
export async function GET(request: Request) {
  const user = await getUser();
  if (!user) redirect("/login?error=1");
  await mergeGuestCart(user.id);
  redirect(safePath(new URL(request.url).searchParams.get("next")));
}
