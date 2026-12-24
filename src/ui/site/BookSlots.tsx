"use client";

import { useState } from "react";
import type { SiteCopy } from "@/config/site-copy";

type Slot = { iso: string; day: string; time: string; label: string };

/** Slots as chips grouped by day; one press books (no form). */
export function BookSlots({ token, locale, source, slots, t }: { token: string; locale: string; source: string; slots: Slot[]; t: SiteCopy["book"] }) {
  const [state, setState] = useState<{ busy?: string; done?: string; error?: string }>({});
  const days = [...new Set(slots.map((s) => s.day))];
  async function book(s: Slot) {
    setState({ busy: s.iso });
    const res = await fetch("/api/v1/bookings", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ token, startsAt: s.iso, locale, source }) }).catch(() => null);
    if (res?.ok) return setState({ done: s.label });
    setState({ error: res?.status === 409 ? t.taken : t.error });
  }
  if (state.done) return <p className="card" role="status">✓ {t.done.replace("{when}", state.done)}</p>;
  if (!slots.length) return <p className="card">{t.none}</p>;
  return (
    <div>
      {state.error && <p className="badge warn" role="alert">{state.error}</p>}
      {days.map((d) => (
        <div key={d} style={{ marginBottom: 14 }}>
          <h3 style={{ margin: "8px 0" }}>{d}</h3>
          <div className="row chips" style={{ flexWrap: "wrap", gap: 6 }}>
            {slots.filter((s) => s.day === d).map((s) => (
              <button key={s.iso} className="chip" disabled={Boolean(state.busy)} onClick={() => void book(s)}>{state.busy === s.iso ? "…" : s.time}</button>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
