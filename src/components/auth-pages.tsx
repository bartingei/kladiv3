import type { ReactNode } from "react";
import { signInWithGoogle } from "@/actions/auth";
import { googleEnabled } from "@/lib/auth";

export function AuthPage({ title, children, next, google = false }: { title: string; children: ReactNode; next?: string; google?: boolean }) {
  return (
    <div className="hero hero-cart min-h-dvh">
      <div className="auth">
      <h1>{title}</h1>
            {children}
        {google && googleEnabled ? <form action={signInWithGoogle} className="mt-5"><input type="hidden" name="next" value={next} /><p className="mb-3 flex items-center gap-2.5 text-xs before:h-px before:flex-1 before:bg-white/30 after:h-px after:flex-1 after:bg-white/30">or</p><button className="btn w-full bg-white text-dark! hover:bg-[#e6e6e6]">Continue with Google</button></form> : null}
      </div>
    </div>
  );
}
