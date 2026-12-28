import type { ReactNode } from "react";
import { signInWithGoogle } from "@/actions/auth";
import { googleEnabled } from "@/lib/auth";

export function AuthPage({ title, children, next, google = false }: { title: string; children: ReactNode; next?: string; google?: boolean }) {
  return (
    <div className="wrap max-w-lg py-10">
      <h1 className="text-5xl">{title}</h1>
      <div className="panel mt-6">
        {children}
        {google && googleEnabled ? <form action={signInWithGoogle} className="mt-4 border-t border-line pt-4"><input type="hidden" name="next" value={next} /><button className="btn btn-line w-full">Continue with Google</button></form> : null}
      </div>
    </div>
  );
}
