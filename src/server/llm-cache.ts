import { createHash } from "node:crypto";
import { and, eq, gt, lt, sql } from "drizzle-orm";
import type { DbOrTx } from "@/db";
import { llmCache } from "@/db/schema";

/*
 * Answer cache for AI calls whose answer only depends on the question (translations, classifications). A repeat costs
 * no quota and no money (free-first, 2026-12-11). Entries expire; data.retention clears expired rows.
 */

export const cacheKey = (agent: string, ...parts: string[]) => `${agent}:${createHash("sha256").update(parts.join("␟")).digest("hex")}`;

export async function cacheGet(db: DbOrTx, key: string, now = new Date()) {
  const [row] = await db.select({ text: llmCache.text }).from(llmCache).where(and(eq(llmCache.key, key), gt(llmCache.expiresAt, now)));
  if (!row) return null;
  await db.update(llmCache).set({ hits: sql`${llmCache.hits} + 1` }).where(eq(llmCache.key, key));
  return row.text;
}

export async function cachePut(db: DbOrTx, key: string, agent: string, model: string, text: string, days = 180, now = new Date()) {
  const expiresAt = new Date(now.getTime() + days * 864e5);
  await db.insert(llmCache).values({ key, agent, model, text, expiresAt }).onConflictDoUpdate({ target: llmCache.key, set: { text, model, expiresAt } });
}

export async function cachePurge(db: DbOrTx, now = new Date()) {
  const gone = await db.delete(llmCache).where(lt(llmCache.expiresAt, now)).returning({ key: llmCache.key });
  return gone.length;
}

export async function cacheStats(db: DbOrTx) {
  const [r] = await db.select({ rows: sql<number>`count(*)::int`, hits: sql<number>`coalesce(sum(${llmCache.hits}), 0)::int` }).from(llmCache);
  return r;
}
