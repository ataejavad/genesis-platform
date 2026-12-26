import { and, asc, eq, gte, inArray, isNotNull, isNull, lte, sql } from "drizzle-orm";
import type { Db, DbOrTx } from "@/db";
import { complaints, customerRatings, deliveries, events, jobs, milestones, organizations, projects, roomMessages, rooms, subscriptions } from "@/db/schema";
import type { Actor } from "./actor";
import { AppError, notFound } from "./errors";
import { audit, emit } from "./events";
import { projectNeeds, REVIEW_EXTRA_DAYS, SILENCE } from "./projects";
import { maskContacts } from "./partner-rules";
import { systemLine } from "./rooms";

/*
 * The order loop (design 2026-12-26, doc "چرخه سفارش تا بازخورد"; pattern from Fiverr's order page and Upwork's
 * milestones). The customer sees ONE status for each order, always with the next step and its date, and hears about
 * every change. White-label: the customer deals only with us; the supplier works behind us (two loops, see
 * rooms.ts for what each side sees). The same states are what an outside agent will read through the API (package C).
 *
 *   awaiting_payment → paid → needs_input → team → in_progress → in_review ⇄ in_revision → completed → monthly
 *   side flags: late, complaint
 */

const DAY = 864e5;
export const STAGES = ["awaiting_payment", "paid", "needs_input", "team", "in_progress", "in_review", "in_revision", "completed", "monthly"] as const;
export type Stage = (typeof STAGES)[number];
/** Progress mail: once half-way, and weekly for projects longer than this many days. */
export const WEEKLY_AFTER_DAYS = 14;
/** Rating reminder this many days after completion, once. */
export const RATING_REMINDER_DAYS = 3;

type Ms = Pick<typeof milestones.$inferSelect, "status" | "readyAt" | "reviewExtendedAt">;

/** Which state a project is in, from facts we already keep (no second status to drift). */
export function stageOf(x: { projectStatus: string; milestones: Pick<Ms, "status">[]; needs: number; assigned: boolean; monthlyActive: boolean }): Stage {
  if (x.projectStatus === "closed") return x.monthlyActive ? "monthly" : "completed";
  if (x.milestones.some((m) => m.status === "ready")) return "in_review";
  if (x.milestones.some((m) => m.status === "changes")) return "in_revision";
  if (x.needs > 0) return "needs_input";
  if (!x.assigned) return "team";
  return "in_progress";
}

/** When a hand-over counts as accepted if the customer says nothing (7 days, 14 after "more time"). */
export function autoAcceptOn(m: Pick<Ms, "readyAt" | "reviewExtendedAt">) {
  if (!m.readyAt) return null;
  return new Date(m.readyAt.getTime() + (SILENCE.autoAcceptDays + (m.reviewExtendedAt ? REVIEW_EXTRA_DAYS : 0)) * DAY);
}

/** Done and total steps as the customer sees them (milestones they accepted), and the next one still open.
 *  Supplier jobs are not counted: a job our check passed is not done for the customer until they accept it. */
async function progressOf(db: DbOrTx, projectId: string) {
  const ms = await db.select().from(milestones).where(eq(milestones.projectId, projectId)).orderBy(asc(milestones.seq));
  const next = ms.find((m) => m.status !== "accepted");
  return { done: ms.filter((m) => m.status === "accepted").length, total: ms.length, next: next?.title ?? null, nextDue: next?.dueAt ?? null, milestones: ms };
}

/** Every order of a customer as the order page shows it: state, flags, dates and what they can do now. */
export async function customerLoop(db: Db, orgId: string) {
  const ps = await db.select().from(projects).where(and(eq(projects.orgId, orgId), sql`${projects.status} <> 'cancelled'`)).orderBy(sql`${projects.startedAt} desc`);
  if (!ps.length) return [];
  const subs = await db.select({ product: subscriptions.product }).from(subscriptions).where(and(eq(subscriptions.orgId, orgId), eq(subscriptions.status, "active")));
  const open = await db.select({ milestoneId: complaints.milestoneId }).from(complaints).where(and(eq(complaints.orgId, orgId), eq(complaints.status, "open")));
  const out = [];
  for (const p of ps) {
    const pr = await progressOf(db, p.id);
    const needs = p.status === "closed" ? [] : await projectNeeds(db, p.id);
    const [{ n }] = await db.select({ n: sql<number>`count(*)::int` }).from(jobs).where(and(eq(jobs.projectId, p.id), isNotNull(jobs.partnerId), inArray(jobs.role, ["work", "assemble", "revision"]), sql`${jobs.status} <> 'cancelled'`));
    const stage = stageOf({ projectStatus: p.status, milestones: pr.milestones, needs: needs.length, assigned: n > 0, monthlyActive: p.monthlyEur > 0 && subs.some((s) => s.product === p.packageSlug) });
    const ready = pr.milestones.find((m) => m.status === "ready");
    const handover = ready ? await handoverOf(db, ready.id) : [];
    const [room] = await db.select({ id: rooms.id }).from(rooms).where(and(eq(rooms.projectId, p.id), eq(rooms.kind, "project"))).limit(1);
    const late = pr.milestones.some((m) => m.status === "open" && (m.lateNotices > 0 || (m.dueAt != null && m.dueAt < new Date())));
    out.push({
      id: p.id, code: p.code, title: p.title, stage, startedAt: p.startedAt, dueAt: pr.nextDue ?? p.dueAt, closedAt: p.closedAt,
      done: pr.done, total: pr.total, next: pr.next, needs, late, complaint: open.some((c) => pr.milestones.some((m) => m.id === c.milestoneId)),
      review: ready ? { milestoneId: ready.id, approvalId: ready.approvalId, title: ready.title, autoOn: autoAcceptOn(ready), extended: ready.reviewExtendedAt != null, round: ready.revisions, handover } : null,
      roomId: room?.id ?? null,
      rating: p.rating, rated: p.ratedAt != null,
    });
  }
  return out;
}

/**
 * What the customer checks, under our name (simulation 2026-12-26: they approved without seeing anything): each
 * accepted part of the milestone with the note our check passed, contacts masked. Supplier links never show; the
 * files themselves come through the project room, where our team checked them.
 */
async function handoverOf(db: DbOrTx, milestoneId: string) {
  const rows = await db
    .select({ jobId: jobs.id, title: jobs.title, note: deliveries.note, results: deliveries.results, version: deliveries.version })
    .from(jobs)
    .innerJoin(deliveries, and(eq(deliveries.jobId, jobs.id), eq(deliveries.status, "accepted")))
    .where(and(eq(jobs.milestoneId, milestoneId), inArray(jobs.role, ["work", "assemble", "revision"])))
    .orderBy(asc(jobs.createdAt));
  const latest = new Map<string, (typeof rows)[number]>();
  for (const r of rows) if (!latest.has(r.jobId) || latest.get(r.jobId)!.version < r.version) latest.set(r.jobId, r);
  // an assembly replaces its parts: show the one hand-over
  const list = [...latest.values()];
  const asm = list.filter((r) => /^Assemble: /.test(r.title));
  return (asm.length ? asm : list).map((r) => ({ title: r.title.replace(/^(Assemble|Changes|Redo): /, ""), note: r.note ? maskContacts(r.note).shown : null, results: r.results ?? null }));
}

async function ownProject(db: DbOrTx, orgId: string, projectId: string) {
  const [p] = await db.select().from(projects).where(and(eq(projects.id, projectId), eq(projects.orgId, orgId)));
  if (!p) throw notFound("project");
  return p;
}

/* ───────────── "Ask for an update" (Fiverr) ───────────── */

/**
 * The customer asks where things stand. They get the facts at once (steps done, next step, date); the team in the
 * project room is asked for two lines within one working day, and updateWatch tells Javad when nobody wrote.
 * One ask per project a day: a second click only shows the facts again.
 */
export async function askForUpdate(db: Db, actor: Actor, orgId: string, projectId: string, now = new Date()) {
  const p = await ownProject(db, orgId, projectId);
  const pr = await progressOf(db, p.id);
  const facts = { done: pr.done, total: pr.total, next: pr.next, due: (pr.nextDue ?? p.dueAt).toISOString() };
  if (p.status === "closed") return { ...facts, asked: false };
  const [recent] = await db.select({ id: events.id }).from(events).where(and(eq(events.type, "project.update_asked"), eq(events.subjectId, p.id), gte(events.createdAt, new Date(now.getTime() - DAY))));
  if (recent) return { ...facts, asked: false };
  await db.transaction(async (tx) => {
    const rs = await tx.select({ id: rooms.id, partnerId: rooms.partnerId }).from(rooms).where(and(eq(rooms.projectId, p.id), eq(rooms.status, "open")));
    for (const r of rs) await systemLine(tx, r.id, { event: "update_asked" }, "partner");
    await emit(tx, actor, "project.update_asked", { type: "project", id: p.id }, { orgId, projectId: p.id, code: p.code, title: p.title, rooms: rs.map((r) => r.id), partners: rs.map((r) => r.partnerId) });
    await audit(tx, actor, "project.update_asked", { type: "project", id: p.id }, null, facts);
  });
  return { ...facts, asked: true };
}

/** Next working day (Mon-Fri) after a moment, same time of day. */
export function workingDayAfter(d: Date) {
  const x = new Date(d.getTime() + DAY);
  while (x.getUTCDay() === 0 || x.getUTCDay() === 6) x.setTime(x.getTime() + DAY);
  return x;
}

/** Hourly: an ask nobody in the project rooms answered within one working day reaches Javad (once). */
export async function updateWatch(db: Db, now = new Date()) {
  const asks = await db.select().from(events).where(and(eq(events.type, "project.update_asked"), gte(events.createdAt, new Date(now.getTime() - 7 * DAY))));
  const flagged = new Set((await db.select({ ask: sql<number>`(${events.payload}->>'ask')::int` }).from(events).where(and(eq(events.type, "project.update_overdue"), gte(events.createdAt, new Date(now.getTime() - 8 * DAY))))).map((r) => Number(r.ask)));
  let overdue = 0;
  for (const a of asks) {
    if (flagged.has(a.id) || workingDayAfter(a.createdAt) > now) continue;
    const p = a.payload as { rooms?: string[]; code?: string; title?: string; orgId?: string };
    const ids = p.rooms ?? [];
    const answered = ids.length ? await db.select({ id: roomMessages.id }).from(roomMessages).where(and(inArray(roomMessages.roomId, ids), eq(roomMessages.side, "partner"), gte(roomMessages.createdAt, a.createdAt))).limit(1) : [];
    if (answered.length) continue;
    const [org] = p.orgId ? await db.select({ name: organizations.name, demo: organizations.demo }).from(organizations).where(eq(organizations.id, p.orgId)) : [];
    await db.transaction(async (tx) => {
      await emit(tx, { type: "system", id: "order-loop" }, "project.update_overdue", { type: "project", id: a.subjectId! }, { ask: a.id, code: p.code, title: p.title, company: org?.name ?? null, demo: org?.demo ?? false, askedAt: a.createdAt.toISOString() });
    });
    overdue++;
  }
  return overdue;
}

/* ───────────── Progress mail (half-way, then weekly on long projects) ───────────── */

/** Hourly: running customer projects in the work phase get a short progress mail half-way, and weekly when long. */
export async function progressWatch(db: Db, now = new Date()) {
  const running = await db.select().from(projects).where(and(eq(projects.status, "running"), isNotNull(projects.orgId), lte(projects.startedAt, new Date(now.getTime() - DAY))));
  let sent = 0;
  for (const p of running) {
    const span = p.dueAt.getTime() - p.startedAt.getTime();
    if (span <= 2 * DAY) continue;
    const since = now.getTime() - p.startedAt.getTime();
    const week = span > WEEKLY_AFTER_DAYS * DAY ? Math.floor(since / (7 * DAY)) : 0;
    const half = since >= span / 2;
    if (!half && week < 1) continue;
    const key = week >= 1 ? `w${week}` : "half";
    const prev = await db.select({ key: sql<string>`${events.payload}->>'key'` }).from(events).where(and(eq(events.type, "project.progress"), eq(events.subjectId, p.id)));
    if (prev.some((e) => e.key === key || (key === "half" && e.key?.startsWith("w")))) continue;
    // only in the work phase: waiting on the customer or a check in their hands has its own mails
    const pr = await progressOf(db, p.id);
    if (pr.milestones.some((m) => ["ready", "changes"].includes(m.status)) || (await projectNeeds(db, p.id)).length) continue;
    await db.transaction(async (tx) => {
      await emit(tx, { type: "system", id: "order-loop" }, "project.progress", { type: "project", id: p.id }, { orgId: p.orgId, code: p.code, title: p.title, key, done: pr.done, total: pr.total, next: pr.next, due: (pr.nextDue ?? p.dueAt).toISOString() });
    });
    sent++;
  }
  return sent;
}

/* ───────────── More time to check (Fiverr "extend review") ───────────── */

export async function extendReview(db: Db, actor: Actor, orgId: string, milestoneId: string) {
  return db.transaction(async (tx) => {
    const [m] = await tx.select().from(milestones).where(and(eq(milestones.id, milestoneId), eq(milestones.orgId, orgId))).for("update");
    if (!m) throw notFound("milestone");
    if (m.status !== "ready") throw new AppError(409, "not_in_review", "this step is not waiting for your check");
    if (m.reviewExtendedAt) throw new AppError(409, "already_extended", "the extra time was already given once");
    const now = new Date();
    const [row] = await tx.update(milestones).set({ reviewExtendedAt: now }).where(eq(milestones.id, m.id)).returning();
    const [p] = await tx.select({ code: projects.code, title: projects.title }).from(projects).where(eq(projects.id, m.projectId));
    const autoOn = autoAcceptOn(row)!;
    await emit(tx, actor, "milestone.review_extended", { type: "milestone", id: m.id }, { orgId, code: p.code, title: `${p.title}: ${m.title}`, autoOn: autoOn.toISOString() });
    await audit(tx, actor, "milestone.review_extended", { type: "milestone", id: m.id }, null, { autoOn });
    return { autoOn };
  });
}

/* ───────────── Ratings at the end (both sides, each private to us) ───────────── */

/** The customer's 1-5 for the whole project, a line, and a yes/no to showing it on our site. */
export async function rateProject(db: Db, actor: Actor, orgId: string, projectId: string, input: { stars: number; note?: string; publicOk?: boolean }, now = new Date()) {
  const stars = Math.round(Number(input.stars));
  if (!(stars >= 1 && stars <= 5)) throw new AppError(400, "invalid", "a rating from 1 to 5");
  return db.transaction(async (tx) => {
    const [p] = await tx.select().from(projects).where(and(eq(projects.id, projectId), eq(projects.orgId, orgId))).for("update");
    if (!p) throw notFound("project");
    if (p.status !== "closed") throw new AppError(409, "not_finished", "you can rate the project once it is complete");
    const note = input.note?.trim().slice(0, 1000) || null;
    const [row] = await tx.update(projects).set({ rating: stars, ratingNote: note, reviewPublic: Boolean(input.publicOk), ratedAt: p.ratedAt ?? now }).where(eq(projects.id, p.id)).returning();
    const [org] = await tx.select({ name: organizations.name, demo: organizations.demo }).from(organizations).where(eq(organizations.id, orgId));
    await emit(tx, actor, "project.rated", { type: "project", id: p.id }, { orgId, code: p.code, title: p.title, company: org?.name ?? null, rating: stars, note, publicOk: row.reviewPublic, demo: org?.demo ?? false });
    await audit(tx, actor, "project.rated", { type: "project", id: p.id }, { rating: p.rating }, { rating: stars, note, publicOk: row.reviewPublic });
    return row;
  });
}

/** The supplier's private 1-5 for working with the customer; only our team sees it. */
export async function rateCustomer(db: Db, actor: Actor, partnerId: string, projectId: string, input: { stars: number; note?: string }) {
  const stars = Math.round(Number(input.stars));
  if (!(stars >= 1 && stars <= 5)) throw new AppError(400, "invalid", "a rating from 1 to 5");
  return db.transaction(async (tx) => {
    const [p] = await tx.select().from(projects).where(eq(projects.id, projectId));
    if (!p?.orgId) throw notFound("project");
    const [j] = await tx.select({ id: jobs.id }).from(jobs).where(and(eq(jobs.projectId, p.id), eq(jobs.partnerId, partnerId), sql`${jobs.status} <> 'cancelled'`)).limit(1);
    if (!j) throw notFound("project");
    const note = input.note?.trim().slice(0, 1000) || null;
    const [row] = await tx
      .insert(customerRatings)
      .values({ orgId: p.orgId, projectId: p.id, partnerId, stars, note })
      .onConflictDoUpdate({ target: [customerRatings.projectId, customerRatings.partnerId], set: { stars, note } })
      .returning();
    await emit(tx, actor, "customer.rated", { type: "project", id: p.id }, { orgId: p.orgId, code: p.code, partnerId, stars, note });
    await audit(tx, actor, "customer.rated", { type: "project", id: p.id }, null, { partnerId, stars, note });
    return row;
  });
}

/** Projects a supplier worked on that it has not rated the customer for yet (partner portal list). */
export async function partnerToRate(db: Db, partnerId: string) {
  const done = await db
    .selectDistinct({ id: projects.id, code: projects.code, title: projects.title, customerCode: jobs.customerCode })
    .from(jobs)
    .innerJoin(projects, eq(projects.id, jobs.projectId))
    .leftJoin(customerRatings, and(eq(customerRatings.projectId, projects.id), eq(customerRatings.partnerId, partnerId)))
    .where(and(eq(jobs.partnerId, partnerId), inArray(jobs.status, ["accepted", "paid"]), isNotNull(projects.orgId), isNull(customerRatings.id), eq(projects.status, "closed")));
  return done;
}

/** Daily-ish (hourly, once each): a complete project not rated after 3 days gets one reminder. */
export async function ratingReminders(db: Db, now = new Date()) {
  const due = await db
    .select({ p: projects })
    .from(projects)
    .where(and(eq(projects.status, "closed"), isNotNull(projects.orgId), isNull(projects.ratedAt), lte(projects.closedAt, new Date(now.getTime() - RATING_REMINDER_DAYS * DAY)), gte(projects.closedAt, new Date(now.getTime() - 14 * DAY))));
  let n = 0;
  for (const { p } of due) {
    const [sent] = await db.select({ id: events.id }).from(events).where(and(eq(events.type, "project.rating_reminded"), eq(events.subjectId, p.id)));
    if (sent) continue;
    await db.transaction((tx) => emit(tx, { type: "system", id: "order-loop" }, "project.rating_reminded", { type: "project", id: p.id }, { orgId: p.orgId, code: p.code, title: p.title }));
    n++;
  }
  return n;
}

/** Everything the order loop checks each hour (runs with delivery.watch). */
export async function loopWatch(db: Db, now = new Date()) {
  return { progressMails: await progressWatch(db, now), updatesOverdue: await updateWatch(db, now), ratingReminders: await ratingReminders(db, now) };
}
