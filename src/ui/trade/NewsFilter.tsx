"use client";
import { useEffect, useState } from "react";

/* Topic filter on the trade news page: shows only the items of one topic (all items stay in the HTML). */
export function NewsFilter({ tags, all }: { tags: string[]; all: string }) {
  const [on, setOn] = useState("");
  useEffect(() => {
    document.querySelectorAll<HTMLElement>(".nrow").forEach((r) => (r.style.display = !on || r.dataset.tag === on ? "" : "none"));
  }, [on]);
  return (
    <div className="nfil" role="group">
      <button type="button" className={on ? "" : "on"} onClick={() => setOn("")}>{all}</button>
      {tags.map((t) => <button key={t} type="button" className={on === t ? "on" : ""} onClick={() => setOn(t)}>{t}</button>)}
    </div>
  );
}
