import Image from "next/image";
import type { ReactNode } from "react";
import { signInWithGoogle } from "@/actions/auth";
import { shop } from "@/config/shop";
import { googleEnabled } from "@/lib/auth";
import { GoogleIcon } from "./icons";

/** A photo beside the form on a computer. Phones get only the form. */
export function AuthPage({ title, intro, children, next, google = false }: { title: string; intro?: string; children: ReactNode; next?: string; google?: boolean }) {
  return (
    <div className="wrap grid items-center py-8 lg:py-14">
      <div className="mx-auto grid w-full max-w-md overflow-hidden rounded-lg shadow-raised lg:max-w-[64rem] lg:grid-cols-2">
        <div className="relative hidden min-h-[40rem] lg:block">
          <Image src="/images/account.webp" alt="" fill preload sizes="(min-width: 1024px) 512px, 1px" className="object-cover" />
          <p className="absolute inset-x-0 top-0 p-10 text-3xl font-bold leading-tight text-ink">Good clothes deserve<br />another wardrobe.</p>
        </div>
        <div className="grid content-center gap-5 p-6 sm:p-10">
          <div><h1>{title}</h1>{intro ? <p className="mt-2 text-muted">{intro}</p> : null}</div>
          {/* On a test shop the button also shows before the Google keys are set, and then says so. */}
          {google && (googleEnabled || shop.isTest) ? (
            <>
              <form action={signInWithGoogle}><input type="hidden" name="next" value={next} /><button className="btn btn-plain w-full"><GoogleIcon size={20} /> Continue with Google</button></form>
              <p className="flex items-center gap-3 text-sm text-muted before:h-px before:flex-1 before:bg-edge/50 after:h-px after:flex-1 after:bg-edge/50">or use your email</p>
            </>
          ) : null}
          {children}
        </div>
      </div>
    </div>
  );
}

const problems: Record<string, string> = {
  google: "Google sign-in is not switched on yet. Please use your email for now.",
  account_not_linked: "There is already an account with that email. Login with your password instead.",
};
export const AuthProblem = ({ code }: { code?: string }) => (code ? <p role="alert" className="rounded-sm bg-red-soft px-3 py-2 text-red">{problems[code] ?? "That sign-in did not work. Please try again."}</p> : null);
