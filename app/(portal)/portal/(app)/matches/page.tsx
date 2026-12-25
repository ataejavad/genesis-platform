import { exchangeCopy } from "@/config/exchange-copy";
import { getDb } from "@/db";
import { requireCustomer } from "@/lib/portal-auth";
import { claimPost, myExchange } from "@/server/exchange";
import { partnerForUser } from "@/server/partners";
import { Matches } from "@/ui/exchange/Matches";
import { TwoDoors } from "@/ui/exchange/TwoDoors";

// Needs and offers (Javad 2026-12-25): one page to follow what the company posted and say yes or no to matches.
// The conversation itself stays in the one chat on the home page; this page is for follow-up, not a second chat.
export default async function MatchesPage({ searchParams }: { searchParams: Promise<{ claim?: string; t?: string }> }) {
  const sp = await searchParams;
  const { user, org, lang, viewingAs } = await requireCustomer();
  const db = getDb();
  const c = exchangeCopy(lang);
  let note: string | null = null;
  if (sp.claim && sp.t && !viewingAs) {
    const partner = await partnerForUser(db, user.id);
    note = await claimPost(db, { type: "user", id: user.id }, { orgId: org.id, partnerId: partner?.id ?? null }, sp.claim, sp.t).then(() => c.matches.claimed).catch(() => c.matches.claimBad);
  }
  const mine = await myExchange(db, { orgId: org.id }, lang);
  return (
    <main className="stack" style={{ gap: 20, maxWidth: 920 }}>
      <div>
        <h1>{c.matches.title}</h1>
        <p className="muted">{c.matches.sub}</p>
      </div>
      {note && <div className="callout ai">{note}</div>}
      <details className="card" open={mine.posts.length === 0}>
        <summary><b>+ {c.matches.newPost}</b></summary>
        <div style={{ marginTop: 12 }}><TwoDoors lang={lang} mode="portal" matchesHref="/portal/matches" compact /></div>
      </details>
      <Matches lang={lang} side="portal" posts={mine.posts.map((p) => ({ ...p, expiresAt: p.expiresAt.toISOString() }))} intros={mine.intros} roomsHref="/portal/rooms" />
    </main>
  );
}
