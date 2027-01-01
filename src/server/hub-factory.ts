import { and, eq } from "drizzle-orm";
import type { Db } from "@/db";
import { contentItems, industrySites } from "@/db/schema";
import { researchEnabled, researchHub, researchVoice } from "@/agents/hub-research";
import { missingLangs, modelTranslator, translateEnabled, translateResearch, type Translator } from "@/agents/translate";
import { LOCALES, type Locale } from "@/config/locales";
import type { Actor } from "./actor";
import { agentStatus, runAgent } from "./agents";
import { getCatalog, invalidateCatalog, listIndustriesRaw, setSiteStatus } from "./catalog";
import type { HubResearch } from "./hubs";
import { lessonsFor } from "./improve";
import { latestResearch, saveResearch, starterResearch, syncIndustrySites, warmResearch } from "./industry-sites";
import { cacheGet, cacheKey, cachePut } from "./llm-cache";
import { packWriterEnabled, type writeTradePack } from "@/agents/trade-pack-writer";
import { draftTradePacks } from "./trade-factory";
import { loadPackFiles } from "./trades";

/*
 * Hub factory (Javad 2026-12-11): the one template is copied per industry × country by data alone.
 *   row in industry_sites (cockpit) → 1 starter research → 2 research agent (web) → 3 translator → 4 drafts per
 *   language → risk tiers: a new page or changed facts go to Javad, a news refresh or a translation of an approved
 *   page publishes by itself (content-risk.ts) → 5 an industry without a trade pack gets one written from its research and
 *   culture profiles (trade-factory.ts), always approved by a person.
 * Runs daily after the free AI quota resets, and by hand from Cockpit › Markets & hubs. Free quota is small, so each run
 * researches at most FACTORY.researchPerRun sites and translates at most FACTORY.translatePerRun; the rest wait.
 */

export const FACTORY = { researchPerRun: 1, translatePerRun: 2, packsPerRun: 1, retryHours: 24, newSiteRetryHours: 1 };

const DAY = 864e5;
const actor: Actor = { type: "system", id: "hub-factory" };

export type FactoryDeps = {
  research?: (prev: HubResearch, now: Date, lessons: string[]) => Promise<{ research: HubResearch }>;
  /** culture profile on its own (a timed run researches facts first and the voice in a later run) */
  voice?: (prev: HubResearch, now: Date) => Promise<{ research: HubResearch }>;
  translate?: Translator;
  writePack?: typeof writeTradePack;
  /** time this run may take (a web request on Vercel ends at 300 s): a slow research leaves the pack for the next run */
  budgetMs?: number;
  /** tests: run even without a connected model */
  force?: boolean;
  /** industries whose pack is written again although one is already drafted (a new revision of the same draft) */
  redoPacks?: string[];
};

export type FactoryRun = { started: string[]; researched: string[]; translated: string[]; packs: string[]; failed: string[]; waiting: string[]; drafts: number; unchanged: number; blocked: string[] };

const langOf = (l: string) => LOCALES[l as Locale]?.lang ?? l.slice(0, 2);

/** A site is due when it has never been researched, its rhythm passed, or someone asked for it (nextResearchAt). */
export function researchDue(site: { status: string; researchEveryDays: number; nextResearchAt: Date | null; lastResearchAt: Date | null }, researchedAt: string | null, now: Date) {
  if (site.status === "paused") return false;
  if (site.nextResearchAt) return site.nextResearchAt <= now;
  if (!researchedAt) return true;
  return now.getTime() - new Date(`${researchedAt}T00:00:00Z`).getTime() >= site.researchEveryDays * DAY;
}

export async function hubFactory(db: Db, now = new Date(), deps: FactoryDeps = {}): Promise<FactoryRun> {
  const started = Date.now();
  const run: FactoryRun = { started: [], researched: [], translated: [], packs: [], failed: [], waiting: [], drafts: 0, unchanged: 0, blocked: [] };
  const sites = (await db.select().from(industrySites)).filter((s) => s.status !== "paused");
  const naceOf = new Map((await listIndustriesRaw(db)).map((i) => [i.slug, i.nace]));
  let latest = await latestResearch(db);
  const find = (s: { industry: string; country: string }) => latest.find((x) => x.research.industry === s.industry && x.research.country === s.country);

  // 1. a new row gets its empty starter research (names + NACE), so the rest of the line has something to work on
  for (const s of sites.filter((x) => !find(x))) {
    await db.transaction((tx) => saveResearch(tx, actor, starterResearch(s, naceOf.get(s.industry) ?? [], now), "cockpit"));
    if (s.status === "planned") await setSiteStatus(db, actor, s.industry, s.country, "researching");
    run.started.push(`${s.industry}-${s.country}`);
  }
  if (run.started.length) latest = await latestResearch(db);

  // 2. research on the web (switch + budget in the agent registry; free quota → one site per run)
  const canResearch = deps.force || deps.research || researchEnabled();
  // rows someone asked for by hand ("Research now") first, then brand-new rows, then the regular refreshes
  // (a row started from one sentence is both: it goes before every refresh, so the person sees it the same day)
  const rank = (s: (typeof sites)[number]) => {
    const asked = !!s.nextResearchAt && s.nextResearchAt <= now;
    const fresh = !!find(s)?.research.researcher.startsWith("new site");
    // a new site has no page at all yet, so it goes before refreshes of sites that already have one
    return asked && fresh ? 0 : fresh ? 1 : asked ? 2 : 3;
  };
  // a new site that failed waits for its retry time like any other row, so one bad answer does not block the queue
  const resting = (s: (typeof sites)[number]) => !!s.lastError && !!s.nextResearchAt && s.nextResearchAt > now;
  // an industry named in "redo" gets its unsearched or starter research tried again now, even while it rests after a failure
  const due = sites
    .filter((s) => researchDue(s, find(s)?.research.researchedAt ?? null, now) || ((find(s)?.research.researcher.startsWith("new site") || /no web search/.test(find(s)?.research.researcher ?? "")) && (!resting(s) || !!deps.redoPacks?.includes(s.industry))))
    .sort((a, b) => rank(a) - rank(b) || Number(!!a.lastError) - Number(!!b.lastError));
  for (const s of due) {
    const key = `${s.industry}-${s.country}`;
    if (!canResearch || run.researched.length + run.failed.length >= (deps.budgetMs ? FACTORY.researchPerRun : FACTORY.researchPerRun * 3) || !(await agentStatus(db, "hub-research")).allowed) {
      run.waiting.push(key);
      continue;
    }
    const prev = find(s)!.research;
    try {
      const lessons = (await lessonsFor(db, "content").catch(() => [])).map((l) => l.text);
      const doResearch = deps.research ?? ((p: HubResearch, n: Date, l: string[]) => researchHub(p, n, l, deps.budgetMs ? started + deps.budgetMs * 0.85 : undefined));
      // the site row is the master for NACE codes: the research copies them
      const { research } = await runAgent(db, "hub-research", "research", () => doResearch({ ...prev, nace: naceOf.get(s.industry) ?? prev.nace }, now, lessons), { hub: key });
      await db.transaction((tx) => saveResearch(tx, actor, research, "agent"));
      await setSiteStatus(db, actor, s.industry, s.country, s.status === "live" ? "live" : "review", { lastResearchAt: now, nextResearchAt: null, lastError: null });
      run.researched.push(key);
    } catch (err) {
      const msg = err instanceof Error ? err.message.slice(0, 300) : "research failed";
      // a failed run keeps the last research (never blanks a site) and tries again tomorrow; a new site (no page yet)
      // tries again next hour, within the follow-up's daily cap
      await db.update(industrySites).set({ lastError: msg, nextResearchAt: new Date(now.getTime() + (prev.researcher.startsWith("new site") ? FACTORY.newSiteRetryHours : FACTORY.retryHours) * 3600_000) }).where(and(eq(industrySites.industry, s.industry), eq(industrySites.country, s.country)));
      run.failed.push(`${key}: ${msg}`);
    }
  }
  if (run.researched.length) latest = await latestResearch(db);

  // 2b. culture profile for a researched site that has none yet (its own smaller answer, when this run researched nothing)
  const doVoice = deps.voice ?? (deps.research ? undefined : (p: HubResearch, n: Date) => researchVoice(p, n, deps.budgetMs ? started + deps.budgetMs * 0.85 : undefined));
  const needVoice = sites.filter((s) => { const r = find(s)?.research; return r && !r.voice && !r.researcher.startsWith("new site"); });
  // a trade pack that can be written goes first (it needs the run's time); the voice waits for the next run
  const packFirst = deps.budgetMs ? (await packsWaiting(db, latest)) > 0 : false;
  if (doVoice && !packFirst && (deps.force || deps.voice || researchEnabled()) && !run.researched.length && !run.failed.length && needVoice.length && (await agentStatus(db, "hub-research")).allowed) {
    const s = needVoice[0];
    const key = `${s.industry}-${s.country}`;
    try {
      const { research } = await runAgent(db, "hub-research", "voice", () => doVoice(find(s)!.research, now), { hub: key });
      await db.transaction((tx) => saveResearch(tx, actor, research, "agent"));
      run.researched.push(`${key} (voice)`);
      latest = await latestResearch(db);
    } catch (err) {
      run.failed.push(`${key} (voice): ${err instanceof Error ? err.message.slice(0, 300) : "voice research failed"}`);
    }
  } else if (needVoice.length) run.waiting.push(...needVoice.map((s) => `${s.industry}-${s.country} (voice)`));

  // 3. translations for the languages each site is published in (light model, cached per sentence)
  const canTranslate = deps.force || deps.translate || translateEnabled();
  for (const s of sites) {
    const cur = find(s);
    if (!cur) continue;
    const langs = missingLangs(cur.research, [...new Set(s.locales.map(langOf))]);
    if (!langs.length) continue;
    const key = `${s.industry}-${s.country}`;
    if (!canTranslate || run.translated.length >= FACTORY.translatePerRun || !(await agentStatus(db, "translator")).allowed) {
      run.waiting.push(`${key} (${langs.join(", ")})`);
      continue;
    }
    try {
      const cache = {
        get: (lang: string, en: string) => cacheGet(db, cacheKey("translator", lang, en), now),
        put: (lang: string, en: string, text: string, model: string) => cachePut(db, cacheKey("translator", lang, en), "translator", model, text, 180, now),
      };
      const out = await runAgent(db, "translator", "translate", () => translateResearch(cur.research, langs, deps.translate ?? modelTranslator, cache), { hub: key, langs });
      if (await db.transaction((tx) => saveResearch(tx, actor, out.research, "translate"))) run.translated.push(`${key} (${langs.join(", ")}: ${out.stats.filled} new, ${out.stats.cached} cached, ${out.stats.dropped} dropped)`);
    } catch (err) {
      run.failed.push(`${key} translation: ${err instanceof Error ? err.message.slice(0, 200) : "failed"}`);
    }
  }

  // 4. pages: one draft per language; the risk tiers decide who approves
  await warmResearch(db);
  const sync = await syncIndustrySites(db, actor, now);
  Object.assign(run, { drafts: sync.drafts, unchanged: sync.unchanged, blocked: sync.blocked });

  // 5. a new industry's page pack, written natively per language from its research and culture profile (a person approves)
  const timeLeft = !deps.budgetMs || Date.now() - started < deps.budgetMs * 0.35;
  const writer = await agentStatus(db, "trade-pack-writer");
  const writerOn = timeLeft && (deps.force || !!deps.writePack || packWriterEnabled()) && writer.allowed;
  // say why packs wait instead of a bare "next run" (2026-12-31: the monthly budget ran out and nothing said so)
  if (!writer.allowed) run.blocked.push(`pack writer ${writer.stopped ? "held by the emergency stop" : !writer.enabled ? "switched off" : writer.paused ? "paused" : `over its monthly budget (€${writer.spentEur.toFixed(2)} of €${writer.budgetEur}, resets on the 1st)`}`);
  // a run without a time limit (GitHub Actions) writes up to three packs, so one failing trade does not block the rest
  const packs = await draftTradePacks(db, actor, { write: deps.writePack, enabled: writerOn, limit: deps.budgetMs ? FACTORY.packsPerRun : FACTORY.packsPerRun * 3, redo: deps.redoPacks, deadline: deps.budgetMs ? started + deps.budgetMs * 0.85 : undefined });
  run.packs.push(...packs.drafted);
  run.failed.push(...packs.failed);
  run.waiting.push(...packs.waiting.map((w) => `pack ${w}`));
  invalidateCatalog();
  return run;
}

/** Cockpit "Research now": the site is due on the next factory run (or now, when started by hand right after). */
export async function requestResearch(db: Db, by: Actor, industry: string, country: string, now = new Date()) {
  await setSiteStatus(db, by, industry, country, (await getCatalog(db)).sites.find((s) => s.industry === industry && s.country === country)?.status === "live" ? "live" : "researching", { nextResearchAt: now });
}

/** Work the factory should not leave for tomorrow: a row asked for by hand, or a researched industry without a pack. */
export async function factoryWorkWaiting(db: Db, now = new Date()) {
  const sites = (await db.select().from(industrySites)).filter((s) => s.status !== "paused");
  if (sites.some((s) => s.nextResearchAt && s.nextResearchAt <= now)) return "research asked for";
  const all = await latestResearch(db);
  if (sites.some((s) => all.find((x) => x.research.industry === s.industry && x.research.country === s.country)?.research.researcher.startsWith("new site"))) return "new site waiting for research";
  return (await packsWaiting(db, all)) ? "trade pack to write" : null;
}

/** Industries whose research (with a culture profile) is done but that have no trade pack yet. */
async function packsWaiting(db: Db, all?: Awaited<ReturnType<typeof latestResearch>>) {
  const packs = await db.select({ slug: contentItems.slug, status: contentItems.status }).from(contentItems).where(eq(contentItems.type, "trade-pack"));
  const has = new Set([...loadPackFiles().map((p) => p.industry), ...packs.filter((p) => p.status !== "rejected").map((p) => p.slug.replace(/^trade-pack\//, ""))]);
  return (all ?? (await latestResearch(db))).map((x) => x.research).filter((r) => r.voice && !r.researcher.startsWith("new site") && !has.has(r.industry)).length;
}
