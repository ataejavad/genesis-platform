import { MEDIA, THEME_LABEL } from "@/config/media";
import { getDb } from "@/db";
import { providerStatus } from "@/providers/registry";
import { agentStatus } from "@/server/agents";
import { ctaLink, hookIssues, linkedinPostingOn, mediaKpi, mediaList, personalFallback } from "@/server/media";
import { PageHead } from "@/ui/Shell";
import { AgentControls, RunJob } from "../agents/Forms";
import { approve, edit, linkedinPosting, posted, recordReach, reject } from "./actions";

export const dynamic = "force-dynamic";

const when = (d: Date | null) => (d ? new Intl.DateTimeFormat("en-GB", { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Rome" }).format(d) : "–");
const BADGE: Record<string, string> = { draft: "warn", approved: "ai", handed: "warn", posted: "ok", sent: "ok", rejected: "gray", skipped: "gray", sending: "ai" };
const ICON: Record<string, string> = { linkedin: "💼", youtube: "🎬", newsletter: "📬" };

// Media engine (doc 11): the week's pieces, what waits for Javad, and what the media brings against the 6-month goal.
export default async function Media() {
  const db = getDb();
  const [k, rows, agent, linkedinOn] = await Promise.all([mediaKpi(db), mediaList(db), agentStatus(db, "media-writer"), linkedinPostingOn(db)]);
  const social = providerStatus("social");
  const email = providerStatus("email");
  const pct = (a: number, b: number) => `${Math.min(100, Math.round((a / b) * 100))}%`;
  const last = k.reach[0];
  // weeks before the first recorded week (before the page existed) are not missing
  const firstWeek = k.reach.at(-1)?.week;
  const reachDue = Boolean(firstWeek && k.reachWeekDue >= firstWeek) && k.reach.every((r) => r.week !== k.reachWeekDue || !r.page);
  const plus = (n: number | null | undefined) => (n == null ? "" : n >= 0 ? ` (+${n})` : ` (${n})`);
  return (
    <main>
      <PageHead
        title="Media"
        crumbs="Cockpit › Growth"
        sub={`Newsletter = the list we own; LinkedIn feeds it: every post goes out on the company page AND your profile, opening with a concrete customer problem. Monday 07:00 the media writer drafts the week, and every working day without a post (none planned or you rejected it) gets one fresh post at 07:15; you approve on the phone or here; pieces go out at their slot (Rome time). Goal by ${MEDIA.goals.by}: ${MEDIA.goals.subscribers} subscribers, ${MEDIA.goals.checkupsPerMonth} check-ups a month from media.`}
        actions={<div className="row" style={{ gap: 6 }}><RunJob id="media.today" label="✍️ One post now" /><RunJob id="media.drafts" label="Write the week" /></div>}
      />
      <section className="grid g4" style={{ marginBottom: 18 }}>
        <div className="card stat"><div className="label">Newsletter subscribers (confirmed)</div><div className="value">{k.subscribers} <span className="muted small">/ {k.subscribersGoal} · {pct(k.subscribers, k.subscribersGoal)}</span></div><div className="muted small">+{k.newSubscribers30} in 30 days</div></div>
        <div className="card stat"><div className="label">Check-ups from media, this month</div><div className="value">{k.checkupsFromMedia} <span className="muted small">/ {k.checkupsGoal}</span></div></div>
        <div className="card stat"><div className="label">Published this month</div><div className="value">{k.publishedMonth}</div><div className="muted small">{k.lastIssue ? `last issue to ${k.lastIssue.recipients} people` : "no issue sent yet"}</div></div>
        <div className="card stat"><div className="label">Waiting for you</div><div className="value">{k.drafts + k.handed}</div><div className="muted small">{k.drafts} to approve · {k.handed} to post · {k.approved} scheduled</div></div>
      </section>
      <section className="card" style={{ marginBottom: 18 }}>
        <div className="row" style={{ justifyContent: "space-between", flexWrap: "wrap", gap: 8 }}>
          <div className="small">
            <b>LinkedIn posting</b> · {linkedinOn ? <span className="badge ok">on</span> : <span className="badge warn">paused</span>} · by <b>{social.label}</b>
            <div className="muted small">{linkedinOn ? "Approved posts go out at their slot." : "Approved posts wait; nothing reaches LinkedIn or your phone. Posts older than 4 days step aside when you switch it on."}</div>
          </div>
          <form action={linkedinPosting}><input type="hidden" name="on" value={linkedinOn ? "0" : "1"} /><button className={`btn sm ${linkedinOn ? "" : "ok"}`}>{linkedinOn ? "⏸ Pause LinkedIn posting" : "▶ Start LinkedIn posting"}</button></form>
        </div>
      </section>
      <section id="reach" className="card" style={{ marginBottom: 18 }}>
        <div className="row" style={{ justifyContent: "space-between", flexWrap: "wrap", gap: 8 }}>
          <b>LinkedIn reach per week</b>
          <span className="muted small">
            {last ? <>Week of {last.week}: page {last.page?.impressions ?? "–"} impressions · {last.page?.followers ?? "–"} followers{plus(last.page?.newFollowers)} · your profile {last.personal?.impressions ?? "–"} impressions</> : "No numbers yet"}
            {reachDue && <> · <span className="badge warn">week of {k.reachWeekDue} missing</span></>}
          </span>
        </div>
        <p className="muted small" style={{ marginTop: 6 }}>LinkedIn has no free analytics API: once a week (Monday) copy last week&apos;s numbers from the page&apos;s Analytics and your profile&apos;s &quot;Post impressions&quot;. Goal: followers and impressions up every week.</p>
        {k.reach.length > 0 && (
          <table className="small" style={{ width: "100%", marginTop: 8 }}>
            <thead><tr><th align="left">Week</th><th>Page impressions</th><th>Page followers</th><th>Reactions</th><th>Comments</th><th>Clicks</th><th>Profile impressions</th><th>Profile followers</th></tr></thead>
            <tbody>
              {k.reach.map((r) => (
                <tr key={r.week}>
                  <td>{r.week}</td>
                  <td align="center">{r.page?.impressions ?? "–"}</td>
                  <td align="center">{r.page ? `${r.page.followers}${plus(r.page.newFollowers)}` : "–"}</td>
                  <td align="center">{(r.page?.reactions ?? 0) + (r.personal?.reactions ?? 0)}</td>
                  <td align="center">{(r.page?.comments ?? 0) + (r.personal?.comments ?? 0)}</td>
                  <td align="center">{(r.page?.clicks ?? 0) + (r.personal?.clicks ?? 0)}</td>
                  <td align="center">{r.personal?.impressions ?? "–"}</td>
                  <td align="center">{r.personal ? `${r.personal.followers}${plus(r.personal.newFollowers)}` : "–"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        <details style={{ marginTop: 8 }}>
          <summary className="small" style={{ cursor: "pointer" }}>Record a week</summary>
          <form action={recordReach} className="stack" style={{ gap: 6, marginTop: 6 }}>
            <label className="small">Week (any day in it) <input type="date" name="week" defaultValue={k.reachWeekDue} required /></label>
            {(["linkedin-page", "linkedin-personal"] as const).map((a) => (
              <div key={a} className="row" style={{ gap: 4, flexWrap: "wrap", alignItems: "center" }}>
                <span className="small" style={{ minWidth: 110 }}>{a === "linkedin-page" ? "Company page" : "Your profile"}</span>
                {["impressions", "followers", "reactions", "comments", "clicks", "posts"].map((x) => (
                  <input key={x} name={`${a}:${x}`} type="number" min={0} placeholder={x} aria-label={`${a} ${x}`} style={{ width: 100 }} />
                ))}
              </div>
            ))}
            <button className="btn sm">Save numbers</button>
          </form>
        </details>
      </section>
      <section className="card" style={{ marginBottom: 18 }}>
        <div className="row" style={{ justifyContent: "space-between", flexWrap: "wrap", gap: 8 }}>
          <div className="small">
            <b>Media writer</b> · {agent.allowed ? <span className="badge ok">on</span> : <span className="badge warn">{agent.stopped ? "emergency stop" : !agent.enabled ? "off" : "over budget"}</span>} · €{agent.spentEur} of €{agent.budgetEur} this month ·
            {" "}LinkedIn: <b>{social.label}</b> · Newsletter email: <b>{email.connected ? email.label : "no sender (mails wait in Outbox)"}</b>
          </div>
          <AgentControls id="media-writer" enabled={agent.enabled} paused={agent.paused} budget={agent.budgetEur} />
        </div>
        <p className="muted small" style={{ marginTop: 8 }}>Open and click rates are not measured yet; reach is counted by subscribers and check-ups that arrive through the links in the posts (?from=media-…).</p>
      </section>
      <div className="stack">
        {rows.map((p) => (
          <details key={p.id} id={p.id} className="card" open={p.status === "draft" || p.status === "handed"}>
            <summary className="row" style={{ gap: 8, flexWrap: "wrap", cursor: "pointer" }}>
              <span>{ICON[p.channel]}</span>
              <b>{p.title}</b>
              <span className="muted small">{p.week} · {p.lang} · {THEME_LABEL[p.theme as keyof typeof THEME_LABEL] ?? p.theme}{p.writer === "rules" ? " · rule-based" : ""}</span>
              <span className={`badge ${BADGE[p.status] ?? "gray"}`}>{p.status === "handed" ? "post it now" : p.status}</span>
              <span className="muted small">{p.status === "sent" ? `sent ${when(p.publishedAt)} to ${p.recipients}` : `slot ${when(p.scheduledFor)}`}</span>
            </summary>
            <div className="grid g2" style={{ marginTop: 10 }}>
              <div className="stack" style={{ gap: 6 }}>
                {["draft", "approved"].includes(p.status) ? (
                  <form action={edit} className="stack" style={{ gap: 6 }}>
                    <input type="hidden" name="id" value={p.id} />
                    <input name="title" defaultValue={p.title} aria-label="Title" />
                    {p.channel === "linkedin" && <span className="muted small">🏢 Company page (&quot;we&quot;)</span>}
                    <textarea name="body" defaultValue={p.body} rows={12} aria-label="Text" />
                    {p.channel === "linkedin" && (
                      <>
                        <span className="muted small">👤 Your profile (&quot;I&quot;)</span>
                        <textarea name="bodyPersonal" defaultValue={p.bodyPersonal ?? personalFallback(p.body)} rows={10} aria-label="Personal profile text" />
                      </>
                    )}
                    <button className="btn sm">Save text{p.status === "approved" ? " (needs approval again)" : ""}</button>
                  </form>
                ) : (
                  <>
                    <pre className="small" style={{ whiteSpace: "pre-wrap" }}>{p.body}</pre>
                    {p.channel === "linkedin" && <pre className="small muted" style={{ whiteSpace: "pre-wrap" }}>👤 {p.bodyPersonal ?? personalFallback(p.body)}</pre>}
                  </>
                )}
                {p.channel === "linkedin" && ["draft", "approved"].includes(p.status) && hookIssues(p.body).map((h) => <div key={h} className="small"><span className="badge warn">hook</span> {h}</div>)}
                <div className="muted small">Link at the end: <a className="ltr" href={ctaLink(p)}>{p.cta === "checkup" ? "free check-up" : "newsletter sign-up"}</a>{p.sourceUrl && <> · Source: <a href={p.sourceUrl} target="_blank" rel="noreferrer">{p.sourceTitle ?? p.sourceUrl}</a></>}</div>
              </div>
              <div className="stack" style={{ gap: 6 }}>
                {p.bodyFa && <div dir="rtl" className="small" style={{ whiteSpace: "pre-wrap" }}>{p.bodyFa}</div>}
                {p.status === "draft" && (
                  <div className="row" style={{ gap: 6, flexWrap: "wrap" }}>
                    <form action={approve}><input type="hidden" name="id" value={p.id} /><button className="btn sm ok">✅ Approve</button></form>
                    <form action={reject} className="row" style={{ gap: 4 }}><input type="hidden" name="id" value={p.id} /><input name="note" placeholder="Why? (the writer learns)" /><button className="btn sm">❌ Reject</button></form>
                  </div>
                )}
                {p.status === "handed" && (
                  <div className="row" style={{ gap: 6, flexWrap: "wrap" }}>
                    {p.channel === "linkedin" && <a className="btn sm primary" href={MEDIA.linkedinPageComposer} target="_blank" rel="noreferrer">🏢 Company page: open composer, paste the text above</a>}
                    {p.channel === "linkedin" && <a className="btn sm" href={MEDIA.linkedinProfileComposer} target="_blank" rel="noreferrer">👤 Your profile: open composer, paste the 👤 text</a>}
                    <form action={posted}><input type="hidden" name="id" value={p.id} /><input type="hidden" name="op" value="posted" /><button className="btn sm ok">✅ Posted{p.channel === "linkedin" ? " (both)" : ""}</button></form>
                    <form action={posted}><input type="hidden" name="id" value={p.id} /><input type="hidden" name="op" value="skip" /><button className="btn sm">⏭ Skip</button></form>
                  </div>
                )}
                {p.note && <div className="muted small">Note: {p.note}</div>}
              </div>
            </div>
          </details>
        ))}
        {!rows.length && <div className="card muted">Nothing yet. The media writer runs on Monday 07:00, or press “Run now”.</div>}
      </div>
    </main>
  );
}
