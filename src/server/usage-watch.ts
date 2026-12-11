import { and, eq, gte, isNull, lt, sql } from "drizzle-orm";
import type { Db } from "@/db";
import { agentRuns, industrySites } from "@/db/schema";
import { isCapacityError } from "@/providers/llm";

/*
 * Free-limit guard (2026-12-11, free-first): the free tiers we run on stop the service when a limit is passed (Neon
 * stops writes at its storage cap; Vercel Hobby pauses for 30 days; Gemini free answers 429). This reads what we can
 * measure ourselves and warns early through ops-watch (Telegram) and Cockpit › Systems. Limits live in USAGE / env.
 */

export const USAGE = {
  /** Neon free: 0.5–1 GB per project depending on plan generation; DB_SIZE_LIMIT_MB overrides */
  dbLimitMb: Number(process.env.DB_SIZE_LIMIT_MB ?? 1024),
  warnAt: 0.8,
  /** AI calls that failed on quota or capacity in 24 h before we warn */
  aiCapacityFailures: 5,
  /** a site that waits this long for its first research means the free AI quota is too small for the plan */
  siteWaitDays: 7,
};

export type UsageItem = { key: string; kind: "usage"; text: string; link: string };

export async function usageNumbers(db: Db, now = new Date()) {
  const day = new Date(now.getTime() - 864e5);
  const [size] = await db.execute<{ db: string; files: string }>(sql`select pg_database_size(current_database())::text as db, coalesce((select pg_total_relation_size('file_blobs')), 0)::text as files`);
  const failed = await db.select({ meta: agentRuns.meta }).from(agentRuns).where(and(eq(agentRuns.ok, false), gte(agentRuns.createdAt, day)));
  const quota = failed.filter((r) => isCapacityError(String((r.meta as { error?: string }).error ?? ""))).length;
  const [calls] = await db.select({ n: sql<number>`count(*)::int` }).from(agentRuns).where(gte(agentRuns.createdAt, day));
  const waiting = await db
    .select({ industry: industrySites.industry, country: industrySites.country })
    .from(industrySites)
    .where(and(isNull(industrySites.lastResearchAt), lt(industrySites.createdAt, new Date(now.getTime() - USAGE.siteWaitDays * 864e5)), sql`${industrySites.status} <> 'paused'`));
  const mb = (b: string | undefined) => Math.round(Number(b ?? 0) / 1048576);
  return { dbMb: mb(size?.db), filesMb: mb(size?.files), dbLimitMb: USAGE.dbLimitMb, aiCalls24h: calls?.n ?? 0, aiQuotaFails24h: quota, sitesWaiting: waiting.map((w) => `${w.industry}-${w.country}`) };
}

/** Items for the hourly ops-watch digest (each at most once a day, like every other item). */
export async function usageWatch(db: Db, now = new Date()): Promise<UsageItem[]> {
  const n = await usageNumbers(db, now).catch(() => null);
  if (!n) return [];
  const items: UsageItem[] = [];
  const today = now.toISOString().slice(0, 10);
  if (n.dbMb >= n.dbLimitMb * USAGE.warnAt) {
    items.push({ key: `usage_db:${today}`, kind: "usage", text: `Database at ${n.dbMb} MB of ${n.dbLimitMb} MB (files ${n.filesMb} MB). At the limit the free database stops saving. To do: move files to object storage (STORAGE_PROVIDER) or clean old data`, link: "/cockpit/systems#usage" });
  }
  if (n.aiQuotaFails24h >= USAGE.aiCapacityFailures) {
    items.push({ key: `usage_ai:${today}`, kind: "usage", text: `${n.aiQuotaFails24h} AI calls hit the free quota in 24 h (of ${n.aiCalls24h}). Agents fall back to rules. To do: set a second free provider (LLM_FALLBACK_PROVIDER) or lower agent load`, link: "/cockpit/systems#usage" });
  }
  if (n.sitesWaiting.length) {
    items.push({ key: `usage_sites:${today}`, kind: "usage", text: `${n.sitesWaiting.length} industry site(s) wait over ${USAGE.siteWaitDays} days for their first research (${n.sitesWaiting.join(", ")}): the free AI quota researches one site a day. To do: connect a model with web search, or research them in a Claude session`, link: "/cockpit/markets" });
  }
  return items;
}
