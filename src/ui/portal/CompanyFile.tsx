"use client";

import { useState, useTransition } from "react";
import type { PersonaCopy } from "@/config/persona-copy";
import { askModule, claimFile, decideWork } from "./actions";

/** "Yes, this is us" under a file we seeded from public information. */
export function ClaimButton({ c }: { c: PersonaCopy }) {
  const [done, setDone] = useState(false);
  const [pending, start] = useTransition();
  return done ? <span className="badge ok" role="status">✓ {c.claimed}</span> : (
    <button className="btn sm primary" disabled={pending} onClick={() => start(async () => setDone((await claimFile()).ok))}>{c.claim}</button>
  );
}

/** "I'm interested" on a module slot that is available or coming. */
export function ModuleAsk({ id, c }: { id: string; c: PersonaCopy }) {
  const [done, setDone] = useState(false);
  const [pending, start] = useTransition();
  return done ? <span className="badge ok" role="status">✓ {c.sent}</span> : (
    <button className="btn sm" disabled={pending} onClick={() => start(async () => setDone((await askModule(id)).ok))}>{c.interested}</button>
  );
}

/** A manager's buttons on suggested work: the brain never assigns by itself. */
export function TaskButtons({ id, status, c }: { id: string; status: string; c: PersonaCopy }) {
  const [state, setState] = useState(status);
  const [pending, start] = useTransition();
  const go = (d: "accept" | "drop" | "done") => start(async () => { if ((await decideWork(id, d)).ok) setState(d === "accept" ? "open" : d); });
  if (state === "done" || state === "drop") return <span className="badge ok" role="status">✓</span>;
  return (
    <div className="row" style={{ gap: 6 }}>
      {state === "suggested" && <button className="btn sm primary" disabled={pending} onClick={() => go("accept")}>{c.accept}</button>}
      {state === "suggested" && <button className="btn sm" disabled={pending} onClick={() => go("drop")}>{c.drop}</button>}
      {state === "open" && <><span className="badge ai">{c.open}</span><button className="btn sm" disabled={pending} onClick={() => go("done")}>{c.done}</button></>}
    </div>
  );
}
