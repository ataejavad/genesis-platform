"use client";

import { useState } from "react";

/** Copies a text (the sales link or the ready message) with one press. */
export function CopyLink({ value, label, done }: { value: string; label: string; done: string }) {
  const [ok, setOk] = useState(false);
  return (
    <button type="button" className="btn sm primary" onClick={() => void navigator.clipboard?.writeText(value).then(() => { setOk(true); setTimeout(() => setOk(false), 1500); })}>
      {ok ? `✓ ${done}` : label}
    </button>
  );
}
