import { createHmac, timingSafeEqual } from "node:crypto";
import { and, eq, isNotNull, isNull, lte } from "drizzle-orm";
import type { Db } from "@/db";
import { events, organizations, projects, satisfactionChecks, subscriptions } from "@/db/schema";
import type { Actor } from "./actor";
import { AppError, notFound } from "./errors";
import { audit, emit } from "./events";
import { projectNeeds } from "./projects";

/*
 * Aftercare (funnel review 2026-12-26): what the customer hears after paying, until they tell us how it went.
 *  - project start email: notify.ts on project.created (fires when the paid order becomes a project, whatever the payment way)
 *  - material the work waits for: email reminder on day 1 and day 3 after the start; on day 3 Javad is told too
 *  - 30 days after a monthly service starts: one-click "are you happy with it?" (good / ok / bad + a line)
 */

const DAY = 864e5;
export const INPUT_REMINDER_DAYS = [1, 3] as const;
export const SATISFACTION_AFTER_DAYS = 30;
const actor: Actor = { type: "system", id: "aftercare" };

/** Running customer projects whose work still waits for the customer's material, with the days since the start. */
export async function waitingOnCustomer(db: Db, now = new Date()) {
  const running = await db
    .select({ p: projects, company: organizations.name, demo: organizations.demo })
    .from(projects)
    .innerJoin(organizations, eq(organizations.id, projects.orgId))
    .where(and(eq(projects.status, "running"), isNotNull(projects.orgId), lte(projects.startedAt, new Date(now.getTime() - DAY))));
  const out = [];
  for (const r of running) {
    const needs = await projectNeeds(db, r.p.id);
    if (needs.length) out.push({ project: r.p, company: r.company, demo: r.demo, needs, days: Math.floor((now.getTime() - r.p.startedAt.getTime()) / DAY) });
  }
  return out;
}

/** Hourly: one reminder per project on day 1 and day 3 (project.inputs_waiting); day 3 also reaches Javad (dispatch). */
export async function inputsWatch(db: Db, now = new Date()) {
  let reminded = 0;
  for (const w of await waitingOnCustomer(db, now)) {
    const due = INPUT_REMINDER_DAYS.filter((d) => w.days >= d);
    if (!due.length) continue;
    const day = due[due.length - 1];
    const sent = await db.select({ payload: events.payload }).from(events).where(and(eq(events.type, "project.inputs_waiting"), eq(events.subjectId, w.project.id)));
    if (sent.some((e) => Number((e.payload as { day?: number }).day) >= day)) continue;
    await db.transaction(async (tx) => {
      await emit(tx, actor, "project.inputs_waiting", { type: "project", id: w.project.id }, { orgId: w.project.orgId, code: w.project.code, title: w.project.title, company: w.company, day, needs: w.needs.length, demo: w.demo });
      await audit(tx, actor, "project.inputs_waiting", { type: "project", id: w.project.id }, null, { day, needs: w.needs });
    });
    reminded++;
  }
  return { reminded };
}

/* ───────────── 30-day satisfaction question ───────────── */

const secret = () => process.env.BETTER_AUTH_SECRET ?? "dev-secret";
export const satisfactionToken = (id: string) => createHmac("sha256", secret()).update(`satisfaction:${id}`).digest("base64url").slice(0, 32);
const tokenOk = (id: string, t: string) => {
  const a = Buffer.from(satisfactionToken(id));
  const b = Buffer.from(t ?? "");
  return a.length === b.length && timingSafeEqual(a, b);
};

/** Daily: every active monthly service 30 days old is asked once (satisfaction.asked → email with three links). */
export async function askSatisfaction(db: Db, now = new Date()) {
  const due = await db
    .select({ s: subscriptions })
    .from(subscriptions)
    .leftJoin(satisfactionChecks, eq(satisfactionChecks.subscriptionId, subscriptions.id))
    .where(and(eq(subscriptions.status, "active"), isNull(subscriptions.endsAt), lte(subscriptions.startedAt, new Date(now.getTime() - SATISFACTION_AFTER_DAYS * DAY)), isNull(satisfactionChecks.id)));
  let asked = 0;
  for (const { s } of due) {
    await db.transaction(async (tx) => {
      const [c] = await tx.insert(satisfactionChecks).values({ orgId: s.orgId, subscriptionId: s.id, askedAt: now }).onConflictDoNothing().returning();
      if (!c) return;
      await emit(tx, actor, "satisfaction.asked", { type: "satisfaction", id: c.id }, { orgId: s.orgId, product: s.product, subscriptionId: s.id });
      await audit(tx, actor, "satisfaction.asked", { type: "satisfaction", id: c.id }, null, { product: s.product });
      asked++;
    });
  }
  return { asked };
}

export const SCORES = ["good", "ok", "bad"] as const;
export type Score = (typeof SCORES)[number];

/** What the feedback page shows: the check, its company and service, or null for a wrong link. */
export async function openSatisfaction(db: Db, id: string, token: string) {
  if (!/^[0-9a-f-]{36}$/i.test(id) || !tokenOk(id, token)) return null;
  const [r] = await db
    .select({ c: satisfactionChecks, company: organizations.name, locale: organizations.locale, product: subscriptions.product })
    .from(satisfactionChecks)
    .innerJoin(organizations, eq(organizations.id, satisfactionChecks.orgId))
    .leftJoin(subscriptions, eq(subscriptions.id, satisfactionChecks.subscriptionId))
    .where(eq(satisfactionChecks.id, id));
  return r ?? null;
}

/**
 * The customer's click (and later their line). The score can be changed with another click; the note is kept.
 * satisfaction.answered carries the score: anything below good reaches Javad (dispatch) and the health score.
 */
export async function answerSatisfaction(db: Db, id: string, token: string, input: { score?: string; note?: string }, now = new Date()) {
  if (!tokenOk(id, token)) throw new AppError(403, "bad_link", "this link is not valid");
  const score = input.score && (SCORES as readonly string[]).includes(input.score) ? (input.score as Score) : undefined;
  const note = input.note?.trim().slice(0, 2000) || undefined;
  if (!score && !note) throw new AppError(400, "invalid", "nothing to save");
  return db.transaction(async (tx) => {
    const [c] = await tx.select().from(satisfactionChecks).where(eq(satisfactionChecks.id, id)).for("update");
    if (!c) throw notFound("feedback");
    const next = { score: score ?? c.score, note: note ?? c.note, answeredAt: c.answeredAt ?? now };
    if (next.score === c.score && next.note === c.note) return c;
    const [row] = await tx.update(satisfactionChecks).set(next).where(eq(satisfactionChecks.id, id)).returning();
    const [org] = await tx.select({ name: organizations.name, demo: organizations.demo }).from(organizations).where(eq(organizations.id, c.orgId));
    const [sub] = await tx.select({ product: subscriptions.product }).from(subscriptions).where(eq(subscriptions.id, c.subscriptionId));
    await emit(tx, { type: "user", id: `feedback:${c.orgId}` }, "satisfaction.answered", { type: "satisfaction", id }, { orgId: c.orgId, company: org?.name ?? null, product: sub?.product ?? null, score: row.score, note: row.note, demo: org?.demo ?? false });
    await audit(tx, { type: "user", id: `feedback:${c.orgId}` }, "satisfaction.answered", { type: "satisfaction", id }, { score: c.score, note: c.note }, { score: row.score, note: row.note });
    return row;
  });
}
