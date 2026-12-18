import type { PackCard } from "./offerings";
import { createHmac, randomBytes } from "node:crypto";
import { and, count, desc, eq, inArray, isNull, sql } from "drizzle-orm";
import { z } from "zod";
import { brainCopy } from "@/config/brain-copy";
import { AREAS, areaOfKind } from "@/config/persona-modules";
import type { Db, DbOrTx } from "@/db";
import { apiKeys, brainConnections, brainItems, contracts, invoices, organizations, partners, payouts, personaFacts, personaPeople, personas, projects, subscriptions, workspaceFiles } from "@/db/schema";
import { mailboxFromEnv } from "@/providers/mailbox";
import { teamChatFromEnv } from "@/providers/team-chat";
import type { Actor } from "./actor";
import { actorRef } from "./actor";
import { createApiKey } from "./api-keys";
import { AppError, notFound } from "./errors";
import { audit, emit } from "./events";
import { bump, ensurePersona, importCompanyPage } from "./persona";
import { assertPublic, ingest, normalizeUrl, suggestionsOf } from "./persona-intake";
import { seal, unseal } from "./secret-box";

/*
 * The Brain (Javad 2026-12-15, proposal "Brain and Persona", decisions taken as recommended):
 *  - ONE Persona per company with two tabs: Operations (= the Brain: everything the company works with, private) and
 *    Face (what the outside may see; going online is the paid level 5). Partners get theirs free.
 *  - The Brain LINKS work records (invoices, contracts, projects, files, items from connected apps): linked, not copied.
 *  - Facts grow by risk: low-risk private facts from the conversation are added at once with an "undo" chip; anything
 *    that could go public (offers, prices, capacity, references) waits as a suggestion the company keeps or drops;
 *    raw documents never reach the Face. Four visibility levels per fact: owner | company | private | public.
 *  - "Build your Persona" in the chat: website/VAT first (we read what is public), then at most 4 one-tap questions.
 *  - Connected apps, both ways (Javad: "it must connect to Slack, Gmail and other software"): mailbox and team chat
 *    behind src/providers (mailbox, team-chat), a webhook out and the Persona API in/out with the company's own key.
 */

export const VISIBILITIES = ["owner", "company", "private", "public"] as const;
export type Visibility = (typeof VISIBILITIES)[number];
/** manager / member of the company, our team, anyone outside */
export type Viewer = "manager" | "member" | "team" | "outside";
const SEES: Record<Viewer, Visibility[]> = { manager: ["owner", "company", "private", "public"], member: ["company", "private", "public"], team: ["private", "public"], outside: ["public"] };
export const canSee = (viewer: Viewer, v: string) => SEES[viewer].includes(v as Visibility);
export const visibleLevels = (viewer: Viewer) => SEES[viewer];

/* ───────────── Facts from the conversation (risk tiers) ───────────── */

export type LearnFact = { area?: string; kind: string; title: string; detail?: string | null };
/** kinds that speak for the company outside: they wait for the company's yes */
const OUTWARD_KINDS = new Set(["offer", "price", "capacity", "customer_ref", "service"]);

const FA_DIGITS = "۰۱۲۳۴۵۶۷۸۹";
const latin = (s: string) => s.replace(/[۰-۹]/g, (d) => String(FA_DIGITS.indexOf(d)));

const LABEL = {
  people: { en: "People", it: "Persone", de: "Mitarbeitende", fa: "تعداد نفرات" },
  sites: { en: "Sites", it: "Sedi", de: "Standorte", fa: "محل‌های کار" },
  supplier: { en: "Supplier", it: "Fornitore", de: "Lieferant", fa: "تأمین‌کننده" },
  vat: { en: "VAT number", it: "Partita IVA", de: "USt-IdNr.", fa: "شماره‌ی مالیاتی" },
  website: { en: "Website", it: "Sito", de: "Website", fa: "سایت" },
  contact: { en: "Frequent contact", it: "Contatto frequente", de: "Häufiger Kontakt", fa: "طرف ارتباط پرتکرار" },
} as const;
const L = (k: keyof typeof LABEL, lang: string) => (LABEL[k] as Record<string, string>)[lang] ?? LABEL[k].en;

/** Low-risk facts a sentence states plainly (works without AI): team size, sites, a named supplier. */
export function factsFromText(text: string, lang: string): LearnFact[] {
  const t = latin(text);
  const out: LearnFact[] = [];
  const people = t.match(/\b(\d{1,5})\s*(?:dipendenti|persone|collaboratori|addetti|employees|people|staff|mitarbeiter(?:innen|:innen)?|beschäftigte|نفر|کارمند)/i);
  if (people) out.push({ area: "people", kind: "fact", title: `${L("people", lang)}: ${people[1]}` });
  const sites = t.match(/\b(\d{1,3})\s*(?:stabiliment\w*|sedi|sede|filiali|plants?|sites?|factories|branches|werke|standorte|filialen|کارخانه|شعبه|محل)/i);
  if (sites) out.push({ area: "profile", kind: "fact", title: `${L("sites", lang)}: ${sites[1]}` });
  const sup = text.match(/(?:fornitore|supplier|lieferant|تامین.?کننده|تأمین.?کننده)\s+(?:di|del|della|dell'|of|for|für|von|برای|ی)?\s*([\p{L} ]{2,24}?)\s+(?:è|e'|is|ist|هست|است)\s+([\p{Lu}][\p{L}\d&.-]{1,30})/iu);
  // "our energy supplier is Enel" (what comes before the word)
  const pre = sup ? null : text.match(/(\p{L}{3,20})\s+(?:supplier|provider|lieferant)\s+(?:is|ist)\s+([\p{Lu}][\p{L}\d&.-]{1,30})/iu);
  const s = sup ?? pre;
  if (s && !/^(our|my|the|unser|mein|der)$/i.test(s[1].trim())) out.push({ area: "suppliers", kind: "supplier", title: `${L("supplier", lang)} (${s[1].trim()}): ${s[2]}` });
  return out;
}

const learnSchema = z.object({ kind: z.string().min(2).max(40).regex(/^[a-z_]+$/), area: z.string().max(20).optional(), title: z.string().min(2).max(300), detail: z.string().max(1000).nullish() });

export type Learned = { id: string; title: string };

/**
 * Adds facts by risk. `mode` "tiered": outward kinds become suggestions, the rest active + private (undo chip).
 * "active": the company said it itself in the guided build: active + private. "suggest": everything waits.
 * The same kind+title in any state is never added twice (a removed fact stays removed).
 */
/** "Sedi: 3" → "sedi"; a title without a short "Label:" prefix has no label. */
function labelOf(title: string) {
  const i = title.indexOf(":");
  return i > 0 && i <= 30 ? title.slice(0, i).trim().toLowerCase() : null;
}

export async function learn(db: Db, actor: Actor, orgId: string, facts: LearnFact[], source: string, mode: "tiered" | "active" | "suggest" = "tiered") {
  const clean = facts.map((f) => learnSchema.safeParse(f)).flatMap((r) => (r.success ? [r.data] : [])).slice(0, 10);
  if (!clean.length) return { added: [] as Learned[], suggested: [] as Learned[] };
  return db.transaction(async (tx) => {
    const p = await ensurePersona(tx, actor, orgId);
    const have = await tx.select({ id: personaFacts.id, kind: personaFacts.kind, title: personaFacts.title, status: personaFacts.status }).from(personaFacts).where(eq(personaFacts.orgId, orgId));
    const seen = new Set(have.map((h) => `${h.kind}|${h.title.trim().toLowerCase()}`));
    const added: Learned[] = [];
    const suggested: Learned[] = [];
    for (const f of clean) {
      const key = `${f.kind}|${f.title.trim().toLowerCase()}`;
      const area = AREAS.some((a) => a.id === f.area) ? f.area! : (areaOfKind(f.kind) ?? "profile");
      if (seen.has(key)) continue;
      seen.add(key);
      const wait = mode === "suggest" || (mode === "tiered" && OUTWARD_KINDS.has(f.kind));
      const [row] = await tx
        .insert(personaFacts)
        .values({ orgId, personaId: p.id, area, kind: f.kind, title: f.title.trim(), detail: f.detail ?? null, source, basis: "contract", status: wait ? "suggested" : "active", visibility: "private", createdBy: actorRef(actor) })
        .returning({ id: personaFacts.id, title: personaFacts.title });
      (wait ? suggested : added).push(row);
      // "Sites: 3" replaces an older "Sites: 2": same kind and label, the old one is kept as superseded (never overwritten)
      const label = labelOf(row.title);
      if (!wait && label) {
        const old = have.filter((h) => h.status === "active" && h.kind === f.kind && h.id !== row.id && labelOf(h.title) === label).map((h) => h.id);
        if (old.length) {
          await tx.update(personaFacts).set({ status: "superseded" }).where(inArray(personaFacts.id, old));
          await tx.update(personaFacts).set({ supersedes: old[0] }).where(eq(personaFacts.id, row.id));
          for (const id of old) await audit(tx, actor, "persona.fact_superseded", { type: "persona_fact", id }, null, { by: row.id });
        }
      }
      await audit(tx, actor, "persona.fact_added", { type: "persona_fact", id: row.id }, null, { area, kind: f.kind, title: row.title, source, status: wait ? "suggested" : "active" });
    }
    if (added.length || suggested.length) {
      const version = await bump(tx, p.id);
      await emit(tx, actor, "persona.updated", { type: "persona", id: p.id }, { orgId, op: "learned", source, added: added.map((a) => a.id), suggested: suggested.map((s) => s.id), version });
    }
    return { added, suggested };
  });
}

/* ───────────── The side panel and the two tabs ───────────── */

/** Completeness, chapters with where their facts came from, suggestions waiting. Read-only. */
export async function personaPanel(db: DbOrTx, orgId: string, lang: string) {
  const [p] = await db.select({ summary: personas.summary }).from(personas).where(eq(personas.orgId, orgId));
  const facts = await db.select({ area: personaFacts.area, source: personaFacts.source, status: personaFacts.status }).from(personaFacts).where(and(eq(personaFacts.orgId, orgId), inArray(personaFacts.status, ["active", "suggested"])));
  const [ppl] = await db.select({ n: count() }).from(personaPeople).where(and(eq(personaPeople.orgId, orgId), eq(personaPeople.active, true)));
  const active = facts.filter((f) => f.status === "active");
  const core = AREAS.filter((a) => a.core);
  const filled = core.filter((a) => (a.id === "people" ? Number(ppl?.n ?? 0) > 0 || active.some((f) => f.area === "people") : active.some((f) => f.area === a.id))).length + (p && Object.keys(p.summary).length ? 1 : 0);
  const c = brainCopy(lang);
  const sourceOf = (s: string) => c.panel.from[s.split(":")[0]] ?? s.split(":")[0];
  const chapters = core.map((a) => {
    const mine = active.filter((f) => f.area === a.id);
    const top = Object.entries(mine.reduce<Record<string, number>>((m, f) => ({ ...m, [sourceOf(f.source)]: (m[sourceOf(f.source)] ?? 0) + 1 }), {})).sort((x, y) => y[1] - x[1])[0]?.[0] ?? null;
    // people live in their own table (persona_people), named by the company itself
    if (a.id === "people" && Number(ppl?.n ?? 0) > 0) return { id: a.id, icon: a.icon, name: (a.name as Record<string, string>)[lang] ?? a.name.en, n: Number(ppl?.n ?? 0) + mine.length, from: top ?? c.panel.from.user };
    return { id: a.id, icon: a.icon, name: (a.name as Record<string, string>)[lang] ?? a.name.en, n: mine.length, from: top };
  });
  return { completeness: Math.round((filled / (core.length + 1)) * 100), chapters, fresh: facts.filter((f) => f.status === "suggested").length };
}
export type PersonaPanel = Awaited<ReturnType<typeof personaPanel>>;

type LinkItem = { title: string; href: string | null; at: string | null };
type LinkGroup = { key: string; icon: string; n: number; items: LinkItem[] };
const ymd = (d: Date | null | undefined) => (d ? d.toISOString().slice(0, 10) : null);

/** What the Brain is linked to: the records stay where they live; this is the list of pointers. */
export async function linkedRecords(db: DbOrTx, who: { orgId: string; partnerId?: string }): Promise<LinkGroup[]> {
  const items = await db.select().from(brainItems).where(eq(brainItems.orgId, who.orgId)).orderBy(desc(brainItems.at)).limit(5);
  const [itemN] = await db.select({ n: count() }).from(brainItems).where(eq(brainItems.orgId, who.orgId));
  const fileWhere = who.partnerId ? eq(workspaceFiles.partnerId, who.partnerId) : and(eq(workspaceFiles.orgId, who.orgId), isNull(workspaceFiles.partnerId));
  const files = await db.select().from(workspaceFiles).where(fileWhere).orderBy(desc(workspaceFiles.createdAt)).limit(5);
  const [fileN] = await db.select({ n: count() }).from(workspaceFiles).where(fileWhere);
  const groups: LinkGroup[] = [];
  if (who.partnerId) {
    const cons = await db.select().from(contracts).where(eq(contracts.partnerId, who.partnerId)).orderBy(desc(contracts.createdAt)).limit(5);
    groups.push({ key: "contracts", icon: "📝", n: cons.length, items: cons.map((c) => ({ title: c.title, href: "/partner/contract", at: ymd(c.createdAt) })) });
  } else {
    const inv = await db.select().from(invoices).where(eq(invoices.orgId, who.orgId)).orderBy(desc(invoices.createdAt)).limit(5);
    const [invN] = await db.select({ n: count() }).from(invoices).where(eq(invoices.orgId, who.orgId));
    const cons = await db.select().from(contracts).where(eq(contracts.orgId, who.orgId)).orderBy(desc(contracts.createdAt)).limit(5);
    const proj = await db.select().from(projects).where(eq(projects.orgId, who.orgId)).orderBy(desc(projects.createdAt)).limit(5);
    const [projN] = await db.select({ n: count() }).from(projects).where(eq(projects.orgId, who.orgId));
    groups.push({ key: "invoices", icon: "🧾", n: Number(invN?.n ?? 0), items: inv.map((i) => ({ title: `${i.number ?? i.title} · €${i.totalEur}`, href: "/portal/billing", at: ymd(i.createdAt) })) });
    groups.push({ key: "contracts", icon: "📝", n: cons.length, items: cons.map((c) => ({ title: c.title, href: `/portal/contract/${c.id}`, at: ymd(c.createdAt) })) });
    groups.push({ key: "projects", icon: "🛠️", n: Number(projN?.n ?? 0), items: proj.map((p) => ({ title: `${p.code} · ${p.title}`, href: "/portal/results", at: ymd(p.createdAt) })) });
  }
  groups.push({ key: "files", icon: "📎", n: Number(fileN?.n ?? 0), items: files.map((f) => ({ title: f.name, href: `/api/workspace-files/${f.id}`, at: ymd(f.createdAt) })) });
  groups.push({ key: "items", icon: "🔌", n: Number(itemN?.n ?? 0), items: items.map((i) => ({ title: i.who ? `${i.title} · ${i.who}` : i.title, href: i.ref, at: ymd(i.at) })) });
  return groups;
}

/** Summaries from work, never the documents themselves (the Face may only ever get these). */
export async function workPatterns(db: DbOrTx, who: { orgId: string; partnerId?: string }) {
  if (who.partnerId) {
    // a payout exists for every accepted delivery: jobs done = payouts, paid = the paid ones
    const pays = await db.select({ eur: payouts.amountEur, status: payouts.status }).from(payouts).where(eq(payouts.partnerId, who.partnerId));
    const jobsDone = { n: pays.length };
    const paid = { eur: pays.filter((x) => x.status === "paid").reduce((t, x) => t + x.eur, 0) };
    const [files] = await db.select({ n: count() }).from(workspaceFiles).where(eq(workspaceFiles.partnerId, who.partnerId));
    return [
      { key: "jobs", value: String(jobsDone?.n ?? 0) },
      { key: "payouts", value: `€${paid?.eur ?? 0}` },
      { key: "files", value: String(files?.n ?? 0) },
    ];
  }
  const subs = await db.select({ fee: subscriptions.monthlyEur }).from(subscriptions).where(and(eq(subscriptions.orgId, who.orgId), eq(subscriptions.status, "active")));
  const [proj] = await db.select({ n: count() }).from(projects).where(eq(projects.orgId, who.orgId));
  const [paid] = await db.select({ n: count() }).from(invoices).where(and(eq(invoices.orgId, who.orgId), eq(invoices.status, "paid")));
  const [files] = await db.select({ n: count() }).from(workspaceFiles).where(and(eq(workspaceFiles.orgId, who.orgId), isNull(workspaceFiles.partnerId)));
  return [
    { key: "services", value: String(subs.length) },
    { key: "fee", value: `€${subs.reduce((t, s) => t + (s.fee ?? 0), 0)}` },
    { key: "projects", value: String(proj?.n ?? 0) },
    { key: "paid", value: String(paid?.n ?? 0) },
    { key: "files", value: String(files?.n ?? 0) },
  ];
}

/** Facts the given viewer may see, by area (the Face tab = viewer "outside"). */
export async function factsFor(db: DbOrTx, orgId: string, viewer: Viewer) {
  return db
    .select()
    .from(personaFacts)
    .where(and(eq(personaFacts.orgId, orgId), eq(personaFacts.status, "active"), inArray(personaFacts.visibility, visibleLevels(viewer))))
    .orderBy(personaFacts.area, desc(personaFacts.createdAt));
}

/* ───────────── "Build your Persona" in the chat ───────────── */

export type BrainCard =
  | { type: "choices"; options: string[] }
  | { type: "learned"; data: Learned[] }
  | { type: "fresh"; data: { id: string; title: string; area: string }[] }
  | { type: "persona"; data: PersonaPanel & { href: string } }
  // package cards made with the Persona (2026-12-17): confirm or remove each one in the chat
  | PackCard;

export type BuildStep = "site" | "sell" | "customers" | "size" | "sites";
export type Side = "portal" | "partner";

const question = (lang: string, side: Side, step: BuildStep) => {
  const b = brainCopy(lang).build;
  return { site: b.site, sell: side === "partner" ? b.sellPartner : b.sell, customers: b.customers, size: b.size, sites: b.sites }[step];
};
const options = (lang: string, step: BuildStep) => {
  const b = brainCopy(lang).build;
  return step === "customers" ? b.customerOpts : step === "size" ? b.sizeOpts : step === "sites" ? b.siteOpts : step === "site" ? [b.noSite] : [];
};

/** Which build question the last answer asked (it always ends with the question). */
export function buildStepOf(lastBot: string | undefined, lang: string, side: Side): BuildStep | null {
  if (!lastBot) return null;
  return (["site", "sell", "customers", "size", "sites"] as BuildStep[]).find((s) => lastBot.trim().endsWith(question(lang, side, s))) ?? null;
}

const BUILD_RE = /(build|create|make|start|complete|crea|costruisc|complet|erstell|bau|vervollst|بساز|ساختن|ایجاد|کامل).{0,40}(persona|پرسونا)|^\s*(persona|پرسونا)\s*$/i;
export const wantsBuild = (text: string, lang: string) => text.trim() === brainCopy(lang).build.ask || BUILD_RE.test(text);

const KIND_OF: Record<Exclude<BuildStep, "site">, string> = { sell: "offer", customers: "customer_type", size: "fact", sites: "fact" };

/** Next question still worth asking (a chapter that already has the fact is skipped). */
async function nextStep(db: DbOrTx, orgId: string, after: BuildStep): Promise<BuildStep | null> {
  const order: BuildStep[] = ["sell", "customers", "size", "sites"];
  const rest = order.slice(after === "site" ? 0 : order.indexOf(after as Exclude<BuildStep, "site">) + 1);
  const have = await db.select({ kind: personaFacts.kind, area: personaFacts.area, title: personaFacts.title }).from(personaFacts).where(and(eq(personaFacts.orgId, orgId), eq(personaFacts.status, "active")));
  const done = (s: BuildStep) =>
    s === "sell" ? have.some((h) => h.kind === "offer") : s === "customers" ? have.some((h) => h.kind === "customer_type") : s === "size" ? have.some((h) => h.area === "people" && h.kind === "fact") : have.some((h) => Object.values(LABEL.sites).some((l) => h.title.startsWith(`${l}:`)));
  return rest.find((s) => !done(s)) ?? null;
}

const looksLikeVat = (s: string) => /^(?:[A-Z]{2})?\s?\d{8,12}$/i.test(s.replace(/[\s.]/g, ""));

/**
 * One turn of the guided build. Returns null when the message is not part of it. Answers are the company's own words,
 * so they are kept at once (private, with undo); what we read from the website waits as suggestions.
 */
export async function buildTurn(db: Db, actor: Actor, orgId: string, lang: string, side: Side, text: string, lastBot: string | undefined, opts: { fetchImpl?: typeof fetch; resolve?: (h: string) => Promise<string[]> } = {}): Promise<{ text: string; cards: BrainCard[] } | null> {
  const c = brainCopy(lang);
  const step = buildStepOf(lastBot, lang, side);
  const ask = (s: BuildStep, lead?: string): { text: string; cards: BrainCard[] } => ({ text: lead ? `${lead}\n\n${question(lang, side, s)}` : question(lang, side, s), cards: options(lang, s).length ? [{ type: "choices", options: options(lang, s) }] : [] });
  if (!step) return wantsBuild(text, lang) ? ask("site") : null;
  const answer = text.trim().slice(0, 300);
  // a one-tap question answered with something else (a new question, a long sentence) leaves the build: normal chat
  const norm = (x: string) => latin(x).replace(/[\s–-]+/g, "").toLowerCase();
  if ((step === "size" || step === "sites") && !options(lang, step).some((o) => norm(o) === norm(answer)) && !/^\d{1,5}$/.test(latin(answer))) return null;
  if (step === "customers" && !options(lang, step).includes(answer) && answer.length > 60) return null;
  const cards: BrainCard[] = [];
  let lead = c.build.readNone;
  if (step === "site") {
    if (answer && answer !== c.build.noSite) {
      if (looksLikeVat(answer)) {
        const r = await learn(db, actor, orgId, [{ area: "profile", kind: "fact", title: `${L("vat", lang)}: ${answer.replace(/\s/g, "").toUpperCase()}` }], "build", "active");
        if (r.added.length) cards.push({ type: "learned", data: r.added });
      } else {
        try {
          normalizeUrl(answer);
          await importCompanyPage(db, actor, orgId).catch(() => null);
          const read = await ingest(db, actor, orgId, null, { kind: "website", url: answer }, { lang, fetchImpl: opts.fetchImpl, resolve: opts.resolve });
          const fresh = (await suggestionsOf(db, orgId)).slice(0, 8);
          if (fresh.length) cards.push({ type: "fresh", data: fresh.map((f) => ({ id: f.id, title: f.title, area: f.area })) });
          if (read.suggested) lead = c.build.read.replace("{n}", String(read.suggested));
        } catch {
          // not a reachable website: keep going with the questions
        }
      }
    }
  } else if (answer) {
    const title = step === "size" ? `${L("people", lang)}: ${answer}` : step === "sites" ? `${L("sites", lang)}: ${answer}` : answer;
    const r = await learn(db, actor, orgId, [{ area: step === "size" ? "people" : "profile", kind: KIND_OF[step], title }], "build", "active");
    if (r.added.length) cards.push({ type: "learned", data: r.added });
    lead = "";
  }
  const next = await nextStep(db, orgId, step);
  if (next) {
    const q = ask(next, lead || undefined);
    return { text: q.text, cards: [...cards, ...q.cards] };
  }
  const panel = await personaPanel(db, orgId, lang);
  cards.push({ type: "persona", data: { ...panel, href: side === "partner" ? "/partner/persona" : "/portal/company" } });
  return { text: c.build.done.replace("{n}", String(panel.completeness)), cards };
}

/* ───────────── Connected apps ───────────── */

export type Connector = "mailbox" | "team_chat";
const appUrl = () => (process.env.APP_URL ?? process.env.BETTER_AUTH_URL ?? "http://localhost:3000").replace(/\/$/, "");
export const callbackUri = (connector: Connector) => `${appUrl()}/api/brain/connect/${connector}/callback`;
const stateKey = () => process.env.CONNECTOR_SECRET ?? process.env.BETTER_AUTH_SECRET ?? "genesis-dev-only";
const signState = (id: string) => `${id}.${createHmac("sha256", stateKey()).update(`brain:${id}`).digest("base64url").slice(0, 32)}`;

export async function connectionsOf(db: DbOrTx, orgId: string) {
  const rows = await db.select().from(brainConnections).where(eq(brainConnections.orgId, orgId)).orderBy(desc(brainConnections.createdAt));
  const keys = await db.select({ id: apiKeys.id, prefix: apiKeys.prefix, name: apiKeys.name, lastUsedAt: apiKeys.lastUsedAt, createdAt: apiKeys.createdAt }).from(apiKeys).where(and(eq(apiKeys.orgId, orgId), isNull(apiKeys.revokedAt)));
  const latest = (c: string) => rows.find((r) => r.connector === c && r.status !== "off") ?? null;
  const view = (r: (typeof rows)[number] | null) => r && { id: r.id, status: r.status, label: r.label, lastSyncAt: r.lastSyncAt, lastError: r.lastError, provider: r.provider };
  return {
    mailbox: { ready: mailboxFromEnv().ready, provider: mailboxFromEnv().provider, row: view(latest("mailbox")) },
    team_chat: { ready: teamChatFromEnv().ready, provider: teamChatFromEnv().provider, row: view(latest("team_chat")) },
    webhook: view(latest("webhook")),
    keys,
  };
}
export type Connections = Awaited<ReturnType<typeof connectionsOf>>;

/** Starts the sign-in with the company's app; the row waits as "pending" until the callback. */
export async function startConnect(db: Db, actor: Actor, orgId: string, connector: Connector, returnTo: string) {
  const app = connector === "mailbox" ? mailboxFromEnv() : teamChatFromEnv();
  if (!app.ready) throw new AppError(409, "not_ready", "this connection is not switched on yet");
  const [row] = await db.insert(brainConnections).values({ orgId, connector, provider: app.provider, direction: connector === "mailbox" ? "in" : "both", status: "pending", config: { returnTo }, createdBy: actorRef(actor) }).returning();
  return { url: app.authUrl(signState(row.id), callbackUri(connector)) };
}

export async function finishConnect(db: Db, actor: Actor, connector: Connector, code: string, state: string) {
  const id = state.split(".")[0];
  if (!/^[0-9a-f-]{36}$/.test(id) || signState(id) !== state) throw new AppError(400, "invalid", "sign-in link does not match");
  const [row] = await db.select().from(brainConnections).where(and(eq(brainConnections.id, id), eq(brainConnections.connector, connector), eq(brainConnections.status, "pending")));
  if (!row) throw notFound("connection");
  let label = "";
  let secret = "";
  let config: Record<string, unknown> = { returnTo: row.config.returnTo };
  if (connector === "mailbox") {
    const a = await mailboxFromEnv().exchange(code, callbackUri(connector));
    label = a.account;
    secret = a.refreshToken;
  } else {
    const a = await teamChatFromEnv().exchange(code, callbackUri(connector));
    label = a.channelName ? `${a.team} · #${a.channelName}` : a.team;
    secret = a.token;
    config = { ...config, channel: a.channel };
  }
  await db.transaction(async (tx) => {
    // one live connection per app: the older one is switched off
    await tx.update(brainConnections).set({ status: "off", secret: null, updatedAt: new Date() }).where(and(eq(brainConnections.orgId, row.orgId), eq(brainConnections.connector, connector), eq(brainConnections.status, "connected")));
    await tx.update(brainConnections).set({ status: "connected", label, secret: seal(secret), config, updatedAt: new Date() }).where(eq(brainConnections.id, id));
    await emit(tx, actor, "brain.connected", { type: "brain_connection", id }, { orgId: row.orgId, connector, provider: row.provider });
    await audit(tx, actor, "brain.connected", { type: "brain_connection", id }, { status: "pending" }, { status: "connected", connector, label });
  });
  return { orgId: row.orgId, returnTo: String(row.config.returnTo ?? "/portal/company") };
}

export async function disconnect(db: Db, actor: Actor, orgId: string, id: string) {
  await db.transaction(async (tx) => {
    const [row] = await tx.update(brainConnections).set({ status: "off", secret: null, updatedAt: new Date() }).where(and(eq(brainConnections.id, id), eq(brainConnections.orgId, orgId))).returning();
    if (!row) throw notFound("connection");
    await emit(tx, actor, "brain.disconnected", { type: "brain_connection", id }, { orgId, connector: row.connector });
    await audit(tx, actor, "brain.disconnected", { type: "brain_connection", id }, { status: "connected" }, { status: "off" });
  });
}

/** A webhook out: every new fact is POSTed there, signed. Returns the signing secret once. */
export async function saveWebhook(db: Db, actor: Actor, orgId: string, raw: string, opts: { resolve?: (h: string) => Promise<string[]> } = {}) {
  const u = normalizeUrl(raw);
  if (u.protocol !== "https:") throw new AppError(400, "invalid", "the address must start with https://");
  await assertPublic(u, opts.resolve);
  const signing = randomBytes(24).toString("base64url");
  return db.transaction(async (tx) => {
    await tx.update(brainConnections).set({ status: "off", secret: null, updatedAt: new Date() }).where(and(eq(brainConnections.orgId, orgId), eq(brainConnections.connector, "webhook"), eq(brainConnections.status, "connected")));
    const [row] = await tx.insert(brainConnections).values({ orgId, connector: "webhook", provider: "ours", direction: "out", status: "connected", label: u.host, secret: seal(signing), config: { url: u.toString() }, createdBy: actorRef(actor) }).returning();
    await emit(tx, actor, "brain.connected", { type: "brain_connection", id: row.id }, { orgId, connector: "webhook", provider: "ours" });
    await audit(tx, actor, "brain.connected", { type: "brain_connection", id: row.id }, null, { connector: "webhook", host: u.host });
    return { id: row.id, signing };
  });
}

/** The company's own Persona API key (read + write its Persona only). The plain key is returned once. */
export async function createPersonaKey(db: Db, actor: Actor, orgId: string) {
  const k = await createApiKey(db, { name: `persona:${orgId.slice(0, 8)}`, scopes: ["persona:read", "persona:write"], orgId });
  await db.transaction(async (tx) => {
    await emit(tx, actor, "brain.connected", { type: "api_key", id: k.id }, { orgId, connector: "api", provider: "ours" });
    await audit(tx, actor, "brain.key_created", { type: "api_key", id: k.id }, null, { orgId });
  });
  return k;
}

export async function revokePersonaKey(db: Db, actor: Actor, orgId: string, keyId: string) {
  await db.transaction(async (tx) => {
    const [k] = await tx.update(apiKeys).set({ revokedAt: new Date() }).where(and(eq(apiKeys.id, keyId), eq(apiKeys.orgId, orgId), isNull(apiKeys.revokedAt))).returning({ id: apiKeys.id });
    if (!k) throw notFound("key");
    await emit(tx, actor, "brain.disconnected", { type: "api_key", id: keyId }, { orgId, connector: "api" });
    await audit(tx, actor, "brain.key_revoked", { type: "api_key", id: keyId }, null, { orgId });
  });
}

/* ───────────── In: connected apps feed the Brain ───────────── */

const itemsInput = z.array(z.object({ id: z.string().min(1).max(200), title: z.string().min(1).max(200), detail: z.string().max(500).nullish(), who: z.string().max(120).nullish(), url: z.url().max(500).nullish(), at: z.coerce.date().optional(), kind: z.enum(["email", "message", "record"]).default("record") })).max(100);

async function saveItems(db: DbOrTx, orgId: string, connectionId: string, rows: z.infer<typeof itemsInput>) {
  if (!rows.length) return 0;
  const r = await db
    .insert(brainItems)
    .values(rows.map((x) => ({ orgId, connectionId, kind: x.kind, title: x.title, detail: x.detail ?? null, who: x.who ?? null, ref: x.url ?? null, extId: x.id, at: x.at ?? new Date() })))
    .onConflictDoNothing()
    .returning({ id: brainItems.id });
  return r.length;
}

/** Who the company writes with most (≥3 emails in 30 days) → a suggestion it keeps or drops. */
async function contactPatterns(db: Db, actor: Actor, orgId: string, lang: string) {
  const n = count();
  const rows = await db
    .select({ who: brainItems.who, n })
    .from(brainItems)
    .where(and(eq(brainItems.orgId, orgId), eq(brainItems.kind, "email"), sql`${brainItems.who} is not null`, sql`${brainItems.at} > now() - interval '30 days'`))
    .groupBy(brainItems.who)
    .having(sql`count(*) >= 3`)
    .orderBy(desc(n))
    .limit(5);
  const list = rows.map((r) => ({ who: r.who ?? "", n: Number(r.n) })).filter((r) => r.who && !/gmail|google|outlook|yahoo|linkedin|noreply|no-reply/i.test(r.who));
  if (!list.length) return 0;
  const r = await learn(db, actor, orgId, list.map((x) => ({ area: "deals", kind: "contact", title: `${L("contact", lang)}: ${x.who}`, detail: null })), "sync:mailbox", "suggest");
  return r.suggested.length;
}

/** Job brain.sync: reads every connected mailbox and team chat since its last read. One failure never stops the rest. */
export async function syncBrain(db: Db, now = new Date()) {
  const actor: Actor = { type: "system", id: "brain-sync" };
  const rows = await db.select().from(brainConnections).where(and(eq(brainConnections.status, "connected"), inArray(brainConnections.connector, ["mailbox", "team_chat"])));
  let items = 0;
  let suggested = 0;
  let failed = 0;
  for (const c of rows) {
    const since = c.lastSyncAt ?? new Date(now.getTime() - 30 * 864e5);
    try {
      const token = unseal(c.secret ?? "");
      let got: z.infer<typeof itemsInput> = [];
      if (c.connector === "mailbox") {
        got = (await mailboxFromEnv().recent(token, since, 100)).map((m) => ({ id: m.id, title: m.subject || "(no subject)", who: m.fromDomain || null, url: m.link, at: m.at, kind: "email" as const }));
      } else if (typeof c.config.channel === "string") {
        got = (await teamChatFromEnv().recent(token, c.config.channel, since, 100)).map((m) => ({ id: m.id, title: m.text.slice(0, 200), who: String(c.label.split("·")[1] ?? "").trim() || null, url: m.link, at: m.at, kind: "message" as const }));
      }
      items += await saveItems(db, c.orgId, c.id, got);
      const [org] = await db.select({ locale: organizations.locale }).from(organizations).where(eq(organizations.id, c.orgId));
      if (c.connector === "mailbox") suggested += await contactPatterns(db, actor, c.orgId, org?.locale?.slice(0, 2) ?? "en");
      await db.update(brainConnections).set({ lastSyncAt: now, lastError: null, updatedAt: now }).where(eq(brainConnections.id, c.id));
    } catch (err) {
      failed++;
      await db.update(brainConnections).set({ status: "error", lastError: (err instanceof Error ? err.message : "failed").slice(0, 200), updatedAt: now }).where(eq(brainConnections.id, c.id));
    }
  }
  return { connections: rows.length, items, suggested, failed };
}

/** Connections that stopped working (ops-watch tells the team; the company sees "needs attention"). */
export async function brokenConnections(db: DbOrTx) {
  return db.select({ id: brainConnections.id, orgId: brainConnections.orgId, connector: brainConnections.connector, lastError: brainConnections.lastError, name: organizations.name }).from(brainConnections).innerJoin(organizations, eq(organizations.id, brainConnections.orgId)).where(and(eq(brainConnections.status, "error"), eq(organizations.demo, false)));
}

/* ───────────── Out: the Brain tells the company's apps ───────────── */

/** On persona.updated (facts learned or added): one line to the company's Slack and its webhook. Never owner-only facts. */
export async function pushBrainUpdate(db: Db, payload: { orgId?: string; op?: string; factId?: string; added?: string[]; suggested?: string[] }, fetchImpl: typeof fetch = fetch) {
  if (!payload.orgId || !["learned", "fact_added", "fact_changed"].includes(payload.op ?? "")) return 0;
  const ids = [...(payload.added ?? []), ...(payload.suggested ?? []), ...(payload.factId ? [payload.factId] : [])];
  if (!ids.length) return 0;
  const outs = await db.select().from(brainConnections).where(and(eq(brainConnections.orgId, payload.orgId), eq(brainConnections.status, "connected"), inArray(brainConnections.connector, ["webhook", "team_chat"])));
  if (!outs.length) return 0;
  const facts = (await db.select().from(personaFacts).where(and(eq(personaFacts.orgId, payload.orgId), inArray(personaFacts.id, ids)))).filter((f) => f.visibility !== "owner");
  if (!facts.length) return 0;
  const text = facts.map((f) => `• ${f.status === "suggested" ? "(to check) " : ""}${f.title}`).join("\n");
  let sent = 0;
  for (const o of outs) {
    try {
      if (o.connector === "webhook") {
        const body = JSON.stringify({ event: "persona.facts", text: `Persona:\n${text}`, facts: facts.map((f) => ({ id: f.id, area: f.area, kind: f.kind, title: f.title, status: f.status, visibility: f.visibility })) });
        const sig = createHmac("sha256", unseal(o.secret ?? "")).update(body).digest("hex");
        const r = await fetchImpl(String(o.config.url), { method: "POST", headers: { "content-type": "application/json", "x-persona-signature": `sha256=${sig}` }, body, redirect: "error", signal: AbortSignal.timeout(10_000) });
        if (!r.ok) throw new Error(`webhook answered ${r.status}`);
      } else if (typeof o.config.channel === "string") {
        await teamChatFromEnv().post(unseal(o.secret ?? ""), o.config.channel, `Persona:\n${text}`);
      }
      sent++;
    } catch (err) {
      await db.update(brainConnections).set({ status: "error", lastError: (err instanceof Error ? err.message : "failed").slice(0, 200), updatedAt: new Date() }).where(eq(brainConnections.id, o.id));
    }
  }
  return sent;
}

/* ───────────── The Persona API (the company's own key) ───────────── */

/** GET /api/v1/persona/brain: the Persona as the company's software sees it (no managers-only facts). */
export async function brainForApi(db: DbOrTx, orgId: string) {
  const [p] = await db.select({ summary: personas.summary, version: personas.version }).from(personas).where(eq(personas.orgId, orgId));
  const facts = await factsFor(db, orgId, "member");
  return { version: p?.version ?? 0, summary: p?.summary ?? {}, facts: facts.map((f) => ({ id: f.id, area: f.area, kind: f.kind, title: f.title, detail: f.detail, amountEur: f.amountEur, dueAt: f.dueAt, visibility: f.visibility, source: f.source })) };
}

const apiWrite = z.object({ facts: z.array(z.object({ kind: z.string(), area: z.string().optional(), title: z.string(), detail: z.string().nullish() })).max(50).default([]), items: itemsInput.default([]) });

/** POST /api/v1/persona/brain: facts arrive as suggestions (the company keeps them); records become linked items. */
export async function brainFromApi(db: Db, actor: Actor, orgId: string, raw: unknown) {
  const v = apiWrite.safeParse(raw);
  if (!v.success) throw new AppError(400, "invalid", v.error.issues[0]?.message ?? "invalid body");
  let [conn] = await db.select().from(brainConnections).where(and(eq(brainConnections.orgId, orgId), eq(brainConnections.connector, "api"), eq(brainConnections.status, "connected")));
  if (!conn) [conn] = await db.insert(brainConnections).values({ orgId, connector: "api", provider: "ours", direction: "both", status: "connected", label: "Persona API", createdBy: actorRef(actor) }).returning();
  const items = await saveItems(db, orgId, conn.id, v.data.items);
  const r = await learn(db, actor, orgId, v.data.facts, `api:${actor.id}`, "suggest");
  await db.update(brainConnections).set({ lastSyncAt: new Date(), updatedAt: new Date() }).where(eq(brainConnections.id, conn.id));
  return { items, suggested: r.suggested.length };
}

/** The partner's own company (its Persona lives on the partner's organization). */
export async function partnerOrg(db: DbOrTx, partnerId: string) {
  const [p] = await db.select({ orgId: partners.orgId }).from(partners).where(eq(partners.id, partnerId));
  if (!p?.orgId) throw notFound("partner company");
  return p.orgId;
}

/** What a connect / key action shows once (a key or signing secret) or why it failed. */
export type BrainResult = { ok: boolean; secret?: string; message?: string } | null;
