/*
 * One hub factory run outside the web host (GitHub Actions, .github/workflows/hub-factory.yml), so a slow web research
 * is not cut at the host's 300 s request limit. Same business code as the orchestrator job: research → translation →
 * pages → trade pack. Recorded on the job board as "hubs.factory".
 */
import { getDb } from "../src/db";
import { hubFactory } from "../src/server/hub-factory";
import { runJob, JOBS } from "../src/server/orchestrator";
import { tickDepsFromEnv } from "../src/server/tick";

async function main() {
  const db = getDb();
  const base = JOBS.find((j) => j.id === "hubs.factory")!;
  // no time budget here: research thinks fully and may take as long as the model needs (step timeout 25 min)
  // REDO_PACKS=bakery,glass: write those industries' packs again as a new revision of their draft
  const redoPacks = (process.env.REDO_PACKS ?? "").split(",").map((x) => x.trim()).filter((x) => /^[a-z0-9-]+$/.test(x));
  const job = { ...base, run: (d: typeof db, _deps: unknown, now: Date) => hubFactory(d, now, { redoPacks }) };
  const ok = await runJob(db, tickDepsFromEnv(), job as typeof base, new Date(), true);
  const { jobRuns } = await import("../src/db/schema");
  const { desc, eq } = await import("drizzle-orm");
  const [last] = await db.select().from(jobRuns).where(eq(jobRuns.job, "hubs.factory")).orderBy(desc(jobRuns.startedAt)).limit(1);
  console.log(JSON.stringify({ ok, result: last?.result ?? null, error: last?.error ?? null }, null, 1));
  process.exit(ok ? 0 : 1);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
