import { portalDir } from "@/config/portal-copy";
import { feedbackCopy } from "@/config/feedback-copy";
import { getDb } from "@/db";
import { openSatisfaction, SCORES } from "@/server/aftercare";
import { sendFeedback } from "./actions";

export const dynamic = "force-dynamic";
export const metadata = { title: "Feedback", robots: { index: false, follow: false } };

const ICON: Record<string, string> = { good: "👍", ok: "😐", bad: "👎" };

// 30 days after a monthly service starts the customer gets three links (aftercare.ts). The link opens this page
// with the choice made; Send saves it, with an optional line on what should be better. No login.
export default async function Feedback({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ t?: string; s?: string; done?: string }> }) {
  const { id } = await params;
  const { t = "", s, done } = await searchParams;
  const d = await openSatisfaction(getDb(), id, t);
  if (!d) return <main className="stack" style={{ maxWidth: 560, margin: "60px auto", padding: 16 }}><div className="card">{feedbackCopy("en").gone}</div></main>;
  const lang = (d.locale ?? "en").slice(0, 2);
  const c = feedbackCopy(lang);
  const chosen = (SCORES as readonly string[]).includes(s ?? "") ? s : (d.c.score ?? "good");
  const title = c.title.replace("{company}", d.company).replace("{product}", d.product ?? "");
  if (done) {
    return (
      <main dir={portalDir(lang)} className="stack" style={{ maxWidth: 560, margin: "60px auto", padding: 16 }}>
        <div className="card stack"><h2 style={{ margin: 0 }}>{ICON[done] ?? "✓"} {done === "good" ? c.thanks : c.thanksBad}</h2></div>
      </main>
    );
  }
  return (
    <main dir={portalDir(lang)} className="stack" style={{ maxWidth: 560, margin: "48px auto", padding: 16 }}>
      <form action={sendFeedback} className="card stack">
        <h2 style={{ margin: 0 }}>{title}</h2>
        <input type="hidden" name="id" value={id} />
        <input type="hidden" name="t" value={t} />
        <div className="row" style={{ gap: 8, flexWrap: "wrap" }}>
          {SCORES.map((x) => (
            <label key={x} className="choice" style={{ cursor: "pointer" }}>
              <input type="radio" name="score" value={x} defaultChecked={x === chosen} style={{ width: "auto" }} /> {ICON[x]} {c[x]}
            </label>
          ))}
        </div>
        <label className="field">{c.better}<textarea name="note" rows={3} maxLength={2000} placeholder={c.placeholder} defaultValue={d.c.note ?? ""} /></label>
        <button className="btn primary">{c.send}</button>
      </form>
    </main>
  );
}
