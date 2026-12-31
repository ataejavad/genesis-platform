import { and, gte, sql } from "drizzle-orm";
import { z } from "zod";
import type { Db, DbOrTx } from "@/db";
import { checkups, funnelDays } from "@/db/schema";

/*
 * Free-check funnel (Javad 2026-12-31): how many visitors open the free company check, how many get the 60-second
 * result, and how many finish the full check. Anonymous daily counters only: no person, no cookie, no consent needed.
 * Steps the browser may report are listed here; anything else is refused.
 */
export const FUNNEL_STEPS = ["check_open", "check_result"] as const;
export type FunnelStep = (typeof FUNNEL_STEPS)[number];
export const funnelInput = z.object({ step: z.enum(FUNNEL_STEPS) });

const dayOf = (d: Date) => d.toISOString().slice(0, 10);

export async function bumpFunnel(db: DbOrTx, step: FunnelStep, now = new Date()) {
  await db
    .insert(funnelDays)
    .values({ day: dayOf(now), step, n: 1 })
    .onConflictDoUpdate({ target: [funnelDays.day, funnelDays.step], set: { n: sql`${funnelDays.n} + 1` } });
}

/** Last `days` days: opened, got the quick result, finished the full check (stored check-ups). */
export async function funnelReport(db: Db, days = 30, now = new Date()) {
  const from = new Date(now.getTime() - days * 86_400_000);
  const rows = await db.select().from(funnelDays).where(gte(funnelDays.day, dayOf(from)));
  const sum = (step: FunnelStep) => rows.filter((r) => r.step === step).reduce((a, r) => a + r.n, 0);
  const [done] = await db.select({ n: sql<number>`count(*)::int` }).from(checkups).where(and(gte(checkups.createdAt, from)));
  const opened = sum("check_open");
  const result = sum("check_result");
  const finished = done?.n ?? 0;
  return { days, opened, result, finished, resultRate: opened ? Math.round((result / opened) * 100) : null };
}
