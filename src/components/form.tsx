"use client";

import { startTransition, useActionState, useEffect, useRef, useState, type ReactNode } from "react";
import type { FormState } from "@/lib/errors";
import { HideIcon, ShowIcon } from "./icons";

type Action = (state: FormState, form: FormData) => Promise<FormState>;

/**
 * A form that calls a server action, keeps what was typed when there is an error, and shows the answer.
 * It still submits when JavaScript has not loaded.
 */
export function ActionForm({ action, children, submit, pendingLabel, className, buttonClass = "btn btn-buy", resetOnSuccess = false, footer }: {
  action: Action; children?: ReactNode; submit: ReactNode; pendingLabel?: string; className?: string; buttonClass?: string; resetOnSuccess?: boolean; footer?: ReactNode;
}) {
  const [state, dispatch, pending] = useActionState(action, {});
  const form = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state.ok && resetOnSuccess) form.current?.reset();
  }, [state, resetOnSuccess]);
  return (
    <form
      ref={form}
      action={dispatch}
      className={className}
      onSubmit={(e) => {
        // React empties a form after its action runs. Sending it by hand keeps the customer's answers.
        e.preventDefault();
        const data = new FormData(e.currentTarget);
        startTransition(() => dispatch(data));
      }}
    >
      {children}
      <button className={buttonClass} disabled={pending}>{pending ? (pendingLabel ?? "One moment…") : submit}</button>
      {footer}
      <FormMessage state={state} />
    </form>
  );
}

export function FormMessage({ state }: { state: FormState }) {
  return (
    <div aria-live="polite" className="empty:hidden">
      {state.error ? <p className="mt-2 rounded-sm bg-red-soft px-3 py-2 text-red">{state.error}</p> : null}
      {!state.error && state.message ? <p className="mt-2 rounded-sm bg-green-soft px-3 py-2 text-green-dark">{state.message}</p> : null}
    </div>
  );
}

export function Field({ label, hint, id, ...input }: { label: string; hint?: string; id: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  const [shown, setShown] = useState(false);
  const secret = input.type === "password";
  return (
    <div>
      <label className="label" htmlFor={id}>{label}</label>
      <div className="relative">
        <input id={id} name={id} className={`field ${secret ? "pr-12!" : ""}`} aria-describedby={hint ? `${id}-hint` : undefined} {...input} type={secret && shown ? "text" : input.type} />
        {secret ? <button type="button" onClick={() => setShown(!shown)} aria-label={shown ? "Hide password" : "Show password"} className="absolute inset-y-0 right-0 grid w-12 place-items-center text-muted hover:text-ink">{shown ? <HideIcon /> : <ShowIcon />}</button> : null}
      </div>
      {hint ? <p id={`${id}-hint`} className="mt-1 text-sm text-muted">{hint}</p> : null}
    </div>
  );
}
