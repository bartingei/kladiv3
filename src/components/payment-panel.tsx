"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { payAgain } from "@/actions/checkout";
import type { PaymentMethod } from "@/lib/payments";
import { methodLabels, TestHint, testMpesaNumber } from "./checkout-form";
import { ActionForm, Field } from "./form";

/** Asks the server how the payment is going, less and less often, and reloads the page when something changes. */
export function PaymentWatcher({ token, snapshot }: { token: string; snapshot: string }) {
  const router = useRouter();
  useEffect(() => {
    let stopped = false;
    let tries = 0;
    let timer: ReturnType<typeof setTimeout>;
    const check = async () => {
      if (!document.hidden) {
        tries++;
        try {
          const res = await fetch(`/api/orders/${token}/status`, { cache: "no-store" });
          if (res.ok && (await res.json()).snapshot !== snapshot) { router.refresh(); return; }
        } catch { /* offline for a moment: try again below */ }
      }
      if (!stopped && tries < 60) timer = setTimeout(check, tries < 20 ? 4000 : 15_000);
    };
    timer = setTimeout(check, 3000);
    return () => { stopped = true; clearTimeout(timer); };
  }, [token, snapshot, router]);
  return null;
}

export function PayAgain({ token, methods, phone, waiting, testPayments }: { token: string; methods: PaymentMethod[]; phone: string; waiting: boolean; testPayments: boolean }) {
  const [method, setMethod] = useState<PaymentMethod | undefined>(methods[0]);
  if (!method) return <p className="text-red">Payments are not available right now.</p>;
  const form = (
    <ActionForm action={payAgain} submit={method === "mpesa" ? "Send the M-Pesa prompt" : method === "card" ? "Pay by card" : "Make a test payment"} className="grid gap-3">
      <input type="hidden" name="token" value={token} />
      <fieldset className="flex flex-wrap gap-x-6 gap-y-2">
        <legend className="label">Pay with</legend>
        {methods.map((m) => <label key={m} className="flex min-h-11 items-center gap-2"><input type="radio" name="method" value={m} checked={method === m} onChange={() => setMethod(m)} className="size-5 accent-gold-dark" />{methodLabels[m].label}</label>)}
      </fieldset>
      {method === "mpesa" ? <Field id="phone" label="M-Pesa number" type="tel" inputMode="tel" required defaultValue={testPayments ? testMpesaNumber : phone} /> : null}
      {testPayments ? <TestHint method={method} /> : null}
    </ActionForm>
  );
  return waiting ? <details><summary className="link min-h-11">Nothing happening? Try again or pay another way</summary><div className="mt-3">{form}</div></details> : form;
}
