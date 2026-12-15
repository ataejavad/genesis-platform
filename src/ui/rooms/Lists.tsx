import { fmtEur } from "@/config/portal-copy";
import { roomCopy } from "@/config/room-copy";
import type { missionsFor, roomsFor } from "@/server/rooms";
import { stopMission } from "./actions";

const fill = (s: string, v: Record<string, string | number>) => s.replace(/\{(\w+)\}/g, (_, k: string) => String(v[k] ?? ""));
const ICON: Record<string, string> = { request: "⚖️", direct: "🤝", project: "📁" };
const TONE: Record<string, string> = { submitted: "warn", working: "info", "input-required": "ok", completed: "", canceled: "" };

export function MissionList({ list, lang, base }: { list: Awaited<ReturnType<typeof missionsFor>>; lang: string; base: string }) {
  const t = roomCopy(lang);
  if (!list.length) return <div className="card empty-state"><p className="muted">{t.missionEmpty}</p><a className="btn primary" href="/portal?ask=mission">＋ {t.newMission}</a></div>;
  return (
    <div className="room-list">
      {list.map((m) => (
        <div key={m.id} className="card room-item">
          <div className="room-item-main">
            <div className="row-between"><b>🎯 {m.title}</b><span className={`badge ${TONE[m.status] ?? ""}`}>{t.mstatus[m.status]}</span></div>
            {!m.need.startsWith(m.title.replace(/…$/, "")) || m.need.length > m.title.length + 2 ? <p className="small muted">{m.need.length > 180 ? `${m.need.slice(0, 177)}…` : m.need}</p> : null}
            <div className="room-tags small">
              <span>{fill(t.missionMeta, { s: m.suppliers, o: m.offers })}</span>
              {m.maxPriceEur != null && <span>· {fill(t.budget, { eur: fmtEur(m.maxPriceEur, lang) })}</span>}
              {m.byDate && <span>· {fill(t.byDate, { date: m.byDate.toLocaleDateString(lang === "fa" ? "fa-IR" : lang) })}</span>}
            </div>
          </div>
          <div className="room-item-act">
            {(m.chosenRoomId ?? m.roomId) && <a className="btn sm" href={`${base}/${m.chosenRoomId ?? m.roomId}`}>{t.open}</a>}
            {["submitted", "working", "input-required"].includes(m.status) && (
              <form action={stopMission.bind(null, m.id)}><button className="btn sm ghost">{t.cancel}</button></form>
            )}
          </div>
        </div>
      ))}
    </div>
  );
}

export function RoomList({ list, lang, base, side }: { list: Awaited<ReturnType<typeof roomsFor>>; lang: string; base: string; side: "customer" | "partner" | "us" }) {
  const t = roomCopy(lang);
  if (!list.length) return <div className="card empty-state"><p className="muted">{t.roomsEmpty}</p></div>;
  const lastLine = (r: (typeof list)[number]) => {
    if (!r.last) return "";
    if (r.last.event) return fill(t.events[r.last.event] ?? r.last.event, { need: "", letter: "", title: "", price: "", basis: "", days: "", note: "", ...Object.fromEntries(Object.entries(r.last.data).filter(([, x]) => typeof x === "string" || typeof x === "number")) as Record<string, string | number> }).replace(/[:.]\s*$/, "");
    return r.last.text.replaceAll("⟦contact⟧", t.contact).replaceAll("⟦name⟧", t.name);
  };
  return (
    <div className="room-list">
      {list.map((r) => (
        <a key={r.id} className={`card room-item link${r.status === "closed" ? " closed" : ""}`} href={`${base}/${r.id}`}>
          <div className="room-item-main">
            <div className="row-between">
              <b>{ICON[r.kind]} {r.title}</b>
              <span>
                {r.invited && <span className="badge warn">{t.invited}</span>}
                {r.unread > 0 && <span className="badge ok">{fill(t.unread, { n: r.unread })}</span>}
                {side === "us" && r.held > 0 && <span className="badge bad">held {r.held}</span>}
              </span>
            </div>
            <div className="small muted">{t.kinds[r.kind]}{side === "partner" ? ` · ${fill(t.client, { code: r.customerCode })}` : ""} · {new Date(r.lastAt).toLocaleDateString(lang === "fa" ? "fa-IR" : lang)}</div>
            <p className="small room-last">{lastLine(r).slice(0, 140)}</p>
          </div>
        </a>
      ))}
    </div>
  );
}
