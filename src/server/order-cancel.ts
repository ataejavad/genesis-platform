import { and, asc, desc, eq, inArray, isNotNull, isNull, lt, sql } from "drizzle-orm";
import type { Db, DbOrTx, Tx } from "@/db";
import { contracts, deliveries, events, invoices, jobOffers, jobs, milestones, orders, organizations, projects, servicePackages } from "@/db/schema";
import { LOSS_REASONS } from "@/config/loss-reasons";
import { type Payments, paymentsFromEnv } from "@/providers/payments";
import type { Actor } from "./actor";
import { AppError, notFound } from "./errors";
import { audit, emit } from "./events";
import { orderLost } from "./service";

/*
 * Order loop, package B (Javad 2026-12-26, "A then B then C"): what happens when an order is not paid, not signed or
 * cancelled. Like the platforms, a customer who changes their mind early gets everything back without asking anyone;
 * later, a person decides.
 *
 *   not signed      contract reminders on day 2 and 5, closed on day 14 (nothing was charged)
 *   not paid        payment reminders come from dunning (finance.ts); a direct purchase still unpaid after 14 days
 *                   closes, a signed contract with an unpaid deposit goes to Javad once
 *   cancel, free    before paying: the order closes, open payment requests are withdrawn
 *   cancel, refund  within 24 hours of paying and before anything was delivered: full refund, the suppliers' jobs are
 *                   withdrawn (online payments are refunded through the payment company, bank transfers by Javad)
 *   cancel, request after that (or because we are late): Javad answers within a working day and picks the refund
 *
 * Invoices that already carry a legal number need a credit note (nota di credito): that waits for the e-invoice provider.
 */

const DAY = 864e5;
const SYSTEM = { type: "system", id: "order-cancel" } as const;
export const CONTRACT_REMIND_DAYS = [2, 5];
export const EXPIRE_DAYS = 14;
export const REFUND_HOURS = 24;
/** a milestone this many days past its date lets the customer ask to cancel because we are late */
export const LATE_DAYS = 7;

export type CancelReason = (typeof LOSS_REASONS)[number];
export type CancelOption = { kind: "free" | "refund" | "request" | "none"; refundEur: number; until: Date | null; late: boolean; requested: boolean };

const paidStatuses = ["paid", "issued"];
const reasonOk = (r: string): CancelReason => ((LOSS_REASONS as readonly string[]).includes(r) ? (r as CancelReason) : "other");
const sentCount = async (db: DbOrTx, type: string, id: string) => (await db.select({ id: events.id }).from(events).where(and(eq(events.type, type), eq(events.subjectId, id)))).length;

/** The company's name for Javad's alerts, and whether it is demo data (no alerts then). */
async function orgInfo(db: DbOrTx, orgId: string | null) {
  if (!orgId) return { company: null, demo: false };
  const [o] = await db.select({ company: organizations.name, demo: organizations.demo }).from(organizations).where(eq(organizations.id, orgId));
  return { company: o?.company ?? null, demo: !!o?.demo };
}

async function orderTitle(db: DbOrTx, o: typeof orders.$inferSelect) {
  if (o.scope) return o.scope.split("\n")[0].slice(0, 120);
  const [p] = await db.select({ title: servicePackages.title, titles: servicePackages.titles }).from(servicePackages).where(eq(servicePackages.slug, o.packageSlug));
  return p?.titles?.[o.locale.slice(0, 2)] ?? p?.title ?? o.packageSlug;
}

/** Closes an order that never started: contract and payment requests withdrawn, the reason kept for sales lessons. */
async function closeOrder(tx: Tx, actor: Actor, o: typeof orders.$inferSelect, reason: CancelReason, why: "contract" | "payment" | "customer", note?: string | null) {
  await tx.update(orders).set({ status: "rejected", lostReason: reason, ...(note ? { note: note.slice(0, 2000) } : {}) }).where(eq(orders.id, o.id));
  await orderLost(tx, actor, o.id, reason);
  if (o.contractId) await tx.update(contracts).set({ status: "cancelled" }).where(and(eq(contracts.id, o.contractId), eq(contracts.status, "sent")));
  const withdrawn = await tx.update(invoices).set({ status: "cancelled" }).where(and(eq(invoices.orderId, o.id), eq(invoices.status, "requested"))).returning({ id: invoices.id });
  const title = await orderTitle(tx, o);
  const type = why === "customer" ? "order.cancelled" : "order.expired";
  await emit(tx, actor, type, { type: "order", id: o.id }, { orgId: o.orgId, title, why, reason, invoices: withdrawn.length });
  await audit(tx, actor, type, { type: "order", id: o.id }, { status: o.status }, { status: "rejected", why, reason, note: note ?? null });
}

/* ───────────── Not signed, not paid ───────────── */

/** Contract sent and not signed: the customer is reminded on day 2 and 5; on day 14 the order closes. */
export async function contractWatch(db: Db, now = new Date()) {
  const open = await db.select({ o: orders, sentAt: contracts.createdAt }).from(orders).innerJoin(contracts, eq(contracts.id, orders.contractId)).where(and(eq(orders.status, "contract"), eq(contracts.status, "sent")));
  let reminded = 0;
  let expired = 0;
  for (const { o, sentAt } of open) {
    const age = (now.getTime() - sentAt.getTime()) / DAY;
    if (age >= EXPIRE_DAYS) {
      await db.transaction(async (tx) => {
        const [fresh] = await tx.select().from(orders).where(eq(orders.id, o.id)).for("update");
        if (fresh?.status === "contract") await closeOrder(tx, SYSTEM, fresh, "no_answer", "contract");
      });
      expired++;
      continue;
    }
    const n = await sentCount(db, "order.contract_reminded", o.id);
    if (n >= CONTRACT_REMIND_DAYS.length || age < CONTRACT_REMIND_DAYS[n]) continue;
    const closesOn = new Date(sentAt.getTime() + EXPIRE_DAYS * DAY).toISOString();
    await db.transaction((tx) => emit(tx, SYSTEM, "order.contract_reminded", { type: "order", id: o.id }, { orgId: o.orgId, contractId: o.contractId, n: n + 1, closesOn }));
    reminded++;
  }
  return { reminded, expired };
}

/**
 * Deposit not paid. Reminders come from dunning; here only the end: a direct purchase (no signed contract) closes
 * after 14 days, a signed contract goes to Javad once (call them: a signature is a commitment we keep open).
 */
export async function depositWatch(db: Db, now = new Date()) {
  const open = await db.select({ o: orders, inv: invoices }).from(orders).innerJoin(invoices, and(eq(invoices.orderId, orders.id), eq(invoices.kind, "deposit"), eq(invoices.status, "requested"))).where(eq(orders.status, "signed"));
  let expired = 0;
  let stalled = 0;
  for (const { o, inv } of open) {
    if (now.getTime() - inv.createdAt.getTime() < EXPIRE_DAYS * DAY) continue;
    if (o.noContract) {
      await db.transaction(async (tx) => {
        const [fresh] = await tx.select().from(orders).where(eq(orders.id, o.id)).for("update");
        if (fresh?.status === "signed") await closeOrder(tx, SYSTEM, fresh, "no_answer", "payment");
      });
      expired++;
    } else if (!(await sentCount(db, "order.deposit_stalled", o.id))) {
      await db.transaction((tx) => emit(tx, SYSTEM, "order.deposit_stalled", { type: "order", id: o.id }, { orgId: o.orgId, company: o.company, totalEur: inv.totalEur, demo: o.demo }));
      stalled++;
    }
  }
  return { expired, stalled };
}

/* ───────────── Cancelling ───────────── */

/** What a customer may do with an order that has not started (pending orders list): cancel for free. */
export async function cancelOrder(db: Db, actor: Actor, orgId: string, orderId: string, input: { reason: string; note?: string | null }) {
  await db.transaction(async (tx) => {
    const [o] = await tx.select().from(orders).where(eq(orders.id, orderId)).for("update");
    if (!o || o.orgId !== orgId) throw notFound("order");
    if (!["new", "contract", "signed"].includes(o.status)) throw new AppError(409, "started", "this order has started; cancel it from the order card");
    const paid = await tx.select({ id: invoices.id }).from(invoices).where(and(eq(invoices.orderId, o.id), inArray(invoices.status, paidStatuses)));
    if (paid.length) throw new AppError(409, "paid", "this order is paid; cancel it from the order card");
    await closeOrder(tx, actor, o, reasonOk(input.reason), "customer", input.note);
  });
  return { ok: true };
}

async function paidInvoices(db: DbOrTx, projectId: string, orderId: string | null) {
  return db
    .select()
    .from(invoices)
    .where(and(inArray(invoices.status, paidStatuses), orderId ? sql`(${invoices.projectId} = ${projectId} or ${invoices.orderId} = ${orderId})` : eq(invoices.projectId, projectId), isNull(invoices.refundStatus)))
    .orderBy(desc(invoices.paidAt));
}

/** What the customer may do on the order card: full refund (24 hours after paying, nothing delivered), ask, or nothing. */
export async function cancelOption(db: DbOrTx, projectId: string, now = new Date()): Promise<CancelOption> {
  const [p] = await db.select().from(projects).where(eq(projects.id, projectId));
  const none: CancelOption = { kind: "none", refundEur: 0, until: null, late: false, requested: false };
  if (!p || p.status !== "running") return none;
  const paid = await paidInvoices(db, p.id, p.orderId);
  const total = Math.round(paid.reduce((a, i) => a + i.totalEur, 0) * 100) / 100;
  const firstPaid = paid.map((i) => i.paidAt).filter((d): d is Date => !!d).sort((a, b) => a.getTime() - b.getTime())[0] ?? null;
  const [delivered] = await db.select({ id: deliveries.id }).from(deliveries).innerJoin(jobs, eq(jobs.id, deliveries.jobId)).where(eq(jobs.projectId, p.id)).limit(1);
  const [accepted] = await db.select({ id: milestones.id }).from(milestones).where(and(eq(milestones.projectId, p.id), eq(milestones.status, "accepted"))).limit(1);
  const late = (await db.select({ id: milestones.id }).from(milestones).where(and(eq(milestones.projectId, p.id), inArray(milestones.status, ["open", "changes", "unpaid"]), lt(milestones.dueAt, new Date(now.getTime() - LATE_DAYS * DAY)))).limit(1)).length > 0;
  const until = firstPaid ? new Date(firstPaid.getTime() + REFUND_HOURS * 36e5) : null;
  if (until && now < until && !delivered && !accepted) return { kind: "refund", refundEur: total, until, late, requested: !!p.cancelRequestedAt };
  return { kind: "request", refundEur: total, until: null, late, requested: !!p.cancelRequestedAt };
}

/**
 * Stops a running project and sends money back: jobs and open offers withdrawn (suppliers told), every paid invoice
 * of the project refunded up to `refundEur` (newest first): online payments through the payment company at once,
 * bank transfers marked "due" for Javad (Cockpit › Finance, watched by ops-watch).
 */
async function stopProject(db: Db, actor: Actor, projectId: string, v: { reason: CancelReason; note?: string | null; refundEur: number; by: "customer" | "us" }, pay: Payments, now: Date) {
  const plan = await db.transaction(async (tx) => {
    const [p] = await tx.select().from(projects).where(eq(projects.id, projectId)).for("update");
    if (!p) throw notFound("project");
    if (p.status !== "running") throw new AppError(409, "not_running", "this project is not running");
    const open = await tx.select({ id: jobs.id, partnerId: jobs.partnerId }).from(jobs).where(and(eq(jobs.projectId, p.id), inArray(jobs.status, ["open", "offered", "assigned"])));
    const offered = open.length ? await tx.select({ partnerId: jobOffers.partnerId }).from(jobOffers).where(and(inArray(jobOffers.jobId, open.map((j) => j.id)), eq(jobOffers.status, "offered"))) : [];
    if (open.length) {
      await tx.update(jobs).set({ status: "cancelled" }).where(inArray(jobs.id, open.map((j) => j.id)));
      await tx.update(jobOffers).set({ status: "withdrawn", respondedAt: now }).where(and(inArray(jobOffers.jobId, open.map((j) => j.id)), eq(jobOffers.status, "offered")));
    }
    await tx.update(projects).set({ status: "cancelled", cancelledAt: now, cancelReason: v.reason, cancelRequestedAt: null }).where(eq(projects.id, p.id));
    // the money: newest payments first, until the refund is covered
    let left = Math.round(v.refundEur * 100) / 100;
    const refunds: { invoiceId: string; amount: number; payRef: string | null; full: boolean }[] = [];
    for (const i of await paidInvoices(tx, p.id, p.orderId)) {
      if (left <= 0) break;
      const amount = Math.min(left, i.totalEur);
      const online = !!(i.payRef && pay.online && i.payProvider === pay.provider);
      await tx.update(invoices).set({ refundStatus: online ? "pending" : "due", refundEur: amount }).where(eq(invoices.id, i.id));
      refunds.push({ invoiceId: i.id, amount, payRef: online ? i.payRef : null, full: amount >= i.totalEur });
      left = Math.round((left - amount) * 100) / 100;
    }
    if (p.orderId) await orderLost(tx, actor, p.orderId, v.reason);
    const partners = [...new Set([...open.map((j) => j.partnerId), ...offered.map((o) => o.partnerId)].filter((x): x is string => !!x))];
    const bank = refunds.filter((r) => !r.payRef).reduce((a, r) => a + r.amount, 0);
    const payload = { orgId: p.orgId, code: p.code, title: p.title, by: v.by, reason: v.reason, note: v.note ?? null, refundEur: v.refundEur, bankEur: bank, partners, ...(await orgInfo(tx, p.orgId)) };
    await emit(tx, actor, "project.cancelled", { type: "project", id: p.id }, payload);
    await audit(tx, actor, "project.cancelled", { type: "project", id: p.id }, { status: "running" }, { status: "cancelled", ...payload });
    return refunds;
  });
  // online refunds after the commit: a slow payment company never holds the database
  for (const r of plan.filter((x) => x.payRef)) {
    const res = await pay.online!.refund(r.payRef!, r.full ? undefined : r.amount).catch((e: unknown) => ({ ref: null, status: "failed" as const, reason: e instanceof Error ? e.message : "error" }));
    await db.transaction(async (tx) => {
      await tx.update(invoices).set({ refundStatus: res.status === "failed" ? "due" : res.status, refundRef: res.ref, refundedAt: res.status === "succeeded" ? now : null }).where(eq(invoices.id, r.invoiceId));
      const type = res.status === "failed" ? "invoice.refund_failed" : "invoice.refunded";
      await emit(tx, SYSTEM, type, { type: "invoice", id: r.invoiceId }, { projectId, amountEur: r.amount, via: "online", status: res.status, reason: res.reason });
      await audit(tx, SYSTEM, type, { type: "invoice", id: r.invoiceId }, null, { amountEur: r.amount, ref: res.ref, status: res.status, reason: res.reason });
    });
  }
  return { refunds: plan.length };
}

/** The customer cancels on the order card: a full refund inside the window, otherwise a request to Javad. */
export async function cancelProject(db: Db, actor: Actor, orgId: string, projectId: string, input: { reason: string; note?: string | null }, pay: Payments = paymentsFromEnv(), now = new Date()) {
  const [p] = await db.select({ orgId: projects.orgId }).from(projects).where(eq(projects.id, projectId));
  if (!p || p.orgId !== orgId) throw notFound("project");
  const opt = await cancelOption(db, projectId, now);
  const reason = reasonOk(input.reason);
  if (opt.kind === "refund") {
    await stopProject(db, actor, projectId, { reason, note: input.note, refundEur: opt.refundEur, by: "customer" }, pay, now);
    return { done: "cancelled" as const, refundEur: opt.refundEur };
  }
  if (opt.kind === "request") {
    if (opt.requested) return { done: "requested" as const, refundEur: 0 };
    await db.transaction(async (tx) => {
      const [row] = await tx.update(projects).set({ cancelRequestedAt: now, cancelReason: reason }).where(and(eq(projects.id, projectId), isNull(projects.cancelRequestedAt))).returning();
      if (!row) return;
      const payload = { orgId, code: row.code, title: row.title, reason, note: input.note?.slice(0, 1000) ?? null, late: opt.late, paidEur: opt.refundEur, ...(await orgInfo(tx, orgId)) };
      await emit(tx, actor, "order.cancel_requested", { type: "project", id: projectId }, payload);
      await audit(tx, actor, "order.cancel_requested", { type: "project", id: projectId }, null, payload);
    });
    return { done: "requested" as const, refundEur: 0 };
  }
  throw new AppError(409, "not_running", "this order can no longer be cancelled");
}

/** Javad answers a cancel request: stop with the refund he chose (0 is allowed), or keep going with a note. */
export async function decideCancel(db: Db, actor: Actor, projectId: string, v: { stop: boolean; refundEur?: number; note?: string | null }, pay: Payments = paymentsFromEnv(), now = new Date()) {
  const [p] = await db.select().from(projects).where(eq(projects.id, projectId));
  if (!p) throw notFound("project");
  if (v.stop) {
    const most = (await paidInvoices(db, p.id, p.orderId)).reduce((a, i) => a + i.totalEur, 0);
    const refundEur = Math.max(0, Math.min(Number(v.refundEur ?? 0), most));
    await stopProject(db, actor, projectId, { reason: reasonOk(p.cancelReason ?? "other"), note: v.note, refundEur, by: "us" }, pay, now);
    return { stopped: true, refundEur };
  }
  if (!p.cancelRequestedAt) throw new AppError(409, "no_request", "no cancel request to answer");
  await db.transaction(async (tx) => {
    await tx.update(projects).set({ cancelRequestedAt: null, cancelReason: null }).where(eq(projects.id, projectId));
    await emit(tx, actor, "order.cancel_declined", { type: "project", id: projectId }, { orgId: p.orgId, code: p.code, title: p.title, note: v.note?.slice(0, 1000) ?? null });
    await audit(tx, actor, "order.cancel_declined", { type: "project", id: projectId }, null, { note: v.note ?? null });
  });
  return { stopped: false, refundEur: 0 };
}

/** Javad sent the bank transfer back (or the payment company's refund failed and he did it by hand). */
export async function markRefunded(db: Db, actor: Actor, invoiceId: string, now = new Date()) {
  await db.transaction(async (tx) => {
    const [i] = await tx.update(invoices).set({ refundStatus: "succeeded", refundedAt: now }).where(and(eq(invoices.id, invoiceId), inArray(invoices.refundStatus, ["due", "failed", "pending"]))).returning();
    if (!i) throw new AppError(409, "not_due", "no refund is waiting on this invoice");
    await emit(tx, actor, "invoice.refunded", { type: "invoice", id: i.id }, { projectId: i.projectId, amountEur: i.refundEur, via: "bank_transfer", status: "succeeded", reason: null });
    await audit(tx, actor, "invoice.refunded", { type: "invoice", id: i.id }, { refundStatus: "due" }, { refundStatus: "succeeded" });
  });
}

/** Refunds Javad still has to send (Cockpit › Finance; ops-watch flags them after 3 days). */
export async function refundsDue(db: DbOrTx) {
  return db
    .select({ id: invoices.id, title: invoices.title, refundEur: invoices.refundEur, reference: invoices.reference, status: invoices.refundStatus, orgId: invoices.orgId, cancelledAt: projects.cancelledAt })
    .from(invoices)
    .leftJoin(projects, eq(projects.id, invoices.projectId))
    .where(and(isNotNull(invoices.refundStatus), inArray(invoices.refundStatus, ["due", "failed"])))
    .orderBy(asc(invoices.createdAt));
}

/** Cancel requests waiting for Javad (cockpit project page; ops-watch flags them after a working day). */
export async function cancelRequests(db: DbOrTx) {
  return db.select().from(projects).where(and(isNotNull(projects.cancelRequestedAt), eq(projects.status, "running"))).orderBy(asc(projects.cancelRequestedAt));
}

/** Everything package B checks each hour (runs with delivery.watch). */
export async function cancelWatch(db: Db, now = new Date()) {
  const c = await contractWatch(db, now);
  const d = await depositWatch(db, now);
  return { contractReminders: c.reminded, ordersExpired: c.expired + d.expired, depositsStalled: d.stalled };
}
