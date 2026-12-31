"use client";

import { useState } from "react";
import type { DoorMore } from "@/config/door-copy";
import { authClient } from "@/lib/auth-client";

/** The six companies people know from nvidia.com and the big SaaS sign-ins (Javad 2026-12-31). Logos: simple marks. */
const COMPANIES = [
  { id: "google", label: "Google" },
  { id: "microsoft", label: "Microsoft" },
  { id: "apple", label: "Apple" },
  { id: "facebook", label: "Facebook" },
  { id: "github", label: "GitHub" },
  { id: "linkedin", label: "LinkedIn" },
] as const;

function Mark({ id }: { id: string }) {
  const p = { width: 18, height: 18, viewBox: "0 0 24 24", "aria-hidden": true } as const;
  switch (id) {
    case "google":
      return (<svg {...p}><path fill="#4285F4" d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.4h6.5a5.6 5.6 0 0 1-2.4 3.7v3h3.9c2.3-2.1 3.5-5.2 3.5-8.8z"/><path fill="#34A853" d="M12 24c3.2 0 6-1.1 8-2.9l-3.9-3c-1.1.7-2.5 1.2-4.1 1.2-3.1 0-5.8-2.1-6.7-5H1.3v3.1A12 12 0 0 0 12 24z"/><path fill="#FBBC05" d="M5.3 14.3a7.2 7.2 0 0 1 0-4.6V6.6h-4a12 12 0 0 0 0 10.8l4-3.1z"/><path fill="#EA4335" d="M12 4.8c1.8 0 3.3.6 4.6 1.8l3.4-3.4A12 12 0 0 0 1.3 6.6l4 3.1c.9-2.9 3.6-4.9 6.7-4.9z"/></svg>);
    case "microsoft":
      return (<svg {...p}><path fill="#F25022" d="M1 1h10.5v10.5H1z"/><path fill="#7FBA00" d="M12.5 1H23v10.5H12.5z"/><path fill="#00A4EF" d="M1 12.5h10.5V23H1z"/><path fill="#FFB900" d="M12.5 12.5H23V23H12.5z"/></svg>);
    case "apple":
      return (<svg {...p}><path fill="currentColor" d="M16.4 12.6c0-2.6 2.1-3.8 2.2-3.9a4.8 4.8 0 0 0-3.8-2c-1.6-.2-3.1.9-3.9.9-.8 0-2-.9-3.4-.9a5 5 0 0 0-4.2 2.6c-1.8 3.1-.5 7.7 1.3 10.2.9 1.2 1.9 2.6 3.2 2.6s1.8-.8 3.4-.8 2 .8 3.4.8 2.3-1.3 3.1-2.5a11 11 0 0 0 1.4-2.9c0-.1-2.7-1-2.7-4.1zM13.9 5c.7-.9 1.2-2 1-3.2-1 .1-2.2.7-3 1.5-.6.7-1.2 1.9-1 3.1 1.1.1 2.3-.6 3-1.4z"/></svg>);
    case "facebook":
      return (<svg {...p}><path fill="#1877F2" d="M24 12a12 12 0 1 0-13.9 11.9v-8.4H7.1V12h3V9.4c0-3 1.8-4.7 4.5-4.7 1.3 0 2.7.2 2.7.2v3h-1.5c-1.5 0-2 .9-2 1.9V12h3.4l-.5 3.5h-2.9v8.4A12 12 0 0 0 24 12z"/></svg>);
    case "github":
      return (<svg {...p}><path fill="currentColor" d="M12 .5a11.5 11.5 0 0 0-3.6 22.4c.6.1.8-.3.8-.6v-2c-3.2.7-3.9-1.5-3.9-1.5-.5-1.3-1.3-1.7-1.3-1.7-1-.7.1-.7.1-.7 1.2.1 1.8 1.2 1.8 1.2 1 1.8 2.8 1.3 3.5 1 .1-.8.4-1.3.7-1.6-2.6-.3-5.3-1.3-5.3-5.7 0-1.3.5-2.3 1.2-3.1-.1-.3-.5-1.5.1-3.1 0 0 1-.3 3.2 1.2a11 11 0 0 1 5.8 0c2.2-1.5 3.2-1.2 3.2-1.2.6 1.6.2 2.8.1 3.1.8.8 1.2 1.8 1.2 3.1 0 4.4-2.7 5.4-5.3 5.7.4.4.8 1.1.8 2.2v3.2c0 .3.2.7.8.6A11.5 11.5 0 0 0 12 .5z"/></svg>);
    default:
      return (<svg {...p}><path fill="#0A66C2" d="M20.4 20.5h-3.6v-5.6c0-1.3 0-3-1.8-3s-2.1 1.4-2.1 2.9v5.7H9.4V9h3.4v1.6c.5-.9 1.6-1.8 3.4-1.8 3.6 0 4.3 2.4 4.3 5.5v6.2zM5.3 7.4a2.1 2.1 0 1 1 0-4.2 2.1 2.1 0 0 1 0 4.2zM7.1 20.5H3.5V9h3.6v11.5zM22.2 0H1.8C.8 0 0 .8 0 1.7v20.6c0 .9.8 1.7 1.8 1.7h20.4c1 0 1.8-.8 1.8-1.7V1.7C24 .8 23.2 0 22.2 0z"/></svg>);
  }
}

/**
 * "Continue with Google / Microsoft / …". A company whose keys are not set yet shows the button but says so instead of
 * failing; set its two keys (Cockpit › API & connections) and it works. Only accounts we already know get in.
 */
export function SocialSignIn({ t, on, next, back }: { t: DoorMore; on: string[]; next: string; back: string }) {
  const [note, setNote] = useState<string | null>(null);
  async function go(id: string) {
    if (!on.includes(id)) return setNote(t.notYet);
    setNote(null);
    await authClient.signIn.social({ provider: id as "google", callbackURL: next, errorCallbackURL: `${back}?error=social` });
  }
  const big = COMPANIES.slice(0, 2);
  const small = COMPANIES.slice(2);
  return (
    <div className="d3-social">
      <div className="d3-or"><span>{t.orWith}</span></div>
      <div className="d3-social-big">
        {big.map((c) => (
          <button key={c.id} type="button" className={on.includes(c.id) ? "" : "off"} onClick={() => go(c.id)}>
            <Mark id={c.id} /><span>{t.continueWith} {c.label}</span>
          </button>
        ))}
      </div>
      <div className="d3-social-small">
        {small.map((c) => (
          <button key={c.id} type="button" className={on.includes(c.id) ? "" : "off"} onClick={() => go(c.id)} aria-label={`${t.continueWith} ${c.label}`} title={c.label}>
            <Mark id={c.id} />
          </button>
        ))}
      </div>
      {note && <p className="d3-note" role="status">{note}</p>}
    </div>
  );
}
