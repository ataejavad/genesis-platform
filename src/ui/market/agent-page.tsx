import { marketCopy } from "@/config/market-copy";
import type { Db } from "@/db";
import { pickLang } from "@/lib/exchange-rules";
import { flagOf } from "@/lib/catalog";
import { getCatalog } from "@/server/catalog";
import { listAreas, type Viewer } from "@/server/exchange";
import { myAgents } from "@/server/market";
import { AgentPanel } from "./AgentPanel";

/** "My agent" in both dashboards: what the company's agents found, set-up, and its own outside agent's key. */
export async function AgentPage({ db, viewer, lang, side, home }: { db: Db; viewer: Viewer; lang: string; side: "portal" | "partner"; home: string | null }) {
  const c = marketCopy(lang);
  const [mine, areaRows, cat] = await Promise.all([myAgents(db, viewer, lang), listAreas(db), getCatalog(db)]);
  const names = new Intl.DisplayNames([lang], { type: "region" });
  const codes = [...new Set([...(home ? [home] : []), ...cat.sites.map((s) => s.country.toUpperCase())])].filter((x) => /^[A-Z]{2}$/.test(x));
  const base = (process.env.APP_URL ?? "").replace(/\/$/, "");
  const locale = { it: "it-it", de: "de-de", fa: "fa-ir" }[lang] ?? "en-gb";
  return (
    <main className="stack" style={{ gap: 20, maxWidth: 980 }}>
      <div>
        <h1>{c.agent.nav}</h1>
        <p className="muted">{c.agent.sub} <a className="link" href={`/${locale}/persona/marketplace`}>{c.eyebrow} ↗</a></p>
      </div>
      <AgentPanel c={c} lang={lang} side={side} agents={mine.agents} hits={mine.hits} areas={areaRows.filter((a) => a.open).map((a) => ({ slug: a.slug, name: pickLang(a.name, lang) }))} countries={codes.map((code) => ({ code, label: `${flagOf(code)} ${names.of(code) ?? code}` }))} mcpUrl={`${base}/api/mcp`} apiUrl={`${base}/api/v1/market`} />
    </main>
  );
}
