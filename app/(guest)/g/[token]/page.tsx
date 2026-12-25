import { guestCopy } from "@/config/guest-copy";
import { getDb } from "@/db";
import { openInvite } from "@/server/guests";
import { GuestBar } from "@/ui/guest/GuestBar";
import { GuestJoin } from "@/ui/guest/GuestJoin";

export const dynamic = "force-dynamic";

const day = (iso: string, lang: string) => new Intl.DateTimeFormat(lang === "fa" ? "fa-IR" : lang, { dateStyle: "long" }).format(new Date(iso));

/**
 * The private invitation link (guest entry): the need without the company's name, why the person got it, how it
 * works, then "interested" or "not for me". No login, no cookie before the person says yes.
 */
export default async function GuestInvite({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const v = await openInvite(getDb(), token);
  const c = guestCopy(v.lang);
  const dir = v.lang === "fa" ? "rtl" : "ltr";
  // a buyer's link (sale room): the company that sells is named and wrote first
  const b = v.state === "open" && v.role === "buyer" ? c.buyer : null;
  const fill = (x: string) => x.replace("{seller}", v.state === "open" ? v.seller ?? "" : "");
  const note = v.state === "gone" ? c.gone : v.state === "closed" ? c.closedPage : v.state === "declined" ? c.declinedPage : v.state === "joined" ? c.joinedPage : null;
  return (
    <html lang={v.lang} dir={dir}>
      <body>
        <GuestBar />
        <main className="guest-main">
          {v.state !== "open" ? (
            <div className="card stack" style={{ gap: 10 }}>
              <p style={{ margin: 0 }}>{note}</p>
              {v.state === "joined" && <a className="btn primary" href={`/g/room/${v.roomId}`}>{c.openRoom}</a>}
            </div>
          ) : (
            <>
              <div className="stack" style={{ gap: 6 }}>
                <span className="muted small">{b ? b.pageTitle : c.pageTitle}</span>
                <h1 style={{ margin: 0 }}>{b ? v.seller : v.title}</h1>
                <p style={{ margin: 0 }}>{v.name ? `${c.hello.replace("{name}", v.name.split(" ")[0])} ` : ""}{b ? fill(b.lead) : c.lead}</p>
              </div>
              <div className="card stack" style={{ gap: 10 }}>
                <div className="guest-tags">
                  {b ? <span className="badge">{fill(b.offers)}</span> : <span className="badge">{c.company.replace("{code}", v.customerCode)}</span>}
                  {v.byDate && <span className="badge info">{c.byDate.replace("{date}", day(v.byDate, v.lang))}</span>}
                </div>
                <div className="guest-need">{v.need}</div>
                <p className="small muted" style={{ margin: 0 }}>🛡️ {b ? b.private : c.private}</p>
              </div>
              <div className="card stack" style={{ gap: 8 }}>
                <b>{c.how}</b>
                <ol className="guest-steps small">{(b ? b.steps.map(fill) : c.steps).map((s) => <li key={s}>{s}</li>)}</ol>
              </div>
              <GuestJoin token={token} lang={v.lang} name={v.name} email={v.email} codeSent={v.codeSent} seller={v.seller} askEmail={v.askEmail} />
              <div className="guest-fine stack" style={{ gap: 4 }}>
                <span><b>{c.why}:</b> {v.source}</span>
                <span>{b ? b.privacyNote : c.privacyNote}</span>
                <span>{c.expires.replace("{date}", day(v.expiresAt, v.lang))}</span>
              </div>
            </>
          )}
        </main>
      </body>
    </html>
  );
}
