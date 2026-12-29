"use client";

import { useState } from "react";

/** Asks once more on the spot before something is removed. */
export function ConfirmButton({ action, label, question, yes }: { action: () => Promise<void>; label: string; question: string; yes: string }) {
  const [asking, setAsking] = useState(false);
  if (!asking) return <button type="button" className="link min-h-11" onClick={() => setAsking(true)}>{label}</button>;
  return (
    <form action={async () => { await action(); setAsking(false); }} className="flex flex-wrap items-center gap-3">
      <span role="status">{question}</span>
      <button className="btn btn-line btn-small">{yes}</button>
      <button type="button" className="link min-h-11" autoFocus onClick={() => setAsking(false)}>Keep</button>
    </form>
  );
}
