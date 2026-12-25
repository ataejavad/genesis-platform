import { exchangeCopy } from "@/config/exchange-copy";
import { getDb } from "@/db";
import { requirePartner } from "@/lib/partner-auth";
import { myExchange } from "@/server/exchange";
import { Matches } from "@/ui/exchange/Matches";
import { TwoDoors } from "@/ui/exchange/TwoDoors";

// Needs and offers for a supplier: what it posted and the companies that fit (double opt-in, names hidden).
export default async function PartnerMatches() {
  const { partner, lang } = await requirePartner();
  const c = exchangeCopy(lang);
  const mine = await myExchange(getDb(), { partnerId: partner.id }, lang);
  return (
    <main className="stack" style={{ gap: 20, maxWidth: 920 }}>
      <div>
        <h1>{c.matches.title}</h1>
        <p className="muted">{c.matches.sub}</p>
      </div>
      <details className="card" open={mine.posts.length === 0}>
        <summary><b>+ {c.matches.newPost}</b></summary>
        <div style={{ marginTop: 12 }}><TwoDoors lang={lang} mode="partner" matchesHref="/partner/matches" compact /></div>
      </details>
      <Matches lang={lang} side="partner" posts={mine.posts.map((p) => ({ ...p, expiresAt: p.expiresAt.toISOString() }))} intros={mine.intros} roomsHref="/partner/rooms" />
    </main>
  );
}
