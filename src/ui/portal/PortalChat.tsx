"use client";

import { appsCopy } from "@/config/apps-copy";
import { Stack3D } from "@/ui/door3d/Stack3D";
import { offeringsCopy } from "@/config/offerings-copy";
import { type ReactNode, useEffect, useRef, useState, useTransition } from "react";
import type { PartnerCopy } from "@/config/partner-copy";
import type { PortalCopy } from "@/config/portal-copy";
import { brainCopy } from "@/config/brain-copy";
import { roomCopy } from "@/config/room-copy";
import { greeting, workspaceCopy } from "@/config/workspace-copy";
import type { PersonaPanel } from "@/server/brain";
import type { PartnerCard } from "@/server/partner-chat";
import type { Card } from "@/server/portal-chat";
import { PartnerCardView } from "../partner/PartnerCards";
import * as partnerActions from "../partner/actions";
import * as portalActions from "./actions";
import { CardView } from "./Cards";
import { Rich } from "./WorkspaceCards";
import { useFold } from "./useFold";

type AnyCard = Card | PartnerCard;
type Msg = { role: "user" | "assistant"; text: string; cards?: AnyCard[] };
type Thread = { id: string; title: string };
type RoomLink = { id: string; title: string; kind: string; unread: number };
type Common = { lang: string; name: string; threads: Thread[]; waiting?: ReactNode; /** the two-door chat (offer / need) as starter in the empty state */ doors?: ReactNode; apps?: ReactNode; autoAsk?: string; panel?: PersonaPanel & { href: string }; rooms?: RoomLink[]; roomsHref?: string };
type Props = ({ kind: "portal"; t: PortalCopy; prefill?: string } | { kind: "partner"; t: PartnerCopy }) & Common;

const SPEECH_LANG: Record<string, string> = { it: "it-IT", en: "en-GB", de: "de-DE", fa: "fa-IR" };
const ACCEPT = ".pdf,.png,.jpg,.jpeg,.webp,.txt,.csv,.md,.docx,.xlsx";

/**
 * The chat workspace (Javad 2026-10-25, redesigned 2026-12-15 "like Claude or ChatGPT"): one conversation where
 * customers and partners ask anything, send and receive files, see their contract and payments. A greeting with
 * suggestion tiles while it is empty, earlier conversations on the side, the answer with live cards from their own
 * data, a composer that takes text, voice and files (also dropped anywhere on the conversation).
 */
export function PortalChat(props: Props) {
  const { t, lang, name, threads: initialThreads, waiting } = props;
  const w = workspaceCopy(lang);
  const b = brainCopy(lang);
  const panel = props.panel;
  const side = props.kind;
  const { sendMessage, loadThread } = side === "portal" ? portalActions : partnerActions;
  const sendFileAction = side === "portal" ? portalActions.sendFile : partnerActions.sendFile;
  const [threads, setThreads] = useState(initialThreads);
  const [threadId, setThreadId] = useState<string | null>(null);
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [input, setInput] = useState(props.kind === "portal" ? (props.prefill ?? "") : "");
  const [file, setFile] = useState<File | null>(null);
  const [listening, setListening] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [sideOpen, setSideOpen] = useState(false);
  const [sideFolded, toggleSide] = useFold("chats");
  const [panelFolded, togglePanel] = useFold("persona");
  const [pending, start] = useTransition();
  const log = useRef<HTMLDivElement>(null);
  const box = useRef<HTMLTextAreaElement>(null);
  const picker = useRef<HTMLInputElement>(null);
  const asked = useRef(false);
  const empty = msgs.length === 0;

  useEffect(() => {
    log.current?.scrollTo({ top: log.current.scrollHeight, behavior: "smooth" });
  }, [msgs, pending]);

  // the composer grows with the text, up to a limit
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(220, el.scrollHeight)}px`;
  }, [input, empty]);

  const remember = (id: string, title: string) => {
    if (!threadId) setThreads((ts) => [{ id, title: title.slice(0, 80) }, ...ts]);
    setThreadId(id);
  };

  const send = (text: string) => {
    const q = text.trim();
    if (pending) return;
    if (file) return sendFile(file, q);
    if (!q) return;
    setInput("");
    setMsgs((m) => [...m, { role: "user", text: q }]);
    start(async () => {
      const r = await sendMessage(threadId, q);
      if (!r) return;
      setMsgs((m) => [...m, { role: "assistant", text: r.text, cards: r.cards }]);
      remember(r.threadId, q);
    });
  };

  // a link from an email ("new file from us") opens the conversation with that question asked
  useEffect(() => {
    const tile = props.autoAsk ? w.tiles[side].find((x) => x.ask && props.autoAsk === "files" && x.icon === "📁") : null;
    const ask = tile?.ask ?? (props.autoAsk === "build" ? b.build.ask : props.autoAsk === "apps" ? appsCopy(lang).ask : props.autoAsk === "mission" && side === "portal" ? roomCopy(lang).mission.ask : props.autoAsk === "packages" ? offeringsCopy(lang).ask : null);
    if (ask && !asked.current) {
      asked.current = true;
      send(ask);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function sendFile(f: File, note: string) {
    setFile(null);
    setInput("");
    setMsgs((m) => [...m, { role: "user", text: note ? `📎 ${f.name}\n${note}` : `📎 ${f.name}` }]);
    const form = new FormData();
    form.set("file", f);
    if (note) form.set("note", note);
    start(async () => {
      const r = await sendFileAction(threadId, form);
      if (picker.current) picker.current.value = "";
      if (!r) return;
      setMsgs((m) => [...m, { role: "assistant", text: r.text, cards: r.cards }]);
      remember(r.threadId, `📎 ${f.name}`);
    });
  }

  const open = (id: string) =>
    start(async () => {
      const m = await loadThread(id);
      if (!m) return;
      setThreadId(id);
      setMsgs(m);
      setSideOpen(false);
    });

  const fresh = () => {
    setThreadId(null);
    setMsgs([]);
    setFile(null);
    setSideOpen(false);
  };

  function listen() {
    const W = window as unknown as { SpeechRecognition?: new () => SpeechRec; webkitSpeechRecognition?: new () => SpeechRec };
    const Rec = W.SpeechRecognition ?? W.webkitSpeechRecognition;
    if (!Rec) return;
    const rec = new Rec();
    rec.lang = SPEECH_LANG[lang] ?? "en-GB";
    rec.interimResults = false;
    rec.onresult = (e) => send(e.results[0][0].transcript);
    rec.onend = () => setListening(false);
    setListening(true);
    rec.start();
  }

  const note = (text: string) => setMsgs((m) => [...m, { role: "assistant", text }]);

  const composer = (
    <form className="wcomposer" onSubmit={(e) => { e.preventDefault(); send(input); }}>
      {file && (
        <div className="wattached">
          <span className="wfile-ico" aria-hidden>{(file.name.split(".").pop() ?? "").slice(0, 4).toUpperCase()}</span>
          <span className="grow">{file.name}</span>
          <button type="button" className="wicon" aria-label="×" onClick={() => setFile(null)}>×</button>
        </div>
      )}
      <label className="sr-only" htmlFor="ws-input">{w.placeholder[side]}</label>
      <textarea
        id="ws-input"
        ref={box}
        rows={1}
        value={input}
        placeholder={w.placeholder[side]}
        onChange={(e) => setInput(e.target.value)}
        onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(input); } }}
        onPaste={(e) => { const f = e.clipboardData.files?.[0]; if (f) { e.preventDefault(); setFile(f); } }}
      />
      <div className="wtools">
        <input ref={picker} type="file" hidden accept={ACCEPT} onChange={(e) => { const f = e.target.files?.[0]; if (f) setFile(f); }} />
        <button type="button" className="wicon" onClick={() => picker.current?.click()} aria-label={w.attach} title={w.attach} disabled={pending}>＋</button>
        <span className="spacer" />
        <button type="button" className={`wicon${listening ? " on" : ""}`} onClick={listen} aria-label={t.speak} title={t.speak} aria-pressed={listening}>🎤</button>
        <button className="wsend" disabled={pending || (!input.trim() && !file)} aria-label={t.send} title={t.send}>↑</button>
      </div>
    </form>
  );

  return (
    <div
      className={`ws${sideOpen ? " side-open" : ""}${panel ? " has-panel" : ""}${sideFolded ? " side-folded" : ""}${panel && panelFolded ? " panel-folded" : ""}`}
      onDragOver={(e) => { if (e.dataTransfer.types.includes("Files")) { e.preventDefault(); setDragging(true); } }}
      onDragLeave={(e) => { if (e.currentTarget === e.target) setDragging(false); }}
      onDrop={(e) => { e.preventDefault(); setDragging(false); const f = e.dataTransfer.files?.[0]; if (f) setFile(f); }}
    >
      <aside className="ws-side" aria-label={t.history}>
        <button className="ws-new" onClick={fresh}><span aria-hidden>✎</span> {w.newChat}</button>
        <div className="ws-quick">
          {w.tiles[side].slice(2).map((x) => (
            <button key={x.title} className="ws-link" onClick={() => { fresh(); send(x.ask); }} disabled={pending}><span aria-hidden>{x.icon}</span> {x.title}</button>
          ))}
        </div>
        {(props.roomsHref && (side === "portal" || (props.rooms?.length ?? 0) > 0)) && (
          <>
            <div className="ws-label">{roomCopy(lang).tabs.rooms}</div>
            <nav>
              {side === "portal" && <button className="ws-link" onClick={() => { fresh(); send(roomCopy(lang).mission.ask); }} disabled={pending}><span aria-hidden>🎯</span> {roomCopy(lang).mission.tile}</button>}
              {(props.rooms ?? []).slice(0, 6).map((r) => (
                <a key={r.id} className="ws-link" href={`${props.roomsHref}/${r.id}`} title={r.title}><span aria-hidden>{r.kind === "request" ? "⚖️" : r.kind === "project" ? "📁" : "🤝"}</span> {r.title}{r.unread > 0 && <span className="badge ok" style={{ marginInlineStart: "auto" }}>{r.unread}</span>}</a>
              ))}
            </nav>
          </>
        )}
        {threads.length > 0 && <div className="ws-label">{w.recent}</div>}
        <nav>
          {threads.map((th) => (
            <button key={th.id} className={`ws-link${th.id === threadId ? " on" : ""}`} onClick={() => open(th.id)} title={th.title}>{th.title}</button>
          ))}
        </nav>
      </aside>
      <button className="ws-sidetoggle" onClick={() => setSideOpen((o) => !o)} aria-expanded={sideOpen} aria-label={t.history}>☰</button>
      {/* wide screens: each side column folds away with its own button (Javad 2026-12-17) */}
      <button className="ws-fold ws-fold-side" onClick={toggleSide} aria-expanded={!sideFolded} aria-label={sideFolded ? w.fold.chatsShow : w.fold.chatsHide} title={sideFolded ? w.fold.chatsShow : w.fold.chatsHide}>
        <span aria-hidden className="ws-fold-ico">{sideFolded ? "☰" : "«"}</span>
      </button>
      {panel && (
        <button className="ws-fold ws-fold-panel" onClick={togglePanel} aria-expanded={!panelFolded} aria-label={panelFolded ? w.fold.personaShow : w.fold.personaHide} title={panelFolded ? w.fold.personaShow : w.fold.personaHide}>
          <span aria-hidden className="ws-fold-ico">{panelFolded ? "🧠" : "»"}</span>
        </button>
      )}

      <section className="ws-main">
        {empty ? (
          <div className="ws-empty">
            {/* the company file as the 3D stack of the site: one lit level per sixth of the Persona that is filled */}
            <div className="ws-stack"><Stack3D mini labels={false} lit={Math.max(1, Math.round(((panel?.completeness ?? 0) / 100) * 6))} /></div>
            <h1>{greeting(lang, name)}</h1>
            <p className="muted">{w.sub[side]}</p>
            {props.doors && <div className="ws-doors">{props.doors}</div>}
            {composer}
            {panel && <button className="ws-build" onClick={() => send(b.build.ask)} disabled={pending}><span aria-hidden>✦</span><span><b>{side === "partner" ? b.partner.tile : b.build.tile}</b><small>{panel.completeness}% {b.panel.complete}{panel.fresh ? ` · ${b.panel.fresh.replace("{n}", String(panel.fresh))}` : ""}</small></span><span aria-hidden className="ws-build-go">→</span></button>}
            <div className="ws-tiles">
              {w.tiles[side].map((x) => (
                <button key={x.title} className="ws-tile" onClick={() => send(x.ask)} disabled={pending}><span aria-hidden>{x.icon}</span>{x.title}</button>
              ))}
            </div>
            {props.apps && <div className="ws-waiting">{props.apps}</div>}
            {waiting && <div className="ws-waiting"><div className="ws-label">{w.waiting}</div>{waiting}</div>}
            <div className="ws-disclosure muted">✦ {w.disclosure[side]}</div>
          </div>
        ) : (
          <>
            <div className="ws-log" ref={log} aria-live="polite">
              {msgs.map((m, i) => (
                <div key={i} className={`ws-turn ${m.role} fade-in`}>
                  {m.role === "user" ? (
                    <div className="ws-you">{m.text}</div>
                  ) : (
                    <div className="ws-ai">
                      <img src="/brand/symbol.svg" alt="" width={24} height={24} className="ws-avatar" />
                      <div className="ws-body">
                        <div className="ws-text"><Rich text={m.text} /></div>
                        {m.cards?.map((c, j) => (
                          <div key={j} className="pcardwrap">
                            {props.kind === "portal" ? <CardView card={c as Card} t={props.t} lang={lang} onDone={note} onSend={send} /> : <PartnerCardView card={c as PartnerCard} t={props.t} lang={lang} onDone={note} onSend={send} />}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              ))}
              {pending && (
                <div className="ws-turn assistant">
                  <div className="ws-ai"><img src="/brand/symbol.svg" alt="" width={24} height={24} className="ws-avatar" /><div className="ws-typing" aria-label={t.thinking}><span /><span /><span /></div></div>
                </div>
              )}
            </div>
            <div className="ws-dock">
              {composer}
              <div className="ws-disclosure muted">✦ {w.disclosure[side]}</div>
            </div>
          </>
        )}
        {dragging && <div className="ws-drop" aria-hidden><div>📎 {w.drop}</div></div>}
      </section>
      {panel && (
        <aside className="ws-panel" aria-label={side === "partner" ? b.partner.title : b.panel.title}>
          <div className="ws-label">{side === "partner" ? b.partner.title : b.panel.title}</div>
          <div className="ws-panel-meter"><span className="num">{panel.completeness}%</span> <span className="muted small">{b.panel.complete}</span></div>
          <div className="wmeter" aria-hidden><span style={{ width: `${panel.completeness}%` }} /></div>
          <ul className="wchapters">
            {panel.chapters.map((ch) => <li key={ch.id}><span>{ch.icon} {ch.name}</span><em>{ch.n ? (ch.from ?? "") : "—"}</em></li>)}
          </ul>
          {panel.fresh > 0 && <a className="ws-panel-fresh small" href={panel.href}>🧠 {b.panel.fresh.replace("{n}", String(panel.fresh))}</a>}
          <button className="btn ws-panel-build" onClick={() => send(b.build.ask)} disabled={pending}>{b.panel.build}</button>
          <a className="btn sm ghost" href={panel.href}>{b.panel.open} →</a>
        </aside>
      )}
    </div>
  );
}

type SpeechRec = {
  lang: string;
  interimResults: boolean;
  onresult: (e: { results: { [i: number]: { [j: number]: { transcript: string } } } }) => void;
  onend: () => void;
  start: () => void;
};
