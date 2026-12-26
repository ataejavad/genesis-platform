import { createHmac, randomBytes } from "node:crypto";
import { and, asc, eq, gte, inArray, lt, sql } from "drizzle-orm";
import { z } from "zod";
import type { Db, DbOrTx } from "@/db";
import { agentOrders, apiKeys, events, invoices, milestones, orders, organizations, projects, servicePackages, webhookDeliveries } from "@/db/schema";
import type { Actor } from "./actor";
import { type AgentAuth, createApiKey } from "./api-keys";
import { AppError, notFound } from "./errors";
import { audit, emit } from "./events";
import { cancelProject } from "./order-cancel";
import { customerLoop, rateProject } from "./order-loop";
import { decideCustomerApproval } from "./portal";
import { addInput, createOrder } from "./projects";

/*
 * Order loop C (Javad 2026-12-26, "A then B then C"): an outside AI agent buys for a company, defines the work and gets
 * the result, through the same order loop a person uses. Modelled on ACP (Stripe/OpenAI: order + signed webhooks) and
 * AP2 (Google: a mandate with a budget).
 *
 *  - The key: scope orders:buy, made by the company in the portal, with caps per order and per month. The company that
 *    owns the key is bound by what its agent asks (terms at /legal#terms). B2B only: a portal company account.
 *  - No buying without a human for now (Javad's decision until a lawyer has looked): the agent's order waits until a
 *    person of the company confirms it in the portal (email at once, expires after 7 days). Then a normal order starts.
 *  - No stored prepaid balance (e-money rules): money moves through the normal payment requests.
 *  - The agent follows the order, gives material, accepts or asks for changes, rates and cancels with the same rules as
 *    a person; order news is pushed to its webhook, signed (X-LP-Signature: t=<unix>,v1=<hmac-sha256 of "t.body">).
 */

const DAY = 864e5;
export const AGENT_BUY = { keysPerCompany: 3, expireDays: 7, maxPerOrderEur: 20000, webhookTries: 5 };

const SYSTEM = { type: "system", id: "agent-buy" } as const;

/* ───────────── The company's buying key ───────────── */

const safeUrl = (u: string) => {
  try {
    const url = new URL(u);
    const h = url.hostname.toLowerCase();
    // https only, and never our own network or a bare IP (the worker calls it)
    if (url.protocol !== "https:" || h === "localhost" || h.endsWith(".local") || h.endsWith(".internal") || /^[\d.]+$/.test(h) || h.includes(":")) return false;
    return true;
  } catch {
    return false;
  }
};

export const buyKeyInput = z.object({
  name: z.string().trim().min(2).max(80),
  perOrderEur: z.coerce.number().int().min(1).max(AGENT_BUY.maxPerOrderEur),
  perMonthEur: z.coerce.number().int().min(1).max(AGENT_BUY.maxPerOrderEur * 5),
  webhookUrl: z.string().trim().max(500).optional().transform((u) => u || undefined).refine((u) => !u || safeUrl(u), "the webhook must be a public https address"),
});

/** Made by a person of the company in the portal; the key and the webhook secret are shown once. */
export async function createBuyKey(db: Db, actor: Actor, orgId: string, raw: unknown) {
  const v = buyKeyInput.parse(raw);
  if (v.perMonthEur < v.perOrderEur) throw new AppError(400, "caps", "the monthly cap must be at least the per-order cap");
  const [org] = await db.select({ demo: organizations.demo }).from(organizations).where(eq(organizations.id, orgId));
  if (!org) throw notFound("company");
  const live = await db.select({ id: apiKeys.id }).from(apiKeys).where(and(eq(apiKeys.orgId, orgId), sql`${apiKeys.revokedAt} is null`, sql`'orders:buy' = any(${apiKeys.scopes})`));
  if (live.length >= AGENT_BUY.keysPerCompany) throw new AppError(409, "too_many", `at most ${AGENT_BUY.keysPerCompany} buying keys`);
  const k = await createApiKey(db, { name: `buy:${v.name}`.slice(0, 100), scopes: ["orders:buy"], orgId });
  const secret = v.webhookUrl ? `whsec_${randomBytes(24).toString("base64url")}` : null;
  await db.transaction(async (tx) => {
    await tx.update(apiKeys).set({ perOrderEur: v.perOrderEur, perMonthEur: v.perMonthEur, webhookUrl: v.webhookUrl ?? null, webhookSecret: secret }).where(eq(apiKeys.id, k.id));
    await emit(tx, actor, "agent.buy_key_created", { type: "api_key", id: k.id }, { orgId, perOrderEur: v.perOrderEur, perMonthEur: v.perMonthEur, webhook: !!v.webhookUrl, demo: org.demo });
    await audit(tx, actor, "agent.buy_key_created", { type: "api_key", id: k.id }, null, { name: v.name, prefix: k.key.slice(0, 10), perOrderEur: v.perOrderEur, perMonthEur: v.perMonthEur, webhookUrl: v.webhookUrl ?? null });
  });
  return { id: k.id, key: k.key, webhookSecret: secret };
}

/** The company's buying keys (never the key itself). */
export async function buyKeys(db: DbOrTx, orgId: string) {
  return db
    .select({ id: apiKeys.id, name: apiKeys.name, prefix: apiKeys.prefix, perOrderEur: apiKeys.perOrderEur, perMonthEur: apiKeys.perMonthEur, webhookUrl: apiKeys.webhookUrl, lastUsedAt: apiKeys.lastUsedAt, revokedAt: apiKeys.revokedAt, createdAt: apiKeys.createdAt })
    .from(apiKeys)
    .where(and(eq(apiKeys.orgId, orgId), sql`'orders:buy' = any(${apiKeys.scopes})`))
    .orderBy(asc(apiKeys.createdAt));
}

export async function revokeBuyKey(db: Db, actor: Actor, orgId: string, keyId: string) {
  await db.transaction(async (tx) => {
    const [k] = await tx.update(apiKeys).set({ revokedAt: new Date() }).where(and(eq(apiKeys.id, keyId), eq(apiKeys.orgId, orgId), sql`${apiKeys.revokedAt} is null`)).returning({ id: apiKeys.id });
    if (!k) throw notFound("key");
    // what the agent asked for and nobody confirmed yet goes with it
    await tx.update(agentOrders).set({ status: "declined", decidedBy: `${actor.type}:${actor.id}`, decidedAt: new Date() }).where(and(eq(agentOrders.apiKeyId, keyId), eq(agentOrders.status, "pending")));
    await audit(tx, actor, "agent.buy_key_revoked", { type: "api_key", id: keyId }, null, { orgId });
  });
}

/* ───────────── The agent orders ───────────── */

export const agentOrderInput = z.object({
  packageSlug: z.string().trim().min(2).max(60),
  note: z.string().trim().max(2000).optional(),
  vat: z.string().trim().max(40).optional(),
  idempotencyKey: z.string().trim().min(1).max(100).optional(),
});

async function keyOf(db: DbOrTx, auth: AgentAuth) {
  if (!auth.orgId || !auth.actor.apiKeyId) throw new AppError(403, "forbidden", "this is not a company's buying key");
  const [k] = await db.select().from(apiKeys).where(eq(apiKeys.id, auth.actor.apiKeyId));
  if (!k) throw new AppError(403, "forbidden", "unknown key");
  return { ...k, orgId: auth.orgId };
}

/** create_order: checked against the key's caps, then waits for a person of the company to confirm. */
export async function requestOrder(db: Db, auth: AgentAuth, raw: unknown, now = new Date()) {
  const v = agentOrderInput.parse(raw);
  const k = await keyOf(db, auth);
  if (v.idempotencyKey) {
    const [same] = await db.select().from(agentOrders).where(and(eq(agentOrders.apiKeyId, k.id), eq(agentOrders.idempotencyKey, v.idempotencyKey)));
    if (same) return { ...(await statusOf(db, k.orgId, same.id)), duplicate: true };
  }
  const [pkg] = await db.select().from(servicePackages).where(and(eq(servicePackages.slug, v.packageSlug), eq(servicePackages.active, true)));
  if (!pkg) throw new AppError(404, "not_found", "no such package (see /api/v1/catalog)");
  if (k.perOrderEur != null && pkg.setupEur > k.perOrderEur) throw new AppError(402, "over_order_cap", `this costs €${pkg.setupEur}, over the key's per-order cap of €${k.perOrderEur}`);
  const month = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
  const [spent] = await db.select({ eur: sql<number>`coalesce(sum(${agentOrders.setupEur}), 0)::int` }).from(agentOrders).where(and(eq(agentOrders.apiKeyId, k.id), inArray(agentOrders.status, ["pending", "confirmed"]), gte(agentOrders.createdAt, month)));
  if (k.perMonthEur != null && spent.eur + pkg.setupEur > k.perMonthEur) throw new AppError(402, "over_month_cap", `this month €${spent.eur} is already asked for; €${pkg.setupEur} more is over the key's monthly cap of €${k.perMonthEur}`);
  const row = await db.transaction(async (tx) => {
    const [r] = await tx.insert(agentOrders).values({ orgId: k.orgId, apiKeyId: k.id, packageSlug: pkg.slug, note: v.note ?? null, vat: v.vat ?? null, idempotencyKey: v.idempotencyKey ?? null, setupEur: pkg.setupEur, monthlyEur: pkg.monthlyEur }).returning();
    const [org] = await tx.select({ demo: organizations.demo, name: organizations.name }).from(organizations).where(eq(organizations.id, k.orgId));
    const payload = { orgId: k.orgId, company: org?.name ?? null, package: pkg.title, setupEur: pkg.setupEur, monthlyEur: pkg.monthlyEur, key: k.name, note: v.note ?? null, demo: !!org?.demo };
    await emit(tx, auth.actor, "agent.order_requested", { type: "agent_order", id: r.id }, payload);
    await audit(tx, auth.actor, "agent.order_requested", { type: "agent_order", id: r.id }, null, payload);
    return r;
  });
  return statusOf(db, k.orgId, row.id);
}

/** A person of the company confirms: a normal order is created in their name (terms accepted by them, with time and IP). */
export async function confirmAgentOrder(db: Db, actor: Actor, orgId: string, id: string, meta: { ip?: string | null; ua?: string | null; locale?: string } = {}, now = new Date()) {
  const [r] = await db.select().from(agentOrders).where(and(eq(agentOrders.id, id), eq(agentOrders.orgId, orgId)));
  if (!r) throw notFound("order request");
  if (r.status !== "pending") throw new AppError(409, "decided", `this request is ${r.status}`);
  const [k] = await db.select({ revokedAt: apiKeys.revokedAt }).from(apiKeys).where(eq(apiKeys.id, r.apiKeyId));
  if (k?.revokedAt) throw new AppError(409, "revoked", "the agent's key was revoked");
  const order = await createOrder(db, actor, { packageSlug: r.packageSlug, source: "agent", orgId, vat: r.vat ?? undefined, locale: meta.locale ?? "en", note: r.note ?? undefined, termsAccepted: true }, meta);
  await db.transaction(async (tx) => {
    const [done] = await tx.update(agentOrders).set({ status: "confirmed", orderId: order.id, decidedBy: `${actor.type}:${actor.id}`, decidedAt: now }).where(and(eq(agentOrders.id, id), eq(agentOrders.status, "pending"))).returning();
    if (!done) throw new AppError(409, "decided", "this request was just decided");
    await emit(tx, actor, "agent.order_confirmed", { type: "agent_order", id }, { orgId, orderId: order.id });
    await audit(tx, actor, "agent.order_confirmed", { type: "agent_order", id }, { status: "pending" }, { status: "confirmed", orderId: order.id });
  });
  return { orderId: order.id };
}

export async function declineAgentOrder(db: Db, actor: Actor, orgId: string, id: string, now = new Date()) {
  await db.transaction(async (tx) => {
    const [r] = await tx.update(agentOrders).set({ status: "declined", decidedBy: `${actor.type}:${actor.id}`, decidedAt: now }).where(and(eq(agentOrders.id, id), eq(agentOrders.orgId, orgId), eq(agentOrders.status, "pending"))).returning();
    if (!r) throw notFound("order request");
    await emit(tx, actor, "agent.order_declined", { type: "agent_order", id }, { orgId, why: "declined" });
    await audit(tx, actor, "agent.order_declined", { type: "agent_order", id }, { status: "pending" }, { status: "declined" });
  });
}

/** Requests waiting for a person of the company (portal › My services). */
export async function pendingAgentOrders(db: DbOrTx, orgId: string) {
  return db
    .select({ id: agentOrders.id, packageSlug: agentOrders.packageSlug, title: servicePackages.title, titles: servicePackages.titles, note: agentOrders.note, setupEur: agentOrders.setupEur, monthlyEur: agentOrders.monthlyEur, key: apiKeys.name, createdAt: agentOrders.createdAt })
    .from(agentOrders)
    .innerJoin(apiKeys, eq(apiKeys.id, agentOrders.apiKeyId))
    .leftJoin(servicePackages, eq(servicePackages.slug, agentOrders.packageSlug))
    .where(and(eq(agentOrders.orgId, orgId), eq(agentOrders.status, "pending")))
    .orderBy(asc(agentOrders.createdAt));
}

/** Unconfirmed requests close after 7 days (hourly with delivery.watch). */
export async function expireAgentOrders(db: Db, now = new Date()) {
  const old = await db.select().from(agentOrders).where(and(eq(agentOrders.status, "pending"), lt(agentOrders.createdAt, new Date(now.getTime() - AGENT_BUY.expireDays * DAY))));
  for (const r of old) {
    await db.transaction(async (tx) => {
      const [x] = await tx.update(agentOrders).set({ status: "expired", decidedAt: now }).where(and(eq(agentOrders.id, r.id), eq(agentOrders.status, "pending"))).returning();
      if (x) await emit(tx, SYSTEM, "agent.order_declined", { type: "agent_order", id: r.id }, { orgId: r.orgId, why: "expired" });
    });
  }
  return old.length;
}

/* ───────────── The agent follows the order ───────────── */

/** get_order: the request, then the order, then the project's stage, next step, what we need and the hand-over to check. */
export async function statusOf(db: DbOrTx, orgId: string, id: string) {
  const [r] = await db.select().from(agentOrders).where(and(eq(agentOrders.id, id), eq(agentOrders.orgId, orgId)));
  if (!r) throw notFound("order");
  const base = { id: r.id, packageSlug: r.packageSlug, setupEur: r.setupEur, monthlyEur: r.monthlyEur, createdAt: r.createdAt.toISOString() };
  if (r.status !== "confirmed" || !r.orderId) return { ...base, status: r.status === "pending" ? "awaiting_confirmation" : r.status, order: null };
  const [o] = await db.select({ status: orders.status, projectId: orders.projectId, contractId: orders.contractId }).from(orders).where(eq(orders.id, r.orderId));
  if (!o?.projectId) {
    const status = o?.status === "rejected" ? "cancelled" : o?.status === "contract" ? "awaiting_signature" : "awaiting_payment";
    return { ...base, status, order: { status: o?.status ?? "new", contractId: o?.contractId ?? null } };
  }
  const loop = (await customerLoop(db as Db, orgId)).find((p) => p.id === o.projectId);
  const [p] = await db.select({ status: projects.status }).from(projects).where(eq(projects.id, o.projectId));
  if (!loop || p?.status === "cancelled") return { ...base, status: "cancelled", order: null };
  return {
    ...base,
    status: loop.stage,
    order: {
      projectId: loop.id,
      code: loop.code,
      title: loop.title,
      late: loop.late,
      next: loop.next,
      dueAt: loop.dueAt.toISOString(),
      needs: loop.needs,
      done: loop.done,
      total: loop.total,
      review: loop.review ? { milestoneId: loop.review.milestoneId, approvalId: loop.review.approvalId, title: loop.review.title, autoAcceptOn: loop.review.autoOn?.toISOString() ?? null, handover: loop.review.handover } : null,
      rated: loop.rated,
    },
  };
}

async function projectOf(db: DbOrTx, auth: AgentAuth, id: string) {
  const k = await keyOf(db, auth);
  const [r] = await db.select({ orderId: agentOrders.orderId }).from(agentOrders).where(and(eq(agentOrders.id, id), eq(agentOrders.orgId, k.orgId)));
  if (!r?.orderId) throw new AppError(409, "not_started", "this order has not started yet");
  const [o] = await db.select({ projectId: orders.projectId }).from(orders).where(eq(orders.id, r.orderId));
  if (!o?.projectId) throw new AppError(409, "not_started", "this order waits for signature or payment");
  return { orgId: k.orgId, projectId: o.projectId };
}

export const getAgentOrder = async (db: Db, auth: AgentAuth, id: string) => statusOf(db, (await keyOf(db, auth)).orgId, id);

/** provide_input: text material for a need the order lists (files go through the portal, where a person checks them). */
export async function agentInput(db: Db, auth: AgentAuth, id: string, raw: unknown) {
  const v = z.object({ label: z.string().trim().min(1).max(120), text: z.string().trim().min(1).max(20000) }).parse(raw);
  const { orgId, projectId } = await projectOf(db, auth, id);
  await addInput(db, auth.actor, { projectId, label: v.label, source: "chat", text: v.text }, orgId);
  return statusOf(db, orgId, id);
}

/** approve / request_changes on the hand-over the order shows (same rules as a person: 2 free change rounds). */
export async function agentReview(db: Db, auth: AgentAuth, id: string, raw: unknown) {
  const v = z.object({ decision: z.enum(["approve", "request_changes"]), note: z.string().trim().max(2000).optional(), stars: z.coerce.number().int().min(1).max(5).optional() }).parse(raw);
  const { orgId } = await projectOf(db, auth, id);
  const s = await statusOf(db, orgId, id);
  const approvalId = s.order && "review" in s.order ? s.order.review?.approvalId : null;
  if (!approvalId) throw new AppError(409, "nothing_to_check", "nothing is waiting for a check on this order");
  if (v.decision === "request_changes" && !v.note) throw new AppError(400, "note_required", "say what should change");
  await decideCustomerApproval(db, auth.actor, orgId, approvalId, v.decision === "approve" ? "approved" : "changes", v.note, v.decision === "approve" && v.stars ? { stars: v.stars } : undefined);
  return statusOf(db, orgId, id);
}

/** rate: once the order is complete (never shown publicly when an agent rates: there is no person's yes). */
export async function agentRate(db: Db, auth: AgentAuth, id: string, raw: unknown) {
  const v = z.object({ stars: z.coerce.number().int().min(1).max(5), note: z.string().trim().max(1000).optional() }).parse(raw);
  const { orgId, projectId } = await projectOf(db, auth, id);
  await rateProject(db, auth.actor, orgId, projectId, { stars: v.stars, note: v.note, publicOk: false });
  return statusOf(db, orgId, id);
}

/** cancel: the order-loop B rules (full refund within 24 hours with nothing delivered, otherwise a request to us). */
export async function agentCancel(db: Db, auth: AgentAuth, id: string, raw: unknown) {
  const v = z.object({ reason: z.string().trim().max(40).default("other"), note: z.string().trim().max(1000).optional() }).parse(raw ?? {});
  const k = await keyOf(db, auth);
  const [r] = await db.select().from(agentOrders).where(and(eq(agentOrders.id, id), eq(agentOrders.orgId, k.orgId)));
  if (!r) throw notFound("order");
  if (r.status === "pending") {
    await declineAgentOrder(db, auth.actor, k.orgId, id);
    return statusOf(db, k.orgId, id);
  }
  const { projectId } = await projectOf(db, auth, id);
  const done = await cancelProject(db, auth.actor, k.orgId, projectId, { reason: v.reason, note: v.note });
  return { ...(await statusOf(db, k.orgId, id)), cancel: done };
}

/* ───────────── Webhooks ───────────── */

/** Which order news an agent gets, and the agent order it belongs to. */
const PUSHED = new Set(["agent.order_confirmed", "agent.order_declined", "order.contract_reminded", "order.expired", "order.cancelled", "invoice.paid", "project.created", "project.progress", "milestone.ready", "milestone.accepted", "milestone.late", "milestone.review_extended", "project.closed", "project.cancelled", "order.cancel_declined"]);

async function agentOrderFor(db: DbOrTx, e: typeof events.$inferSelect) {
  if (!e.subjectId) return null;
  if (e.subjectType === "agent_order") return (await db.select().from(agentOrders).where(eq(agentOrders.id, e.subjectId)))[0] ?? null;
  let orderId: string | null = null;
  if (e.subjectType === "order") orderId = e.subjectId;
  else if (e.subjectType === "project") orderId = (await db.select({ o: projects.orderId }).from(projects).where(eq(projects.id, e.subjectId)))[0]?.o ?? null;
  else if (e.subjectType === "milestone") {
    const [m] = await db.select({ o: projects.orderId }).from(milestones).innerJoin(projects, eq(projects.id, milestones.projectId)).where(eq(milestones.id, e.subjectId));
    orderId = m?.o ?? null;
  } else if (e.subjectType === "invoice") {
    orderId = (await db.select({ o: invoices.orderId }).from(invoices).where(eq(invoices.id, e.subjectId)))[0]?.o ?? null;
  }
  if (!orderId) return null;
  return (await db.select().from(agentOrders).where(eq(agentOrders.orderId, orderId)))[0] ?? null;
}

/** Called by the worker for every event: queues a delivery when the order came from a buying key with a webhook. */
export async function queueWebhook(db: Db, e: typeof events.$inferSelect) {
  if (!PUSHED.has(e.type)) return false;
  const r = await agentOrderFor(db, e);
  if (!r) return false;
  const [k] = await db.select({ id: apiKeys.id, url: apiKeys.webhookUrl, revokedAt: apiKeys.revokedAt }).from(apiKeys).where(eq(apiKeys.id, r.apiKeyId));
  if (!k?.url || k.revokedAt) return false;
  const status = await statusOf(db, r.orgId, r.id).catch(() => null);
  const body = { id: `evt_${e.id}`, type: e.type, createdAt: e.createdAt.toISOString(), order: status };
  await db.insert(webhookDeliveries).values({ orgId: r.orgId, apiKeyId: k.id, eventId: e.id, type: e.type, body }).onConflictDoNothing();
  return true;
}

export const signWebhook = (secret: string, body: string, t: number) => `t=${t},v1=${createHmac("sha256", secret).update(`${t}.${body}`).digest("hex")}`;

/** Sends pending deliveries (every 10 minutes); a failing endpoint is tried 5 times, then the company sees it in the portal. */
export async function sendWebhooks(db: Db, fetchImpl: typeof fetch = fetch, now = new Date()) {
  const due = await db.select({ d: webhookDeliveries, url: apiKeys.webhookUrl, secret: apiKeys.webhookSecret }).from(webhookDeliveries).innerJoin(apiKeys, eq(apiKeys.id, webhookDeliveries.apiKeyId)).where(eq(webhookDeliveries.status, "pending")).orderBy(asc(webhookDeliveries.createdAt)).limit(50);
  let sent = 0;
  for (const { d, url, secret } of due) {
    if (!url || !secret) {
      await db.update(webhookDeliveries).set({ status: "failed", lastError: "no webhook on the key" }).where(eq(webhookDeliveries.id, d.id));
      continue;
    }
    const body = JSON.stringify(d.body);
    const t = Math.floor(now.getTime() / 1000);
    let error: string | null = null;
    try {
      const res = await fetchImpl(url, { method: "POST", headers: { "content-type": "application/json", "x-lp-signature": signWebhook(secret, body, t), "x-lp-event": d.type }, body, signal: AbortSignal.timeout(10_000), redirect: "error" });
      if (!res.ok) error = `HTTP ${res.status}`;
    } catch (err) {
      error = err instanceof Error ? err.message.slice(0, 200) : "error";
    }
    const attempts = d.attempts + 1;
    await db.update(webhookDeliveries).set(error ? { attempts, lastError: error, status: attempts >= AGENT_BUY.webhookTries ? "failed" : "pending" } : { attempts, status: "sent", sentAt: now, lastError: null }).where(eq(webhookDeliveries.id, d.id));
    if (!error) sent++;
  }
  return sent;
}

/** For the portal: the last deliveries of a company's keys (so a broken endpoint is seen). */
export async function webhookLog(db: DbOrTx, orgId: string) {
  return db.select().from(webhookDeliveries).where(eq(webhookDeliveries.orgId, orgId)).orderBy(sql`${webhookDeliveries.createdAt} desc`).limit(20);
}

