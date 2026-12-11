"use client";

import { useEffect, useState } from "react";

/**
 * The assistant lives in a corner on every page (Javad 2026-12-10): the hero is the 60-second check, the open chat is
 * for questions. "Talk to a person" without a phone number opens it (event "lp:open-chat").
 */
export function CornerChat({ label, title, close, nudge, children }: { label: string; title: string; close: string; nudge?: React.ReactNode; children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const show = () => setOpen(true);
    window.addEventListener("lp:open-chat", show);
    return () => window.removeEventListener("lp:open-chat", show);
  }, []);
  return (
    <div className={`lp-corner ${open ? "open" : ""}`}>
      {open && (
        <div className="panel" role="dialog" aria-label={title}>
          <div className="top">
            <b>{title}</b>
            <button type="button" className="x" aria-label={close} onClick={() => setOpen(false)}>×</button>
          </div>
          <div className="body">{children}</div>
        </div>
      )}
      {!open && nudge}
      {!open && (
        <button type="button" className="lp-btn or bubble" onClick={() => setOpen(true)} aria-expanded={open}>
          <span aria-hidden="true">✦</span> {label}
        </button>
      )}
    </div>
  );
}
