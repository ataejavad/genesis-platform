import { createHash } from "node:crypto";
import { and, desc, eq, inArray, notLike, sql } from "drizzle-orm";
import type { Db } from "@/db";
import { auditLog, prospects, touches } from "@/db/schema";
import type { Actor } from "./actor";
import { approveSequence } from "./outreach";

/*
 * Auto-approval of outreach (process map outbound.approve, December 2026 hand-over). Javad approved every
 * company's first message, so outbound grew only as fast as his clicks. Now a sequence type (warm, cold,
 * callback) earns trust: after AUTO.streak approvals in a row by Javad with at most AUTO.maxEditShare of them
 * edited, new drafts of that type that are template-only (no line written by an agent) approve themselves.
 * Every AUTO.sampleEvery-th company still goes to Javad (his sample keeps the streak honest); one rejection
 * resets the streak. Sending still re-checks every law and switch per country (cold email stays off in Italy).
 * Job `outreach.autoapprove` (Cockpit › Systems / Today) turns it off.
 */

export const AUTO = { streak: 20, maxEditShare: 0.05, sampleEvery: 10 } as const;

const ACTOR: Actor = { type: "system", id: "auto-approve" };
const HUMAN = notLike(auditLog.actor, "system:%");

/** Is a company in Javad's sample? Stable per company (the same one is never sampled and then auto-approved). */
export const sampled = (prospectId: string) => createHash("sha256").update(prospectId).digest()[0] % AUTO.sampleEvery === 0;

/** Javad's last decisions on one sequence type: approvals in a row (newest first) and how many he edited. */
export async function approvalTrack(db: Db, sequence: string) {
  const decisions = await db
    .select({ action: auditLog.action, prospectId: auditLog.subjectId })
    .from(auditLog)
    .innerJoin(prospects, sql`${prospects.id}::text = ${auditLog.subjectId}`)
    .where(and(inArray(auditLog.action, ["outreach.approved", "outreach.rejected"]), eq(auditLog.subjectType, "prospect"), HUMAN, eq(prospects.sequence, sequence)))
    .orderBy(desc(auditLog.id))
    .limit(AUTO.streak);
  const firstNo = decisions.findIndex((d) => d.action === "outreach.rejected");
  const run = decisions.slice(0, firstNo === -1 ? decisions.length : firstNo).map((d) => d.prospectId);
  const edited = run.length
    ? await db
        .selectDistinct({ prospectId: touches.prospectId })
        .from(auditLog)
        .innerJoin(touches, sql`${touches.id}::text = ${auditLog.subjectId}`)
        .where(and(eq(auditLog.action, "touch.edited"), HUMAN, inArray(touches.prospectId, run)))
    : [];
  const streak = run.length;
  return { sequence, streak, edited: edited.length, ready: streak >= AUTO.streak && edited.length / streak <= AUTO.maxEditShare };
}

/** Approves the template-only drafts of every sequence type that earned it. Runs with the outbox (orchestrator). */
export async function autoApprove(db: Db, now = new Date()) {
  const waiting = await db
    .select({ prospectId: touches.prospectId, sequence: prospects.sequence, agentLine: sql<boolean>`bool_or(${touches.agentLine})` })
    .from(touches)
    .innerJoin(prospects, eq(prospects.id, touches.prospectId))
    .where(and(eq(touches.status, "draft"), sql`${prospects.stage} <> 'do_not_contact'`))
    .groupBy(touches.prospectId, prospects.sequence);
  const tracks = new Map<string, Awaited<ReturnType<typeof approvalTrack>>>();
  let approved = 0;
  let toJavad = 0;
  for (const w of waiting) {
    const seq = w.sequence ?? "cold";
    if (!tracks.has(seq)) tracks.set(seq, await approvalTrack(db, seq));
    if (!tracks.get(seq)!.ready || w.agentLine || sampled(w.prospectId)) {
      toJavad++;
      continue;
    }
    approved += await approveSequence(db, ACTOR, w.prospectId, now).then(() => 1, () => 0);
  }
  return { approved, toJavad, tracks: [...tracks.values()].map((t) => `${t.sequence} ${Math.min(t.streak, AUTO.streak)}/${AUTO.streak}${t.ready ? " ✓" : ""}`) };
}
