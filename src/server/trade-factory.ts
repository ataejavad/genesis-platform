import { and, eq, gte } from "drizzle-orm";
import type { Db } from "@/db";
import { agentRuns, contentItems, industrySites } from "@/db/schema";
import { writeTradePack } from "@/agents/trade-pack-writer";
import { LOCALES, type Locale } from "@/config/locales";
import type { Actor } from "./actor";
import { runAgent } from "./agents";
import { listIndustriesRaw } from "./catalog";
import { createDraft } from "./content";
import { lessonsFor } from "./improve";
import { latestResearch } from "./industry-sites";
import { loadPackFiles, textsOf, tradeDrafts, type TradePack } from "./trades";

/*
 * Hub factory step 5 (2026-12-27): an industry with researched countries but no trade pack gets one written by the
 * trade-pack writer from its research and culture profiles, so a new industry starts from one cockpit row.
 * The pack goes through packIssues + the writer's culture check, then into the approval queue as a new page
 * (high risk: always a person). One pack per run on the free quota; a rejected pack is written again with the lesson.
 */

export type PackRun = { drafted: string[]; waiting: string[]; failed: string[] };
type Write = typeof writeTradePack;

const langOf = (l: string) => LOCALES[l as Locale]?.lang ?? l.slice(0, 2);

export async function draftTradePacks(db: Db, actor: Actor, opts: { write?: Write; enabled: boolean; limit?: number; files?: TradePack[]; deadline?: number; redo?: string[] }): Promise<PackRun> {
  const run: PackRun = { drafted: [], waiting: [], failed: [] };
  const files = opts.files ?? loadPackFiles();
  const sites = (await db.select().from(industrySites)).filter((s) => s.status !== "paused");
  const items = await db.select({ slug: contentItems.slug, status: contentItems.status }).from(contentItems).where(eq(contentItems.type, "trade-pack"));
  // an industry has a pack when a file is in Git or any language of it is drafted, waiting or published (not only rejected)
  const has = new Set([...files.map((p) => p.industry), ...items.filter((i) => i.status !== "rejected").map((i) => i.slug.replace(/^trade-pack\//, ""))]);
  // asked to write again (a draft that failed review): the new pack becomes a new revision of the same draft
  for (const r of opts.redo ?? []) if (!files.some((p) => p.industry === r)) has.delete(r);
  // an industry whose pack failed in the last 6 hours waits, so one hard case does not hold up the others; when several
  // failed, the one that failed longest ago goes first, so they take turns instead of the same one being retried
  const lastFail = new Map<string, number>();
  for (const r of await db.select({ meta: agentRuns.meta, at: agentRuns.createdAt }).from(agentRuns).where(and(eq(agentRuns.agent, "trade-pack-writer"), eq(agentRuns.ok, false), gte(agentRuns.createdAt, new Date(Date.now() - 6 * 36e5))))) {
    const ind = String((r.meta as { industry?: string }).industry ?? "");
    lastFail.set(ind, Math.max(lastFail.get(ind) ?? 0, r.at.getTime()));
  }
  const industries = (await listIndustriesRaw(db))
    .filter((i) => sites.some((s) => s.industry === i.slug) && !has.has(i.slug))
    .sort((a, b) => Number(opts.redo?.includes(b.slug) ?? false) - Number(opts.redo?.includes(a.slug) ?? false) || (lastFail.get(a.slug) ?? 0) - (lastFail.get(b.slug) ?? 0));
  if (!industries.length) return run;
  const latest = (await latestResearch(db)).map((x) => x.research);
  const reference = files[0];
  // English texts that two or more approved packs share are template phrases, not one trade's words
  const seen = new Map<string, number>();
  for (const p of files) for (const t of new Set(textsOf(p).map((x) => x.en))) seen.set(t, (seen.get(t) ?? 0) + 1);
  const shared = [...seen].filter(([, n]) => n > 1).map(([t]) => t);
  const services = [...new Set(files.flatMap((p) => p.day.moments.map((m) => m.service.ref)))];
  for (const ind of industries) {
    const research = latest.filter((r) => r.industry === ind.slug && !r.researcher.startsWith("new site") && !/no web search/.test(r.researcher) && r.voice);
    if (!research.length || !reference) {
      run.waiting.push(`${ind.slug}: ${reference ? "needs countries researched with a web search and a culture profile" : "no approved pack to show the format"}`);
      continue;
    }
    if (!opts.enabled || run.drafted.length + run.failed.length >= (opts.limit ?? 1)) {
      run.waiting.push(`${ind.slug}: next run`);
      continue;
    }
    const langs = [...new Set(sites.filter((s) => s.industry === ind.slug).flatMap((s) => s.locales.map(langOf)))];
    try {
      const lessons = (await lessonsFor(db, "content").catch(() => [])).map((l) => l.text);
      const write = opts.write ?? writeTradePack;
      const { pack } = await runAgent(db, "trade-pack-writer", "write", () => write({ industry: { slug: ind.slug, name: ind.name, nace: ind.nace }, research, langs, reference, services, shared, lessons }, opts.deadline ? 1 : 3, opts.deadline), { industry: ind.slug, langs });
      const { drafts, issues } = tradeDrafts(pack);
      if (!drafts.length) throw new Error(issues.filter((i) => i.level === "error").map((i) => i.why).join("; ") || "no language could be drafted");
      for (const d of drafts) await createDraft(db, actor, d);
      run.drafted.push(`${ind.slug} (${drafts.map((d) => d.locale).join(", ")})`);
    } catch (err) {
      run.failed.push(`${ind.slug} pack: ${err instanceof Error ? err.message.slice(0, 300) : "failed"}`);
    }
  }
  return run;
}
