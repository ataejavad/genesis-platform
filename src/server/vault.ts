import { and, asc, desc, eq, inArray, isNull, lt, or } from "drizzle-orm";
import { z } from "zod";
import type { Db } from "@/db";
import { jobs, organizations, projectInputs, projects, projectSecrets, projectSecretViews, subscriptions } from "@/db/schema";
import type { Actor } from "./actor";
import { AppError, notFound } from "./errors";
import { audit, emit } from "./events";
import { projectNeeds } from "./projects";
import { seal, unseal } from "./secret-box";

/*
 * Secure access for a project (2026-12-26). At "needs your input" the customer hands over a login or API key on the
 * order page instead of typing it into the chat:
 *  - sealed at once (AES-256-GCM, secret-box.ts); the project input row only points here, so the order moves on by itself
 *  - only the supplier working on the project now (job assigned or delivered) and our team can look; every look is logged
 *    and the customer sees when the delivery team looked (white-label: never who it is)
 *  - the customer can remove it any time; when the project is cancelled it is wiped and the customer is asked to change
 *    those passwords (notify accessRevoked). When the project closes but its monthly service runs on, the access stays
 *    (the monthly jobs need it) and is wiped when that service ends (Javad 2026-12-26)
 * Secrets never enter events, audit rows, notifications or logs.
 */

export const giveInput = z.object({
  projectId: z.string().uuid(),
  label: z.string().trim().min(2).max(200),
  system: z.string().trim().min(2).max(80),
  username: z.string().trim().max(200).optional(),
  secret: z.string().min(1).max(4000),
  note: z.string().trim().max(500).optional(),
});

const POINTER = "🔒 Access given through the secure vault";

/** The customer hands over access for one of the project's needs. */
export async function giveAccess(db: Db, actor: Actor, orgId: string, input: z.input<typeof giveInput>) {
  const v = giveInput.parse(input);
  const [p] = await db.select().from(projects).where(and(eq(projects.id, v.projectId), eq(projects.orgId, orgId)));
  if (!p) throw notFound("project");
  if (p.status !== "running") throw new AppError(409, "not_running", "this project is not running");
  const needs = await projectNeeds(db, p.id);
  if (!needs.includes(v.label)) throw new AppError(400, "not_needed", "this project does not wait for that");
  return db.transaction(async (tx) => {
    const [input] = await tx.insert(projectInputs).values({ projectId: p.id, orgId, label: v.label, source: "vault", text: `${POINTER}: ${v.system}`, cleanText: `${POINTER}: ${v.system}`, status: "shared", createdBy: `${actor.type}:${actor.id}` }).returning();
    const [s] = await tx.insert(projectSecrets).values({ orgId, projectId: p.id, label: v.label, system: v.system, sealed: seal(JSON.stringify({ username: v.username ?? "", secret: v.secret })), note: v.note ?? null, inputId: input.id, createdBy: `${actor.type}:${actor.id}` }).returning({ id: projectSecrets.id });
    await emit(tx, actor, "vault.access_given", { type: "project_secret", id: s.id }, { orgId, projectId: p.id, code: p.code, label: v.label, system: v.system });
    await audit(tx, actor, "vault.access_given", { type: "project_secret", id: s.id }, null, { projectId: p.id, label: v.label, system: v.system });
    return { id: s.id };
  });
}

const OPEN_JOB = ["assigned", "delivered"];

/**
 * Does this supplier work on the secret's project now? A job on the project itself, or a monthly job of the
 * customer's running service for the project's package (monthly jobs carry the subscription, not the project).
 */
async function supplierMay(db: Db, partnerId: string, projectId: string) {
  const [p] = await db.select({ orgId: projects.orgId, pkg: projects.packageSlug }).from(projects).where(eq(projects.id, projectId));
  if (!p) return false;
  const subs = p.orgId && p.pkg ? (await db.select({ id: subscriptions.id }).from(subscriptions).where(and(eq(subscriptions.orgId, p.orgId), eq(subscriptions.product, p.pkg), eq(subscriptions.status, "active")))).map((x) => x.id) : [];
  const [j] = await db.select({ id: jobs.id }).from(jobs).where(and(eq(jobs.partnerId, partnerId), inArray(jobs.status, OPEN_JOB), subs.length ? or(eq(jobs.projectId, projectId), inArray(jobs.subscriptionId, subs)) : eq(jobs.projectId, projectId))).limit(1);
  return !!j;
}

type Viewer = { kind: "supplier"; partnerId: string } | { kind: "team"; userId: string };

/** Opens one secret for the delivery team (only while its job on the project is open) or our team; logged every time. */
export async function revealAccess(db: Db, secretId: string, who: Viewer, meta: { ip?: string | null } = {}) {
  const [s] = await db.select().from(projectSecrets).where(eq(projectSecrets.id, secretId));
  if (!s || s.revokedAt || !s.sealed) throw notFound("access");
  if (who.kind === "supplier") {
    if (!(await supplierMay(db, who.partnerId, s.projectId))) throw new AppError(403, "not_yours", "only the team working on this project now can open it");
  }
  const viewerId = who.kind === "supplier" ? who.partnerId : who.userId;
  const actor: Actor = who.kind === "supplier" ? { type: "user", id: `partner:${who.partnerId}` } : { type: "user", id: who.userId };
  await db.transaction(async (tx) => {
    await tx.insert(projectSecretViews).values({ secretId, orgId: s.orgId, viewer: who.kind, viewerId, ip: meta.ip ?? null });
    await emit(tx, actor, "vault.access_viewed", { type: "project_secret", id: secretId }, { orgId: s.orgId, projectId: s.projectId, viewer: who.kind });
    await audit(tx, actor, "vault.access_viewed", { type: "project_secret", id: secretId }, null, { viewer: who.kind });
  });
  const { username, secret } = JSON.parse(unseal(s.sealed)) as { username: string; secret: string };
  return { system: s.system, label: s.label, note: s.note, username, secret };
}

type Reason = "customer" | "project_closed" | "project_cancelled" | "service_ended";

/**
 * Wipes a secret: the customer removed it (the need opens again while the project runs), or the project ended
 * (project_closed / project_cancelled: the customer is asked to change the password).
 */
export async function revokeAccess(db: Db, actor: Actor, secretId: string, reason: Reason, orgId?: string) {
  return db.transaction(async (tx) => {
    const [s] = await tx.select().from(projectSecrets).where(and(eq(projectSecrets.id, secretId), orgId ? eq(projectSecrets.orgId, orgId) : undefined)).for("update");
    if (!s) throw notFound("access");
    if (s.revokedAt) return { revoked: false };
    await tx.update(projectSecrets).set({ sealed: "", revokedAt: new Date(), revokedReason: reason }).where(eq(projectSecrets.id, secretId));
    if (reason === "customer" && s.inputId) await tx.update(projectInputs).set({ status: "withheld", decidedBy: `${actor.type}:${actor.id}` }).where(eq(projectInputs.id, s.inputId));
    await emit(tx, actor, "vault.access_revoked", { type: "project_secret", id: secretId }, { orgId: s.orgId, projectId: s.projectId, label: s.label, system: s.system, reason });
    await audit(tx, actor, "vault.access_revoked", { type: "project_secret", id: secretId }, { revoked: false }, { revoked: true, reason });
    return { revoked: true };
  });
}

/**
 * Project closed or cancelled (dispatch on project.closed / project.cancelled). A closed project whose monthly service
 * still runs keeps its access: it is wiped when that service ends (wipeService).
 */
export async function wipeProject(db: Db, projectId: string, reason: "project_closed" | "project_cancelled") {
  if (reason === "project_closed") {
    const [p] = await db.select({ orgId: projects.orgId, pkg: projects.packageSlug }).from(projects).where(eq(projects.id, projectId));
    if (p?.orgId && p.pkg) {
      const [running] = await db.select({ id: subscriptions.id }).from(subscriptions).where(and(eq(subscriptions.orgId, p.orgId), eq(subscriptions.product, p.pkg), eq(subscriptions.status, "active"))).limit(1);
      if (running) return { wiped: 0, kept: true };
    }
  }
  const open = await db.select({ id: projectSecrets.id }).from(projectSecrets).where(and(eq(projectSecrets.projectId, projectId), isNull(projectSecrets.revokedAt)));
  for (const s of open) await revokeAccess(db, { type: "system", id: "vault" }, s.id, reason);
  return { wiped: open.length, kept: false };
}

/** The monthly service ended (dispatch on subscription.ended): the access of its closed projects is wiped now. */
export async function wipeService(db: Db, orgId: string, product: string) {
  const ps = await db.select({ id: projects.id }).from(projects).where(and(eq(projects.orgId, orgId), eq(projects.packageSlug, product), inArray(projects.status, ["closed", "cancelled"])));
  if (!ps.length) return { wiped: 0 };
  const open = await db.select({ id: projectSecrets.id }).from(projectSecrets).where(and(inArray(projectSecrets.projectId, ps.map((p) => p.id)), isNull(projectSecrets.revokedAt)));
  for (const s of open) await revokeAccess(db, { type: "system", id: "vault" }, s.id, "service_ended");
  return { wiped: open.length };
}

/**
 * Logins kept a long time (a monthly service keeps them): after a year, the customer should change the password and
 * hand over the new one (process audit 2027-01). Flagged by ops-watch once per year of age.
 */
export const VAULT_WATCH = { renewDays: 365 };
export async function longKeptAccess(db: Db, now = new Date()) {
  const cutoff = new Date(now.getTime() - VAULT_WATCH.renewDays * 864e5);
  const rows = await db
    .select({ id: projectSecrets.id, system: projectSecrets.system, label: projectSecrets.label, at: projectSecrets.createdAt, company: organizations.name, demo: organizations.demo })
    .from(projectSecrets)
    .innerJoin(organizations, eq(organizations.id, projectSecrets.orgId))
    .where(and(isNull(projectSecrets.revokedAt), lt(projectSecrets.createdAt, cutoff)));
  return rows.filter((r) => !r.demo).map((r) => ({ ...r, years: Math.floor((now.getTime() - r.at.getTime()) / (VAULT_WATCH.renewDays * 864e5)) }));
}

/** What a project holds in the vault, with who looked when, for the customer (delivery team, never a name) and our team. */
export async function vaultOf(db: Db, projectId: string, orgId?: string) {
  const rows = await db.select().from(projectSecrets).where(and(eq(projectSecrets.projectId, projectId), orgId ? eq(projectSecrets.orgId, orgId) : undefined)).orderBy(asc(projectSecrets.createdAt));
  const ids = rows.map((r) => r.id);
  const views = ids.length ? await db.select().from(projectSecretViews).where(inArray(projectSecretViews.secretId, ids)).orderBy(desc(projectSecretViews.at)) : [];
  return rows.map((r) => ({
    id: r.id, label: r.label, system: r.system, note: r.note, givenAt: r.createdAt, revokedAt: r.revokedAt, revokedReason: r.revokedReason,
    views: views.filter((v) => v.secretId === r.id).map((v) => ({ viewer: v.viewer as "supplier" | "team", at: v.at })),
  }));
}

/** The open secrets a supplier may open for its job's project (no secret values). */
export async function supplierVault(db: Db, partnerId: string, projectId: string) {
  if (!(await supplierMay(db, partnerId, projectId))) return [];
  return db.select({ id: projectSecrets.id, label: projectSecrets.label, system: projectSecrets.system }).from(projectSecrets).where(and(eq(projectSecrets.projectId, projectId), isNull(projectSecrets.revokedAt))).orderBy(asc(projectSecrets.createdAt));
}

/** The projects a supplier's job may hold access for: its own project, or for a monthly job the service's projects. */
export async function projectsOfJob(db: Db, job: { projectId: string | null; subscriptionId: string | null; customerOrgId: string | null }) {
  if (job.projectId) return [job.projectId];
  if (!job.subscriptionId || !job.customerOrgId) return [];
  const [sub] = await db.select({ product: subscriptions.product }).from(subscriptions).where(and(eq(subscriptions.id, job.subscriptionId), eq(subscriptions.status, "active")));
  if (!sub) return [];
  return (await db.select({ id: projects.id }).from(projects).where(and(eq(projects.orgId, job.customerOrgId), eq(projects.packageSlug, sub.product)))).map((p) => p.id);
}

/** Needs that are access to a system: the order page offers the vault for these (others are answered in the chat). */
export const isAccessNeed = (label: string) => /access|zugang|accesso|login|password|where quotes are stored/i.test(label);
