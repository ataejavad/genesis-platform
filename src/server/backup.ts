import { and, desc, eq } from "drizzle-orm";
import { z } from "zod";
import type { Db } from "@/db";
import { jobRuns } from "@/db/schema";
import { audit } from "./events";

/*
 * Backup + restore test (process map backup; slipped from step 11, built December 2026). GitHub Actions
 * (.github/workflows/backup.yml, free minutes) dumps the live database every night, restores the dump into a
 * fresh Postgres, compares the row counts table by table and keeps an encrypted copy for 14 days. It reports
 * here; the result shows on the job board as `backup.restore_test`, and ops-watch flags a failed or missing
 * night once backups are set up. Works for any Postgres host (Neon today, our own server later).
 */
export const BACKUP_JOB = "backup.restore_test";
export const BACKUP_MAX_HOURS = 36;

export const backupReport = z.object({
  ok: z.boolean(),
  tables: z.number().int().min(0).max(10_000),
  rows: z.number().int().min(0),
  bytes: z.number().int().min(0),
  // tables whose restored row count did not match
  mismatched: z.array(z.string().max(80)).max(200).default([]),
  note: z.string().max(500).optional(),
  run: z.string().url().max(300).optional(),
});

export async function recordBackup(db: Db, raw: unknown, now = new Date()) {
  const r = backupReport.parse(raw);
  const ok = r.ok && r.tables > 0 && r.mismatched.length === 0;
  const [row] = await db
    .insert(jobRuns)
    .values({ job: BACKUP_JOB, startedAt: now, finishedAt: now, ok, result: { tables: r.tables, rows: r.rows, mb: Math.round(r.bytes / 1e5) / 10, mismatched: r.mismatched, run: r.run ?? null }, error: ok ? null : (r.note ?? (r.mismatched.length ? `row counts differ: ${r.mismatched.join(", ")}` : "restore failed")).slice(0, 500) })
    .returning({ id: jobRuns.id });
  await audit(db, { type: "system", id: "backup" }, "backup.tested", { type: "job_run", id: String(row.id) }, null, { ok, tables: r.tables, rows: r.rows });
  return { ok };
}

/** For ops-watch: nothing until the first report arrives (not set up yet); then a failed or missing night. */
export async function backupProblem(db: Db, now = new Date()) {
  const [last] = await db.select().from(jobRuns).where(eq(jobRuns.job, BACKUP_JOB)).orderBy(desc(jobRuns.startedAt)).limit(1);
  if (!last) return null;
  const [lastOk] = last.ok ? [last] : await db.select().from(jobRuns).where(and(eq(jobRuns.job, BACKUP_JOB), eq(jobRuns.ok, true))).orderBy(desc(jobRuns.startedAt)).limit(1);
  const hours = lastOk ? (now.getTime() - lastOk.startedAt.getTime()) / 36e5 : Infinity;
  if (last.ok && hours <= BACKUP_MAX_HOURS) return null;
  return last.ok ? `No backup for ${Math.round(hours)}h (nightly backup did not run)` : `Last backup restore test failed: ${last.error ?? "unknown"}`;
}
