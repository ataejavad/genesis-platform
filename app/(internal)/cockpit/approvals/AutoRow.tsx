"use client";

import { useActionState } from "react";
import { autoCheck, type AutoResult } from "./actions";

/** One page the risk tiers published by themselves: look at it, mark it fine, or undo it. */
export function AutoRow({ id, title, href, reason, at, spot, checked }: { id: string; title: string; href: string; reason: string; at: string; spot: boolean; checked: boolean }) {
  const [state, action, pending] = useActionState<AutoResult, FormData>(autoCheck, null);
  return (
    <tr>
      <td><a href={href} target="_blank" rel="noreferrer">{title}</a> {spot && <span className="badge warn">spot check</span>} {checked && <span className="badge ok">checked</span>}</td>
      <td className="small">{reason}</td>
      <td className="small num">{at}</td>
      <td>
        {state ? <span className={`badge ${state.ok ? "ok" : "warn"}`}>{state.message}</span> : (
          <form action={action} className="row" style={{ gap: 6 }}>
            <input type="hidden" name="id" value={id} />
            {!checked && <button className="btn sm ok" name="op" value="ok" disabled={pending}>Looks fine</button>}
            <input name="note" placeholder="Why undo (optional)" style={{ maxWidth: 180 }} />
            <button className="btn sm danger" name="op" value="undo" disabled={pending}>Undo</button>
          </form>
        )}
      </td>
    </tr>
  );
}
