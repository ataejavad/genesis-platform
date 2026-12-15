import { and, asc, count, countDistinct, desc, eq, gte, inArray, isNull, lte, ne, sql } from "drizzle-orm";
import { z } from "zod";
import { AREAS, type AreaId, areaOfKind, GATES, MODULES_P, moduleOfProduct, moduleSwitch, personaModule, tr } from "@/config/persona-modules";
import type { Db, DbOrTx } from "@/db";
import { companyPages, contacts, customerRequests, memberships, organizations, personaFacts, personaModules, personaPeople, personas, personaTasks, subscriptions, switches, user } from "@/db/schema";
import type { Actor } from "./actor";
import { actorRef } from "./actor";
import { realOrg } from "./demo";
import { AppError, forbidden, notFound } from "./errors";
import { audit, emit } from "./events";

/*
 * Company persona = the company's brain (doc 00 §10, Javad 2026-12-05). One persona per organization holds the
 * living company brain: typed facts (versioned, never edited in place), the company's people, work the brain suggests
 * (a manager decides: EU AI Act), and which service modules it uses. Every service module reads and writes here;
 * the customer sees it all as the free "Your company brain". Persona #0 is our own company (the internal org).
 */

const DAY = 864e5;
/** Contracts whose notice date is this close get a reminder to the customer (once per fact). */
export const RENEWAL_DAYS = 30;

type PersonaRow = typeof personas.$inferSelect;

/* ───────────── Persona ───────────── */

/** The org's persona; creates it on first use (seeded from the company page we prepared before they were a customer). */
export async function ensurePersona(tx: DbOrTx, actor: Actor, orgId: string): Promise<PersonaRow> {
  const [have] = await tx.select().from(personas).where(eq(personas.orgId, orgId));
  if (have) return have;
  const [org] = await tx.select().from(organizations).where(eq(organizations.id, orgId));
  if (!org) throw notFound("organization");
  const page = await pageOf(tx, org.prospectId);
  const lang = (page?.locale ?? org.locale ?? "en").slice(0, 2);
  const summary = page ? summaryOf(page.doc) : "";
  const [p] = await tx
    .insert(personas)
    .values({ orgId, stage: org.kind === "internal" ? "active" : "seed", seededFrom: org.kind === "internal" ? "internal" : page ? "company_page" : "manual", summary: summary ? { [lang]: summary } : {}, demo: org.demo })
    .onConflictDoNothing()
    .returning();
  if (!p) return (await tx.select().from(personas).where(eq(personas.orgId, orgId)))[0];
  // the sales profile + public facts of the company page become the first facts of the company brain (no copy kept twice:
  // the page stays the prospect's view, the brain continues from it)
  const facts = page ? await insertSeedFacts(tx, actor, orgId, p.id, page.doc) : 0;
  await emit(tx, actor, "persona.created", { type: "persona", id: p.id }, { orgId, seededFrom: p.seededFrom, facts });
  await audit(tx, actor, "persona.created", { type: "persona", id: p.id }, null, { orgId, seededFrom: p.seededFrom, facts });
  return p;
}

/* ───────────── Seed: the prospect's company page → the customer's brain ───────────── */

type PageRow = { doc: Record<string, unknown>; locale: string };
type SeedFact = { kind: string; title: string; detail: string | null; data: Record<string, unknown> };

async function pageOf(tx: DbOrTx, prospectId: string | null): Promise<PageRow | undefined> {
  if (!prospectId) return undefined;
  return (await tx.select({ doc: companyPages.doc, locale: companyPages.locale }).from(companyPages).where(eq(companyPages.prospectId, prospectId)).orderBy(desc(companyPages.createdAt)).limit(1))[0];
}

function summaryOf(doc: Record<string, unknown>) {
  return ((doc as { persona?: { summary?: string } }).persona?.summary ?? "").slice(0, 600);
}

/**
 * Everything a company page (company-page-doc.ts) knows, as brain facts: the sales profile (offers, customer type,
 * pains) and the public facts with their source link. All of it is public information about the company: basis "public".
 */
export function seedFactsOf(doc: Record<string, unknown>): SeedFact[] {
  const d = doc as { persona?: { offers?: string[]; customers?: string | null; pains?: { text: string; why: string }[] }; facts?: { text: string; source?: { name: string; url: string } }[] };
  const s = d.persona ?? {};
  return [
    ...(s.offers ?? []).map((t) => ({ kind: "offer", title: t, detail: null, data: {} })),
    ...(s.customers ? [{ kind: "customer_type", title: s.customers, detail: null, data: {} }] : []),
    ...(s.pains ?? []).map((x) => ({ kind: "pain", title: x.text, detail: x.why || null, data: {} })),
    ...(d.facts ?? []).map((f) => ({ kind: "fact", title: f.text, detail: null, data: f.source ? { sourceName: f.source.name, sourceUrl: f.source.url } : {} })),
  ]
    .filter((f) => f.title?.trim())
    .map((f) => ({ ...f, title: f.title.trim().slice(0, 300) }));
}

/** Adds the page's facts the brain does not have yet (same kind + title, in any state, counts as had: a removed fact stays removed). */
async function insertSeedFacts(tx: DbOrTx, actor: Actor, orgId: string, personaId: string, doc: Record<string, unknown>) {
  const had = await tx.select({ kind: personaFacts.kind, title: personaFacts.title }).from(personaFacts).where(eq(personaFacts.personaId, personaId));
  const key = (k: string, t: string) => `${k}\u0000${t.toLowerCase()}`;
  const seen = new Set(had.map((f) => key(f.kind, f.title)));
  const fresh = seedFactsOf(doc).filter((f) => {
    const k = key(f.kind, f.title);
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
  if (fresh.length) await tx.insert(personaFacts).values(fresh.map((f) => ({ orgId, personaId, area: "profile", kind: f.kind, title: f.title, detail: f.detail, data: f.data, source: "company_page", basis: "public", createdBy: actorRef(actor) })));
  return fresh.length;
}

/**
 * The prospect behind a new customer: the one named, else the CRM company whose contact has the customer's email
 * (orders from the CRM, the company page chat and the check-up all carry that email). Not taken when another
 * customer already continues that prospect.
 */
export async function prospectFor(tx: DbOrTx, email: string): Promise<string | undefined> {
  const rows = await tx
    .select({ prospectId: contacts.prospectId, page: companyPages.id })
    .from(contacts)
    .leftJoin(companyPages, eq(companyPages.prospectId, contacts.prospectId))
    .where(sql`lower(${contacts.email}) = ${email.toLowerCase()}`)
    .limit(10);
  for (const r of [...rows.filter((x) => x.page), ...rows.filter((x) => !x.page)]) {
    const [taken] = await tx.select({ id: organizations.id }).from(organizations).where(eq(organizations.prospectId, r.prospectId)).limit(1);
    if (!taken) return r.prospectId;
  }
  return undefined;
}

/**
 * Brings what the company page knows into an existing brain: for customers linked to their prospect after the brain
 * was made (or made before the page existed). Idempotent; runs on every deploy (scripts/seed.ts).
 */
export async function importCompanyPage(db: Db, actor: Actor, orgId: string) {
  return db.transaction(async (tx) => {
    const [org] = await tx.select().from(organizations).where(eq(organizations.id, orgId));
    if (!org) throw notFound("organization");
    const page = await pageOf(tx, org.prospectId);
    if (!page) return 0;
    const p = await ensurePersona(tx, actor, orgId);
    const added = await insertSeedFacts(tx, actor, orgId, p.id, page.doc);
    const summary = summaryOf(page.doc);
    const noSummary = !Object.keys(p.summary ?? {}).length && summary;
    if (!added && !noSummary) return 0;
    const lang = (page.locale ?? org.locale ?? "en").slice(0, 2);
    await tx.update(personas).set({ ...(noSummary ? { summary: { [lang]: summary } } : {}), ...(p.seededFrom === "manual" ? { seededFrom: "company_page" } : {}) }).where(eq(personas.id, p.id));
    const version = await bump(tx, p.id);
    await emit(tx, actor, "persona.updated", { type: "persona", id: p.id }, { orgId, op: "seed_imported", facts: added, version });
    await audit(tx, actor, "persona.seed_imported", { type: "persona", id: p.id }, null, { prospectId: org.prospectId, facts: added });
    return added;
  });
}

/** Deploy-time pass: links customers to their prospect by email where nobody did, then fills each brain from its page. */
export async function syncPersonaSeeds(db: Db, actor: Actor) {
  const orgs = await db.select({ id: organizations.id, prospectId: organizations.prospectId }).from(organizations).where(eq(organizations.kind, "customer"));
  let linked = 0;
  let facts = 0;
  for (const o of orgs) {
    if (!o.prospectId) {
      const owners = await db.select({ email: user.email }).from(memberships).innerJoin(user, eq(user.id, memberships.userId)).where(and(eq(memberships.orgId, o.id), eq(memberships.role, "owner")));
      for (const ow of owners) {
        const pid = await db.transaction(async (tx) => {
          const found = await prospectFor(tx, ow.email);
          if (!found) return undefined;
          await tx.update(organizations).set({ prospectId: found }).where(and(eq(organizations.id, o.id), isNull(organizations.prospectId)));
          await audit(tx, actor, "customer.prospect_linked", { type: "organization", id: o.id }, null, { prospectId: found, by: "email" });
          return found;
        });
        if (pid) {
          linked++;
          break;
        }
      }
    }
    facts += await importCompanyPage(db, actor, o.id);
  }
  return { linked, facts };
}

export async function bump(tx: DbOrTx, personaId: string) {
  const [p] = await tx.update(personas).set({ version: sql`${personas.version} + 1` }).where(eq(personas.id, personaId)).returning({ version: personas.version });
  return p.version;
}

/** The customer looked at the seeded file and said "yes, this is us": from now on it is theirs (claimed). */
export async function claimPersona(db: Db, actor: Actor, orgId: string) {
  return db.transaction(async (tx) => {
    const p = await ensurePersona(tx, actor, orgId);
    if (p.stage !== "seed") return p;
    const [after] = await tx.update(personas).set({ stage: "claimed" }).where(eq(personas.id, p.id)).returning();
    await emit(tx, actor, "persona.updated", { type: "persona", id: p.id }, { orgId, op: "claimed", version: p.version });
    await audit(tx, actor, "persona.claimed", { type: "persona", id: p.id }, { stage: p.stage }, { stage: "claimed" });
    return after;
  });
}

/* ───────────── Facts ───────────── */

export const factInput = z.object({
  kind: z.string().min(2).max(40),
  area: z.enum(AREAS.map((a) => a.id) as [AreaId, ...AreaId[]]).optional(),
  title: z.string().min(1).max(300),
  detail: z.string().max(2000).nullish(),
  data: z.record(z.string(), z.unknown()).optional(),
  amountEur: z.number().int().min(0).nullish(),
  dueAt: z.coerce.date().nullish(),
  source: z.string().min(2).max(80),
  basis: z.enum(["contract", "consent", "legitimate_interest", "public"]).default("contract"),
  supersedes: z.string().uuid().optional(),
});

/** Adds a fact (or a new version of one: `supersedes`). The old version stays, marked superseded. */
export async function addFact(db: Db, actor: Actor, orgId: string, input: z.input<typeof factInput>) {
  const v = factInput.parse(input);
  const areaId = v.area ?? areaOfKind(v.kind);
  if (!areaId) throw new AppError(400, "invalid", `unknown fact kind "${v.kind}": give an area`);
  return db.transaction(async (tx) => {
    const p = await ensurePersona(tx, actor, orgId);
    if (v.supersedes) {
      const [old] = await tx.update(personaFacts).set({ status: "superseded" }).where(and(eq(personaFacts.id, v.supersedes), eq(personaFacts.orgId, orgId), eq(personaFacts.status, "active"))).returning({ id: personaFacts.id });
      if (!old) throw notFound("fact");
    }
    const [f] = await tx
      .insert(personaFacts)
      .values({ orgId, personaId: p.id, area: areaId, kind: v.kind, title: v.title, detail: v.detail ?? null, data: v.data ?? {}, amountEur: v.amountEur ?? null, dueAt: v.dueAt ?? null, source: v.source, basis: v.basis, supersedes: v.supersedes ?? null, createdBy: actorRef(actor) })
      .returning();
    const version = await bump(tx, p.id);
    await emit(tx, actor, "persona.updated", { type: "persona", id: p.id }, { orgId, op: v.supersedes ? "fact_changed" : "fact_added", factId: f.id, area: areaId, kind: v.kind, version });
    await audit(tx, actor, "persona.fact_added", { type: "persona_fact", id: f.id }, v.supersedes ? { supersedes: v.supersedes } : null, { area: areaId, kind: v.kind, title: v.title, source: v.source, basis: v.basis });
    return f;
  });
}

export async function removeFact(db: Db, actor: Actor, orgId: string, factId: string) {
  return db.transaction(async (tx) => {
    const [f] = await tx.update(personaFacts).set({ status: "removed" }).where(and(eq(personaFacts.id, factId), eq(personaFacts.orgId, orgId), eq(personaFacts.status, "active"))).returning();
    if (!f) throw notFound("fact");
    const version = await bump(tx, f.personaId);
    await emit(tx, actor, "persona.updated", { type: "persona", id: f.personaId }, { orgId, op: "fact_removed", factId, area: f.area, version });
    await audit(tx, actor, "persona.fact_removed", { type: "persona_fact", id: factId }, { status: "active" }, { status: "removed" });
    return f;
  });
}

/* ───────────── People and work (the brain suggests, a manager decides) ───────────── */

export const personInput = z.object({
  name: z.string().min(1).max(120),
  role: z.string().min(1).max(120),
  kind: z.enum(["human", "agent"]).default("human"),
  userId: z.string().nullish(),
  managerId: z.string().uuid().nullish(),
  isManager: z.boolean().default(false),
});

export async function addPerson(db: Db, actor: Actor, orgId: string, input: z.input<typeof personInput>) {
  const v = personInput.parse(input);
  return db.transaction(async (tx) => {
    const p = await ensurePersona(tx, actor, orgId);
    const [row] = await tx.insert(personaPeople).values({ orgId, personaId: p.id, name: v.name, role: v.role, kind: v.kind, userId: v.userId ?? null, managerId: v.managerId ?? null, isManager: v.isManager }).returning();
    const version = await bump(tx, p.id);
    await emit(tx, actor, "persona.updated", { type: "persona", id: p.id }, { orgId, op: "person_added", personId: row.id, version });
    await audit(tx, actor, "persona.person_added", { type: "persona_person", id: row.id }, null, { role: v.role, kind: v.kind, isManager: v.isManager });
    return row;
  });
}

export const taskInput = z.object({
  module: z.string().min(2).max(40),
  title: z.string().min(2).max(300),
  why: z.string().max(1000).nullish(),
  assigneeId: z.string().uuid().nullish(),
  dueAt: z.coerce.date().nullish(),
});

/** A module (agent) or our team suggests work inside the customer's company. Never assigned automatically. */
export async function suggestTask(db: Db, actor: Actor, orgId: string, input: z.input<typeof taskInput>) {
  const v = taskInput.parse(input);
  if (!personaModule(v.module)) throw new AppError(400, "invalid", `unknown module "${v.module}"`);
  return db.transaction(async (tx) => {
    const p = await ensurePersona(tx, actor, orgId);
    if (v.assigneeId) {
      const [who] = await tx.select({ id: personaPeople.id }).from(personaPeople).where(and(eq(personaPeople.id, v.assigneeId), eq(personaPeople.orgId, orgId)));
      if (!who) throw notFound("person");
    }
    const [t] = await tx.insert(personaTasks).values({ orgId, personaId: p.id, module: v.module, title: v.title, why: v.why ?? null, assigneeId: v.assigneeId ?? null, dueAt: v.dueAt ?? null, suggestedBy: actorRef(actor) }).returning();
    await emit(tx, actor, "persona.task_suggested", { type: "persona_task", id: t.id }, { orgId, module: v.module, title: v.title });
    await audit(tx, actor, "persona.task_suggested", { type: "persona_task", id: t.id }, null, { module: v.module, title: v.title, assigneeId: v.assigneeId ?? null });
    return t;
  });
}

/** Who may decide on suggested work: the company's owner/admins and the people marked as managers. */
export async function canDecide(db: DbOrTx, orgId: string, userId: string) {
  const [m] = await db.select({ role: memberships.role }).from(memberships).where(and(eq(memberships.orgId, orgId), eq(memberships.userId, userId)));
  if (m && ["owner", "admin"].includes(m.role)) return true;
  const [p] = await db.select({ id: personaPeople.id }).from(personaPeople).where(and(eq(personaPeople.orgId, orgId), eq(personaPeople.userId, userId), eq(personaPeople.isManager, true), eq(personaPeople.active, true)));
  return Boolean(p);
}

export type TaskDecision = "accept" | "drop" | "done";

export async function decideTask(db: Db, actor: Actor, orgId: string, userId: string, taskId: string, decision: TaskDecision, now = new Date()) {
  if (!(await canDecide(db, orgId, userId))) throw forbidden("only a manager decides on work for people");
  return db.transaction(async (tx) => {
    const [t] = await tx.select().from(personaTasks).where(and(eq(personaTasks.id, taskId), eq(personaTasks.orgId, orgId))).for("update");
    if (!t) throw notFound("task");
    const allowed = decision === "done" ? ["suggested", "open"] : ["suggested"];
    if (!allowed.includes(t.status)) throw new AppError(409, "conflict", `task is ${t.status}`);
    const status = decision === "accept" ? "open" : decision === "drop" ? "dropped" : "done";
    const [after] = await tx.update(personaTasks).set({ status, decidedBy: t.decidedBy ?? `user:${userId}`, decidedAt: t.decidedAt ?? now, doneAt: status === "done" ? now : null }).where(eq(personaTasks.id, taskId)).returning();
    await emit(tx, actor, "persona.task_decided", { type: "persona_task", id: taskId }, { orgId, decision, module: t.module });
    await audit(tx, actor, "persona.task_decided", { type: "persona_task", id: taskId }, { status: t.status }, { status });
    return after;
  });
}

/* ───────────── Modules (services on the brain) ───────────── */

export type ModuleState = "open" | "waitlist" | "hidden";

/** Every module with its global state: open for sale, waitlist ("coming, tell us"), or hidden. */
export async function moduleBoard(db: Db) {
  const sw = new Map((await db.select().from(switches).where(sql`${switches.id} like 'persona-module:%'`)).map((s) => [s.id, s]));
  const subs = await db
    .select({ product: subscriptions.product, orgs: countDistinct(subscriptions.orgId), mrr: sql<number>`coalesce(sum(${subscriptions.monthlyEur}), 0)::int` })
    .from(subscriptions)
    .where(and(eq(subscriptions.status, "active"), realOrg(subscriptions.orgId)))
    .groupBy(subscriptions.product);
  const interest = await db.select({ module: personaModules.module, n: count() }).from(personaModules).where(and(eq(personaModules.state, "interested"), realOrg(personaModules.orgId))).groupBy(personaModules.module);
  return MODULES_P.map((m) => {
    const mine = subs.filter((s) => m.products.includes(s.product));
    const paying = mine.reduce((t, s) => t + Number(s.orgs), 0);
    const s = sw.get(moduleSwitch(m.id));
    const state: ModuleState = s ? (s.enabled ? "open" : "hidden") : paying > 0 ? "open" : "waitlist";
    const why = s ? `switched ${s.enabled ? "on" : "off"} by ${s.updatedBy}` : paying > 0 ? "opened by its first paying customer" : "waiting for a first paying customer";
    return { ...m, state, why, paying, mrr: mine.reduce((t, x) => t + Number(x.mrr), 0), interested: Number(interest.find((i) => i.module === m.id)?.n ?? 0), switched: s ? s.enabled : null };
  });
}

/** The customer presses "I'm interested" on a module slot: a request to the team (24h answer, ops-watch) + interest on the module. */
export async function askForModule(db: Db, actor: Actor, orgId: string, userId: string | null, moduleId: string, lang: string) {
  const m = personaModule(moduleId);
  if (!m) throw notFound("module");
  const [already] = await db.select().from(personaModules).where(and(eq(personaModules.orgId, orgId), eq(personaModules.module, m.id)));
  if (already) return already;
  return db.transaction(async (tx) => {
    const text = `${tr(m.name, lang)}: ${tr(m.result, lang)}`;
    const [req] = await tx.insert(customerRequests).values({ orgId, userId, kind: "upgrade", text, dueAt: new Date(Date.now() + DAY) }).returning();
    const [org] = await tx.select({ name: organizations.name }).from(organizations).where(eq(organizations.id, orgId));
    const [row] = await tx.insert(personaModules).values({ orgId, module: m.id, state: "interested", requestId: req.id }).onConflictDoNothing().returning();
    await emit(tx, actor, "customer_request.created", { type: "customer_request", id: req.id }, { orgId, company: org.name, kind: "upgrade", text });
    await emit(tx, actor, "persona.module_requested", { type: "persona_module", id: `${orgId}:${m.id}` }, { orgId, company: org.name, module: m.id, requestId: req.id });
    await audit(tx, actor, "persona.module_requested", { type: "persona_module", id: `${orgId}:${m.id}` }, null, { module: m.id, requestId: req.id });
    return row;
  });
}

/* ───────────── The company brain (customer dashboard) ───────────── */

/** Everything the customer sees under "Your company brain". Read-only; creates the persona on first view. */
export async function companyFile(db: Db, actor: Actor, orgId: string, lang: string, now = new Date()) {
  const p = await db.transaction((tx) => ensurePersona(tx, actor, orgId));
  const [facts, people, tasks, mine, subs, board] = await Promise.all([
    db.select().from(personaFacts).where(and(eq(personaFacts.orgId, orgId), eq(personaFacts.status, "active"))).orderBy(asc(personaFacts.dueAt), desc(personaFacts.createdAt)),
    db.select().from(personaPeople).where(and(eq(personaPeople.orgId, orgId), eq(personaPeople.active, true))).orderBy(desc(personaPeople.isManager), asc(personaPeople.name)),
    db.select().from(personaTasks).where(and(eq(personaTasks.orgId, orgId), inArray(personaTasks.status, ["suggested", "open"]))).orderBy(desc(personaTasks.createdAt)).limit(30),
    db.select().from(personaModules).where(eq(personaModules.orgId, orgId)),
    db.select({ product: subscriptions.product }).from(subscriptions).where(and(eq(subscriptions.orgId, orgId), eq(subscriptions.status, "active"))),
    moduleBoard(db),
  ]);
  const areas = AREAS.map((a) => ({ id: a.id, icon: a.icon, name: tr(a.name, lang), empty: tr(a.empty, lang), core: a.core, facts: facts.filter((f) => f.area === a.id) }));
  const core = areas.filter((a) => a.core);
  const filled = core.filter((a) => (a.id === "people" ? people.length > 0 : a.facts.length > 0)).length + (Object.keys(p.summary).length ? 1 : 0);
  const completeness = Math.round((filled / (core.length + 1)) * 100);
  const activeProducts = new Set(subs.map((s) => s.product));
  const modules = board
    .map((m) => {
      const row = mine.find((x) => x.module === m.id);
      const active = m.products.some((x) => activeProducts.has(x)) || row?.state === "active";
      const mineState = active ? "active" : row?.state === "interested" ? "interested" : m.state === "hidden" ? "hidden" : m.state;
      return { id: m.id, icon: m.icon, gate: m.gate, name: tr(m.name, lang), result: tr(m.result, lang), state: mineState as "active" | "interested" | "open" | "waitlist" | "hidden", highRisk: Boolean(m.highRisk), reads: m.reads };
    })
    .filter((m) => m.state !== "hidden")
    .sort((a, b) => ["active", "interested", "open", "waitlist"].indexOf(a.state) - ["active", "interested", "open", "waitlist"].indexOf(b.state));
  const renewals = facts.filter((f) => f.area === "contracts" && f.dueAt && f.dueAt.getTime() >= now.getTime() && f.dueAt.getTime() <= now.getTime() + 90 * DAY);
  const monthlyCosts = facts.filter((f) => f.area === "money" && f.kind === "cost").reduce((t, f) => t + (f.amountEur ?? 0), 0);
  return { persona: p, summary: p.summary[lang] ?? p.summary.en ?? Object.values(p.summary)[0] ?? "", areas, people, tasks, modules, renewals, monthlyCosts, completeness };
}

export type CompanyFile = Awaited<ReturnType<typeof companyFile>>;

/**
 * What the customer's advisor chat may use from the Persona (2026-12-12: the dashboard chat answers from the Persona):
 * summary and the kept facts, compact, newest first, capped so the prompt stays small.
 */
export async function personaSnapshot(db: DbOrTx, orgId: string, lang: string, max = 40, levels?: string[]) {
  const [p] = await db.select({ summary: personas.summary, version: personas.version }).from(personas).where(eq(personas.orgId, orgId));
  if (!p) return null;
  const facts = await db
    .select({ area: personaFacts.area, kind: personaFacts.kind, title: personaFacts.title, detail: personaFacts.detail, amountEur: personaFacts.amountEur, dueAt: personaFacts.dueAt, visibility: personaFacts.visibility })
    .from(personaFacts)
    .where(and(eq(personaFacts.orgId, orgId), eq(personaFacts.status, "active"), ...(levels ? [inArray(personaFacts.visibility, levels)] : [])))
    .orderBy(desc(personaFacts.createdAt))
    .limit(max);
  const people = await db.select({ name: personaPeople.name, role: personaPeople.role }).from(personaPeople).where(and(eq(personaPeople.orgId, orgId), eq(personaPeople.active, true))).limit(20);
  return {
    summary: p.summary[lang] ?? p.summary.en ?? Object.values(p.summary)[0] ?? null,
    version: p.version,
    facts: facts.map((f) => ({ area: f.area, kind: f.kind, title: f.title, ...(f.detail ? { detail: f.detail.slice(0, 200) } : {}), ...(f.amountEur != null ? { eur: f.amountEur } : {}), ...(f.dueAt ? { due: f.dueAt.toISOString().slice(0, 10) } : {}), ...(f.visibility === "public" ? { public: true } : {}) })),
    people: people.map((x) => `${x.name} (${x.role})`),
  };
}

/** GDPR export (art. 15/20): the whole persona with history. */
export async function personaExport(db: DbOrTx, orgId: string) {
  const [p] = await db.select().from(personas).where(eq(personas.orgId, orgId));
  if (!p) return null;
  const [facts, people, tasks, modules] = await Promise.all([
    db.select().from(personaFacts).where(eq(personaFacts.orgId, orgId)),
    db.select().from(personaPeople).where(eq(personaPeople.orgId, orgId)),
    db.select().from(personaTasks).where(eq(personaTasks.orgId, orgId)),
    db.select().from(personaModules).where(eq(personaModules.orgId, orgId)),
  ]);
  return { ...p, facts, people, tasks, modules };
}

/** GDPR erasure: the company's people (names, links to logins) and the work about them go; business facts stay with the company. */
export async function erasePersonaPeople(tx: DbOrTx, orgId: string) {
  await tx.delete(personaTasks).where(eq(personaTasks.orgId, orgId));
  const gone = await tx.delete(personaPeople).where(eq(personaPeople.orgId, orgId)).returning({ id: personaPeople.id });
  return gone.length;
}

/* ───────────── Watchers ───────────── */

/** Daily: contracts whose notice date is within RENEWAL_DAYS → one reminder to the customer (persona.renewal_due → email). */
export async function renewalAlerts(db: Db, now = new Date()) {
  const due = await db
    .select()
    .from(personaFacts)
    .where(and(eq(personaFacts.area, "contracts"), eq(personaFacts.status, "active"), isNull(personaFacts.remindedAt), gte(personaFacts.dueAt, now), lte(personaFacts.dueAt, new Date(now.getTime() + RENEWAL_DAYS * DAY)), realOrg(personaFacts.orgId)));
  const actor = { type: "system", id: "persona-renewals" } as const;
  for (const f of due) {
    await db.transaction(async (tx) => {
      const [hit] = await tx.update(personaFacts).set({ remindedAt: now }).where(and(eq(personaFacts.id, f.id), isNull(personaFacts.remindedAt))).returning({ id: personaFacts.id });
      if (!hit) return;
      await emit(tx, actor, "persona.renewal_due", { type: "persona_fact", id: f.id }, { orgId: f.orgId, title: f.title, dueAt: f.dueAt!.toISOString(), amountEur: f.amountEur });
      await audit(tx, actor, "persona.renewal_due", { type: "persona_fact", id: f.id }, null, { dueAt: f.dueAt });
    });
  }
  return { reminded: due.length };
}

/** Suggested work no manager looked at for a week (ops-watch: the brain suggests, a person must decide). */
export async function staleSuggestions(db: DbOrTx, now = new Date(), days = 7) {
  return db
    .select({ id: personaTasks.id, orgId: personaTasks.orgId, title: personaTasks.title, at: personaTasks.createdAt })
    .from(personaTasks)
    .where(and(eq(personaTasks.status, "suggested"), lte(personaTasks.createdAt, new Date(now.getTime() - days * DAY)), realOrg(personaTasks.orgId)));
}

/* ───────────── Cockpit ───────────── */

/** Company gates G1–G3 (doc 00 §10) measured from real data (demo companies left out). */
export async function gateProgress(db: Db, now = new Date()) {
  const paid = await db
    .select({ orgId: subscriptions.orgId, first: sql<Date>`min(${subscriptions.startedAt})`, n: countDistinct(subscriptions.product) })
    .from(subscriptions)
    .where(and(eq(subscriptions.status, "active"), realOrg(subscriptions.orgId)))
    .groupBy(subscriptions.orgId);
  const firsts = paid.map((p) => new Date(p.first).getTime()).sort((a, b) => a - b);
  const g1Start = firsts[0] ?? null;
  const within90 = g1Start ? firsts.filter((t) => t <= g1Start + 90 * DAY).length : 0;
  const second = paid.filter((p) => Number(p.n) >= 2).length;
  const [{ n: personaCount }] = await db.select({ n: count() }).from(personas).innerJoin(organizations, eq(organizations.id, personas.orgId)).where(and(eq(organizations.kind, "customer"), eq(organizations.demo, false)));
  const [{ n: deals }] = await db.select({ n: count() }).from(personaFacts).where(and(eq(personaFacts.area, "deals"), ne(personaFacts.status, "removed"), realOrg(personaFacts.orgId)));
  const g1 = GATES[0], g2 = GATES[1], g3 = GATES[2];
  const daysLeft = g1Start ? Math.max(0, Math.ceil((g1Start + 90 * DAY - now.getTime()) / DAY)) : null;
  return [
    { id: g1.id, label: g1.label, value: within90, target: g1.paying, met: within90 >= g1.paying, note: g1Start ? `${daysLeft} of 90 days left since the first paying customer` : "the 90 days start with the first paying customer" },
    { id: g2.id, label: g2.label, value: paid.length, target: g2.paying, met: paid.length >= g2.paying && paid.length > 0 && (second / paid.length) * 100 >= g2.secondModulePct!, note: `${paid.length ? Math.round((second / paid.length) * 100) : 0}% use 2+ services (target ${g2.secondModulePct}%)` },
    { id: g3.id, label: g3.label, value: Number(personaCount), target: g3.personas!, met: Number(personaCount) >= g3.personas! && Number(deals) >= g3.deals!, note: `${deals} deal(s) between company brains` },
  ];
}

/** Every persona with how full it is and how much it is used (Cockpit › Company brains). */
export async function personaBoard(db: Db) {
  const rows = await db
    .select({ p: personas, org: { id: organizations.id, name: organizations.name, kind: organizations.kind, industry: organizations.industry, country: organizations.country } })
    .from(personas)
    .innerJoin(organizations, eq(organizations.id, personas.orgId))
    .orderBy(asc(organizations.kind), desc(personas.updatedAt));
  const facts = await db.select({ orgId: personaFacts.orgId, area: personaFacts.area, n: count() }).from(personaFacts).where(eq(personaFacts.status, "active")).groupBy(personaFacts.orgId, personaFacts.area);
  const people = await db.select({ orgId: personaPeople.orgId, n: count() }).from(personaPeople).where(eq(personaPeople.active, true)).groupBy(personaPeople.orgId);
  const tasks = await db.select({ orgId: personaTasks.orgId, n: count() }).from(personaTasks).where(eq(personaTasks.status, "suggested")).groupBy(personaTasks.orgId);
  const subs = await db.select({ orgId: subscriptions.orgId, product: subscriptions.product }).from(subscriptions).where(eq(subscriptions.status, "active"));
  const core = AREAS.filter((a) => a.core);
  return rows.map(({ p, org }) => {
    const f = facts.filter((x) => x.orgId === org.id);
    const nPeople = Number(people.find((x) => x.orgId === org.id)?.n ?? 0);
    const filled = core.filter((a) => (a.id === "people" ? nPeople > 0 : f.some((x) => x.area === a.id))).length + (Object.keys(p.summary).length ? 1 : 0);
    const modules = [...new Set(subs.filter((s) => s.orgId === org.id).map((s) => moduleOfProduct(s.product)?.id).filter(Boolean))] as string[];
    return { ...p, org, number: org.kind === "internal" ? 0 : null, facts: f.reduce((t, x) => t + Number(x.n), 0), people: nPeople, suggested: Number(tasks.find((x) => x.orgId === org.id)?.n ?? 0), completeness: Math.round((filled / (core.length + 1)) * 100), modules };
  });
}

/** One line for Cockpit › Systems. */
export async function personaKpi(db: Db) {
  const [r] = await db
    .select({ all: count(), claimed: sql<number>`count(*) filter (where ${personas.stage} <> 'seed')::int` })
    .from(personas)
    .innerJoin(organizations, eq(organizations.id, personas.orgId))
    .where(and(eq(organizations.kind, "customer"), eq(organizations.demo, false)));
  const [f] = await db.select({ n: count() }).from(personaFacts).where(and(eq(personaFacts.status, "active"), realOrg(personaFacts.orgId)));
  return { personas: Number(r.all), claimed: Number(r.claimed), facts: Number(f.n) };
}

/** Javad opens a module for sale, hides it, or leaves it on auto (open with its first paying customer). */
export async function setModuleMode(db: Db, actor: Actor, moduleId: string, mode: "on" | "off" | "auto") {
  if (!personaModule(moduleId)) throw notFound("module");
  const id = moduleSwitch(moduleId);
  await db.transaction(async (tx) => {
    const [before] = await tx.select().from(switches).where(eq(switches.id, id));
    if (mode === "auto") await tx.delete(switches).where(eq(switches.id, id));
    else await tx.insert(switches).values({ id, enabled: mode === "on", updatedBy: actorRef(actor) }).onConflictDoUpdate({ target: switches.id, set: { enabled: mode === "on", updatedBy: actorRef(actor), updatedAt: new Date() } });
    await emit(tx, actor, "switch.changed", { type: "switch", id }, { id, enabled: mode === "auto" ? null : mode === "on", mode });
    await audit(tx, actor, "switch.changed", { type: "switch", id }, before ? { enabled: before.enabled } : null, { mode });
  });
}

/** Open "add to my company brain" requests: the team turns them into facts (Cockpit › Company brains). */
export async function fileRequests(db: Db) {
  return db
    .select({ id: customerRequests.id, orgId: customerRequests.orgId, text: customerRequests.text, at: customerRequests.createdAt, company: organizations.name })
    .from(customerRequests)
    .innerJoin(organizations, eq(organizations.id, customerRequests.orgId))
    .where(and(eq(customerRequests.kind, "file"), eq(customerRequests.status, "open")))
    .orderBy(asc(customerRequests.createdAt));
}
