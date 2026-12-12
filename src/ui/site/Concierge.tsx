"use client";

import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import type { SiteCopy } from "@/config/site-copy";
import { pick, products, freeTools } from "@/mock/site";
import { detectIndustry, type Industry } from "@/lib/catalog";
import { rememberIndustry } from "@/ui/site/Remember";
import { sendSignals } from "@/ui/site/Visitor";
import { Conversation, type CheckupDefs } from "@/ui/site/Conversation";
import { chatCopy } from "@/config/chat-copy";
import { customCopy } from "@/config/custom-copy";
import { needWords as detect, solutionsFor as productFor, type Need } from "@/lib/site-chat-rules";

// Home-page concierge (doc 15 §6ه.1): the agent answers from the approved catalogue and, beside the chat,
// the page shows content matched to the need it detects. Needs detected by keywords; answers come from the free chat (site-chat).
// Needs and their candidate solutions live in one place (src/lib/site-chat-rules.ts); the panel keeps only those
// sold to the visitor's industry (glass quotes ≠ metal quotes).

/** The live industries the chat can recognise (rows in the catalogue), as the layout passes them. */
export type ChatIndustry = Pick<Industry, "slug" | "icon" | "name" | "keywords">;

export function Concierge({ locale, c, brand, checkups, visitorIndustry, llm, industries: liveIndustries }: { locale: string; c: SiteCopy; brand: string; checkups: CheckupDefs; visitorIndustry?: string; llm?: boolean; industries: ChatIndustry[] }) {
  const [needs, setNeeds] = useState<Need[]>([]);
  const [industry, setIndustry] = useState<string | null>(null);
  const router = useRouter();
  // The conversation is the check-up's second door: it answers the pain, then measures it for this firm.
  const heard = (text: string) => {
    const found = detect.find(([, re]) => re.test(text))?.[0];
    if (found) setNeeds((n) => (n.includes(found) ? n : [found, ...n]));
    const slug = detectIndustry(text, liveIndustries);
    const ind = liveIndustries.find((i) => i.slug === slug);
    if (ind) {
      // Detected industry becomes the visitor's industry site-wide (header, home, solutions).
      setIndustry(ind.slug);
      if (rememberIndustry(ind.slug)) router.refresh();
    }
    // what the visitor says is kept as a search on their visitor record (only after "accept all": server rule)
    void sendSignals({ search: text.slice(0, 120), industry: ind?.slug ?? null, locale });
    // No canned answers with unsourced numbers (Javad 2026-12-11): the free chat answers from the catalogue.
    return null;
  };
  const sector = industry ?? visitorIndustry;
  const matched = [...new Set(needs.flatMap((n) => productFor[n]))]
    .map((s) => products.find((p) => p.slug === s)!)
    .filter((p) => (sector ? p.industries.includes(sector) : p.slug !== "drawing-quote" && p.slug !== "compliance-pack" && p.slug !== "field-reports"));
  return (
    <div className="concierge">
      <div className="chatbox">
        <div className="row" style={{ marginBottom: 8 }}>
          <span className="badge ai">✦ AI</span>
          <b>{c.chat.title}</b>
        </div>
        <p className="muted small">{c.chat.disclosure} {chatCopy(locale).privacy}</p>
        <Conversation defs={checkups} industry={visitorIndustry} locale={locale} entrance="home" source="home" c={c} brand={brand} llm={llm} onUserText={heard} free greeting={c.chat.hello.replace("{brand}", brand)} />
        {/* a problem we do not list: the dedicated solution entry (Javad 2026-12-12) */}
        <Link className="cs-chat" href={`/${locale}/transformation#custom`}>✦ {customCopy(locale).chat} →</Link>
      </div>
      <div className="live">
        <div className="muted small" style={{ fontWeight: 700 }}>✦ {c.chat.live}</div>
        {industry && (() => {
          const i = liveIndustries.find((x) => x.slug === industry);
          if (!i) return null;
          return <Link href={`/${locale}/hub/${i.slug}`} className="tile fade-in"><div className="row"><span className="ico">{i.icon}</span><b>{pick(i.name, locale)}</b><span className="spacer" />→</div></Link>;
        })()}
        {matched.length === 0 && !industry && <div className="card empty small">{c.chat.liveEmpty}</div>}
        {matched.map((p) => (
          <Link key={p.slug} href={`/${locale}/market/${p.slug}`} className="tile fade-in">
            <div className="row"><span className="ico">{p.icon}</span><div><b>{pick(p.name, locale)}</b><div className="muted small">{pick(p.kind, locale)} · ★ {p.rating}</div></div></div>
            <div className="small">{pick(p.outcome, locale)}</div>
            <div className="small"><b>{c.market.from} €{p.plans[0].price}</b>{c.market.per}</div>
          </Link>
        ))}
        {matched.length > 0 && <div className="tile fade-in small">{freeTools[0].icon} {pick(freeTools[0].name, locale)}</div>}
      </div>
    </div>
  );
}
