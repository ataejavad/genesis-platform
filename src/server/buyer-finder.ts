import { and, count, desc, eq, gte, inArray, lt, sql } from "drizzle-orm";
import { z } from "zod";
import { readSite } from "@/agents/company-research";
import { cleanName } from "@/agents/company-finder";
import { pool } from "@/agents/outbound";
import { BUYER, DROP_REASONS, OUTCOMES } from "@/config/buyer-finder";
import type { Db, DbOrTx } from "@/db";
import { agentRuns, buyerLeads, buyerProfiles, offerings, organizations, personaFacts } from "@/db/schema";
import { type CompanySearch, companySearchesFromEnv, type Place } from "@/providers/company-search";
import { extractJson, llm } from "@/providers/llm";
import type { Actor } from "./actor";
import { agentStatus, runAgent } from "./agents";
import { prospectKey } from "./crm";
import { AppError, notFound } from "./errors";
import { audit, emit } from "./events";
import { firstContactRules } from "./outreach-rules";
import { ensurePersona } from "./persona";
import { autoSendOn } from "./buyer-send";
import { isStopped } from "./switches";

/*
 * Buyer finder (Javad 2026-12-25): for a company on our platform, find likely buyers OUTSIDE it, say why each one may
 * buy, and prepare the first contact. Same engine as our own outbound machine (company search behind its adapter,
 * the same scoring idea, website reading, country channel rules), but per company: our own company (kind internal)
 * uses it for our own sales, and every client gets the same thing, completed by its own package cards and Persona.
 *
 *   profile (who buys from them; built from cards + Persona, the company confirms) ─► our team switches it on (pilot)
 *   ─► run: several sources at once (map, web results, EU public tenders, AI web search; each behind the company-search
 *      adapter) per buyer type × words × region → filter (closed, already seen, "not a fit" categories, itself)
 *      → score + reasons with sources → first message in the buyer's language (template, or the AI model reads the
 *      buyer's website when the agent is on) → saved as suggestions
 *   ─► the company keeps or drops each one ("wrong type" teaches the next run) ─► our team approves the first contact
 *   ─► the company sends it from its own LinkedIn / phone / mailbox and records replied / meeting / won, or, when the
 *      company and Javad both switched it on, the system sends it by email or AI call (buyer-send.ts).
 *
 * Cold email and calls always follow the country rules (outreach-rules.ts).
 */

type Profile = typeof buyerProfiles.$inferSelect;
type Lead = typeof buyerLeads.$inferSelect;
type Reason = Lead["reasons"][number];

const LANG_OF: Record<string, string> = { IT: "it", DE: "de", AT: "de", CH: "de" };
export const langOf = (country: string | null | undefined) => LANG_OF[(country ?? "").toUpperCase()] ?? "en";
const TITLES: Record<string, string[]> = {
  it: ["Titolare", "Amministratore", "Responsabile acquisti"],
  de: ["Geschäftsführer", "Inhaber", "Einkaufsleiter"],
  en: ["Owner", "Managing Director", "Purchasing Manager"],
};

const uniq = (xs: string[]) => [...new Map(xs.map((x) => x.trim()).filter(Boolean).map((x) => [x.toLowerCase(), x])).values()];
const norm = (s: string) => s.toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "");

/** "small metal workshops, machine builders and installers" → three buyer kinds */
export function splitWhom(text: string): string[] {
  return uniq(text.split(/[,;/\n•]+|\s+(?:and|e|und|et|y|و)\s+/i).map((x) => x.replace(/^[-–\s]+|[.\s]+$/g, "")).filter((x) => x.length >= 3 && x.length <= 60 && x !== "–"));
}

/* ───────────── Profile: who buys from this company ───────────── */

/** The first profile, from what the company already told us: confirmed package cards and Persona facts. No AI. */
export async function draftProfile(db: DbOrTx, orgId: string) {
  const [org] = await db.select().from(organizations).where(eq(organizations.id, orgId));
  if (!org) throw notFound("organization");
  const cards = await db.select().from(offerings).where(and(eq(offerings.orgId, orgId), inArray(offerings.status, ["confirmed", "draft"]))).orderBy(desc(offerings.confirmedAt));
  const facts = await db.select().from(personaFacts).where(and(eq(personaFacts.orgId, orgId), eq(personaFacts.status, "active"), inArray(personaFacts.kind, ["offer", "customer_type"])));
  const confirmed = cards.filter((c) => c.status === "confirmed");
  const use = confirmed.length ? confirmed : cards;
  const sells = uniq([...use.map((c) => c.title), ...facts.filter((f) => f.kind === "offer").map((f) => f.title)]).slice(0, 5);
  const whom = uniq([...use.flatMap((c) => splitWhom(c.forWhom ?? "")), ...facts.filter((f) => f.kind === "customer_type").flatMap((f) => splitWhom(f.title))]).slice(0, 5);
  const country = (org.country ?? "IT").toUpperCase();
  const lang = langOf(country);
  return {
    sells,
    buyerTypes: whom.map((w) => ({ label: w, terms: [w], why: "from your package cards and Persona" })),
    countries: [country],
    regions: [] as string[],
    titles: TITLES[lang] ?? TITLES.en,
    lang,
  };
}

/** The company's profile; made from its cards and Persona the first time. */
export async function ensureProfile(db: Db, actor: Actor, orgId: string): Promise<Profile> {
  const [have] = await db.select().from(buyerProfiles).where(eq(buyerProfiles.orgId, orgId));
  if (have) return have;
  const d = await draftProfile(db, orgId);
  return db.transaction(async (tx) => {
    const [row] = await tx.insert(buyerProfiles).values({ orgId, ...d, builtBy: "rules" }).onConflictDoNothing().returning();
    if (!row) return (await tx.select().from(buyerProfiles).where(eq(buyerProfiles.orgId, orgId)))[0];
    await audit(tx, actor, "buyer_profile.drafted", { type: "organization", id: orgId }, null, { sells: d.sells.length, buyerTypes: d.buyerTypes.length });
    return row;
  });
}

const line = z.string().trim().min(2).max(120);
export const profileInput = z.object({
  sells: z.array(line).max(8),
  buyerTypes: z.array(z.object({ label: line, terms: z.array(line).min(1).max(4), why: z.string().max(200).optional() })).max(8),
  countries: z.array(z.string().trim().length(2).transform((c) => c.toUpperCase())).min(1).max(5),
  regions: z.array(line).max(10).default([]),
  titles: z.array(line).max(6).default([]),
  lang: z.string().regex(/^[a-z]{2}$/).optional(),
  confirm: z.boolean().default(false),
});

/** "Buyer kind: word one, word two" per line ↔ buyer types (the form in the portals and the cockpit). */
export function parseBuyerTypes(text: string) {
  return text.split("\n").map((l) => l.trim()).filter(Boolean).map((l) => {
    const [label, rest] = l.includes(":") ? [l.slice(0, l.indexOf(":")), l.slice(l.indexOf(":") + 1)] : [l, l];
    return { label: label.trim(), terms: uniq(rest.split(",")).slice(0, 4) };
  }).filter((b) => b.label.length >= 2 && b.terms.length);
}
export const formatBuyerTypes = (types: Profile["buyerTypes"]) => types.map((b) => (b.terms.length === 1 && b.terms[0] === b.label ? b.label : `${b.label}: ${b.terms.join(", ")}`)).join("\n");

/** The company (or our team) corrects the profile; Confirm makes it the one runs use. */
export async function saveProfile(db: Db, actor: Actor, orgId: string, raw: unknown, by: "company" | "team") {
  const v = profileInput.parse(raw);
  if (v.confirm && (!v.sells.length || !v.buyerTypes.length)) throw new AppError(400, "incomplete", "say what you sell and at least one kind of buyer");
  const p = await ensureProfile(db, actor, orgId);
  return db.transaction(async (tx) => {
    const [row] = await tx.update(buyerProfiles).set({
      sells: v.sells, buyerTypes: v.buyerTypes, countries: v.countries, regions: v.regions, titles: v.titles.length ? v.titles : p.titles,
      lang: v.lang ?? langOf(v.countries[0]), builtBy: by,
      ...(v.confirm ? { status: "confirmed", confirmedAt: new Date() } : {}),
    }).where(eq(buyerProfiles.id, p.id)).returning();
    if (v.confirm) {
      const facts = { buyerTypes: v.buyerTypes.length, countries: v.countries, by, enabled: row.enabled };
      await emit(tx, actor, "buyer_profile.confirmed", { type: "organization", id: orgId }, facts);
      await audit(tx, actor, "buyer_profile.confirmed", { type: "organization", id: orgId }, { status: p.status }, facts);
    } else {
      await audit(tx, actor, "buyer_profile.saved", { type: "organization", id: orgId }, null, { by });
    }
    return row;
  });
}

/** Our team switches the finder on or off for one company (pilot gate while the price is not set). */
export async function setBuyerFinder(db: Db, actor: Actor, orgId: string, on: boolean) {
  const p = await ensureProfile(db, actor, orgId);
  await db.transaction(async (tx) => {
    await tx.update(buyerProfiles).set({ enabled: on, enabledBy: on ? actor.id : null }).where(eq(buyerProfiles.id, p.id));
    await audit(tx, actor, "buyer_profile.enabled", { type: "organization", id: orgId }, { enabled: p.enabled }, { enabled: on });
  });
}

const aiProfileSchema = z.object({
  sells: z.array(z.string().max(120)).max(6),
  buyerTypes: z.array(z.object({ label: z.string().max(80), terms: z.array(z.string().max(60)).min(1).max(3), why: z.string().max(200).optional() })).min(1).max(6),
  titles: z.array(z.string().max(60)).max(5).optional(),
});

/**
 * The AI model proposes buyer kinds and the words a map search would use, from the cards and the Persona. Only while
 * the buyer-finder agent is on and under budget; the profile stays a draft until the company confirms it.
 */
export async function suggestProfile(db: Db, actor: Actor, orgId: string) {
  const p = await ensureProfile(db, actor, orgId);
  const [org] = await db.select().from(organizations).where(eq(organizations.id, orgId));
  const cards = await db.select().from(offerings).where(and(eq(offerings.orgId, orgId), inArray(offerings.status, ["confirmed", "draft"])));
  const facts = await db.select({ kind: personaFacts.kind, title: personaFacts.title, detail: personaFacts.detail }).from(personaFacts).where(and(eq(personaFacts.orgId, orgId), eq(personaFacts.status, "active"), inArray(personaFacts.area, ["profile", "goals"]))).limit(30);
  const lang = p.lang;
  const prompt = `A company wants new business customers. From what it told us, list who buys what it sells.
Company: ${JSON.stringify({ name: org?.name, country: org?.country, trade: org?.industry })}
Its package cards: ${JSON.stringify(cards.map((c) => ({ title: c.title, outcome: c.outcome, forWhom: c.forWhom, includes: c.includes.slice(0, 5) })))}
Its company facts: ${JSON.stringify(facts)}
Already in its profile: ${JSON.stringify({ sells: p.sells, buyerTypes: p.buyerTypes })}
Write in ${lang === "it" ? "Italian" : lang === "de" ? "German" : "English"}:
- sells: up to 5 short lines, what it sells (first = the main offer)
- buyerTypes: up to 5 kinds of COMPANY that buy it; for each 1-3 search words a person would type into Google Maps to find such companies (business category words, no city), and why they buy (one line)
- titles: up to 4 job titles of who decides the purchase at the buyer
Only what follows from the data; no invented facts. Reply with one JSON object only: {"sells":[string],"buyerTypes":[{"label":string,"terms":[string],"why":string}],"titles":[string]}`;
  const out = await runAgent(db, "buyer-finder", "buyer.profile", async () => {
    const r = await llm().complete({ maxTokens: 1500, tier: "light", timeoutMs: 45_000, messages: [{ role: "user", content: prompt }] });
    return aiProfileSchema.parse(extractJson(r.text));
  }, { org: orgId });
  const [row] = await db.update(buyerProfiles).set({
    sells: uniq(out.sells).slice(0, 5).length ? uniq(out.sells).slice(0, 5) : p.sells,
    buyerTypes: out.buyerTypes.map((b) => ({ label: b.label, terms: uniq(b.terms).slice(0, 3), why: b.why })),
    titles: out.titles?.length ? uniq(out.titles) : p.titles,
    builtBy: "ai", status: p.status === "paused" ? "paused" : "draft",
  }).where(eq(buyerProfiles.id, p.id)).returning();
  return row;
}

/* ───────────── Run: find likely buyers outside the platform ───────────── */

export type FindDeps = {
  /** one source (tests); `finders` = several. Default: every source that can run (companySearchesFromEnv) */
  finder?: CompanySearch | null;
  finders?: CompanySearch[];
  /** read top websites with the AI model (default: when the buyer-finder agent is on and under budget) */
  ai?: boolean;
  read?: typeof readSite;
  budgetMs?: number;
};
export type FindResult = { found: number; bySource: Record<string, number>; added: number; skipped: { seen: number; avoided: number; closed: number; self: number; weak: number }; aiRead: number; costEur: number; errors: string[]; leads: string[] };

/** Runs a company used this calendar month (cap BUYER.runsPerMonth). */
export async function runsThisMonth(db: DbOrTx, orgId: string, now = new Date()) {
  const from = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
  const [r] = await db.select({ n: count() }).from(agentRuns).where(and(eq(agentRuns.agent, "buyer-finder"), eq(agentRuns.action, "buyer.run"), gte(agentRuns.createdAt, from), sql`${agentRuns.meta}->>'org' = ${orgId}`));
  return Number(r?.n ?? 0);
}

/** The searches of one run: every buyer type gets a turn before any gets a second word or region. */
export function planQueries(p: Pick<Profile, "buyerTypes" | "countries" | "regions">, max: number = BUYER.maxQueries) {
  const places = p.countries.flatMap((c) => (p.regions.length ? p.regions.map((r) => ({ country: c, region: r })) : [{ country: c, region: "" }]));
  const all: { type: string; term: string; country: string; region: string; round: number }[] = [];
  p.buyerTypes.forEach((b) => b.terms.forEach((term, ti) => places.forEach((pl, pi) => all.push({ type: b.label, term, ...pl, round: ti * places.length + pi }))));
  return all.sort((a, b) => a.round - b.round).slice(0, max).map(({ round: _r, ...q }) => q);
}

/** Score 0–100 and the reasons a person can check (each with where we saw it). */
export function scoreBuyer(place: Place, q: { type: string; term: string; region: string }, p: Pick<Profile, "regions">): { score: number; reasons: Reason[] } {
  const reasons: Reason[] = [];
  let score = 0;
  const cat = norm(place.category ?? "");
  const name = norm(place.name);
  const words = norm(`${q.term} ${q.type}`).split(/\W+/).filter((w) => w.length >= 4);
  const listing = place.mapsUrl ?? place.sourceUrl;
  if (place.signal?.kind === "tender") {
    // it already spent public money on something close to what the company sells
    score += 45;
    reasons.push({ code: "tender", text: `Bought through a public tender: "${place.signal.title}"${place.signal.date ? ` (${place.signal.date})` : ""}`, source: place.signal.url, v: { title: place.signal.title, date: place.signal.date ?? "" } });
  } else if (cat && words.some((w) => cat.includes(w.slice(0, Math.max(4, w.length - 2))))) {
    score += 40;
    reasons.push({ code: "category", text: `Listed on the map as "${place.category}" (you look for: ${q.type})`, source: listing, v: { category: place.category ?? "", type: q.type } });
  } else if (words.some((w) => name.includes(w.slice(0, Math.max(4, w.length - 2))))) {
    score += 25;
    reasons.push({ code: "name", text: `Its name says it works as a ${q.type}`, source: listing, v: { type: q.type } });
  } else if (place.source === "web") {
    score += 20;
    reasons.push({ code: "web", text: `Found on the web for "${q.term}"${place.note ? `: ${place.note}` : ""}`, source: listing, v: { term: q.term, snippet: place.note ?? "" } });
  } else if (place.source === "ai") {
    score += 15;
    reasons.push({ code: "ai", text: `Named by an AI web search${place.note ? `: ${place.note}` : ""} (check the website)`, source: place.website, v: { why: place.note ?? "" } });
  } else {
    score += 10;
    reasons.push({ code: "search", text: `Found when searching "${q.term}"${place.category ? ` (listed as "${place.category}")` : ""}`, source: listing, v: { term: q.term, category: place.category ?? "" } });
  }
  const n = place.reviews ?? 0;
  if (n >= 20) score += 20;
  else if (n >= 5) score += 12;
  else score += 4;
  if (n >= 5) reasons.push({ code: "active", text: `Active business: ${n} reviews${place.rating ? `, rating ${place.rating}` : ""}`, source: listing, v: { n, rating: place.rating ?? "" } });
  if ((place.rating ?? 0) >= 4) score += 5;
  if (place.website) {
    score += 15;
    reasons.push({ code: "website", text: "Has a website to look at before the first contact", source: place.website });
  }
  if (place.phone) score += 10;
  const where = place.city ?? place.region ?? q.region;
  if (q.region && p.regions.length) {
    score += 10;
    reasons.push({ code: "region", text: `In ${where}, where you sell`, v: { where: where ?? "" } });
  }
  return { score: Math.min(100, score), reasons };
}

const MSG: Record<string, { hello: (company: string) => string; seen: (name: string, cat: string, where: string) => string; offer: (o: string) => string; ask: string; subject: (o: string) => string }> = {
  it: { hello: (c) => `Buongiorno, le scrivo da ${c}.`, seen: (n, cat, w) => `Ho visto che ${n} lavora${cat ? ` come ${cat}` : ""}${w ? ` a ${w}` : ""}.`, offer: (o) => `Offriamo ${o} ad aziende come la vostra.`, ask: "Avrebbe senso sentirci 15 minuti per capire se può esservi utile?", subject: (o) => `${o}: una domanda` },
  de: { hello: (c) => `Guten Tag, ich schreibe Ihnen von ${c}.`, seen: (n, cat, w) => `Ich habe gesehen, dass ${n}${cat ? ` als ${cat}` : ""}${w ? ` in ${w}` : ""} tätig ist.`, offer: (o) => `Wir bieten ${o} für Unternehmen wie Ihres.`, ask: "Hätten Sie 15 Minuten für ein kurzes Gespräch, ob das für Sie passt?", subject: (o) => `${o}: eine kurze Frage` },
  en: { hello: (c) => `Hello, I am writing from ${c}.`, seen: (n, cat, w) => `I saw that ${n} works${cat ? ` as ${cat}` : ""}${w ? ` in ${w}` : ""}.`, offer: (o) => `We offer ${o} to companies like yours.`, ask: "Would a 15-minute call make sense to see if it is useful for you?", subject: (o) => `${o}: a quick question` },
};
const FA = { hello: (c: string) => `سلام، از طرف ${c} می‌نویسم.`, seen: (n: string, cat: string, w: string) => `دیدم ${n}${cat ? ` به‌عنوان «${cat}»` : ""}${w ? ` در ${w}` : ""} کار می‌کند.`, offer: (o: string) => `ما «${o}» را به شرکت‌هایی مثل شما ارائه می‌دهیم.`, ask: "یک تماس ۱۵ دقیقه‌ای منطقی است که ببینیم به کارتان می‌آید؟" };

/** The template first message: who we are, the real fact we saw, the offer, one small ask. */
export function templateMessage(lang: string, company: string, offer: string, b: { name: string; category?: string | null; city?: string | null }) {
  const t = MSG[lang] ?? MSG.en;
  const cat = b.category ?? "";
  const where = b.city ?? "";
  return {
    lang: MSG[lang] ? lang : "en",
    subject: t.subject(offer),
    local: [t.hello(company), t.seen(b.name, cat, where), t.offer(offer), t.ask].join(" "),
    fa: [FA.hello(company), FA.seen(b.name, cat, where), FA.offer(offer), FA.ask].join(" "),
    by: "template" as const,
  };
}

const RULE_TEXT: Record<string, string> = {
  linkedin_self: "Send it yourself from your own LinkedIn (no automation).",
  no_phone: "No listed phone.",
  no_cold_calls: "No cold calls here: call only after they show interest.",
  rpo: "Phone: check the do-not-call register (Registro delle Opposizioni) first.",
  phone_ok: "Phone: a person may call.",
  email_consent: "Cold email: only with the buyer's consent here.",
  email_optout: "Cold email allowed with an opt-out.",
};

/** Which channel suits the first contact in the buyer's country, and the rule to show next to it (cockpit text). */
export function channelFor(country: string, phone?: string | null): { channel: "linkedin" | "phone"; note: string } {
  return { channel: "linkedin", note: firstContactRules(country, phone).map((c) => RULE_TEXT[c]).join(" ") };
}

/** A public business email on the buyer's own site (same domain first; info@ and the like are fine for a first contact). */
export function siteEmail(text: string, website: string): string | undefined {
  let host = "";
  try {
    host = new URL(website).hostname.replace(/^www\./, "");
  } catch {
    /* no host */
  }
  const all = [...new Set((text.match(/[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g) ?? []).map((e) => e.toLowerCase().replace(/\.$/, "")))].filter((e) => !/\.(png|jpe?g|gif|webp|svg)$/.test(e) && !/(example|sentry|wixpress|domain)\./.test(e) && !e.startsWith("pec") && !e.includes("@pec."));
  return all.find((e) => host && e.endsWith(`@${host}`)) ?? all[0];
}

const readSchema = z.object({ fit: z.number().min(0).max(10), reason: z.string().max(300), message: z.string().max(900), messageFa: z.string().max(900).optional() });

export async function findBuyers(db: Db, actor: Actor, orgId: string, o: { limit?: number } = {}, deps: FindDeps = {}, now = new Date()): Promise<FindResult> {
  const [p] = await db.select().from(buyerProfiles).where(eq(buyerProfiles.orgId, orgId));
  if (!p || p.status !== "confirmed") throw new AppError(409, "not_confirmed", "confirm who your buyers are first");
  if (!p.enabled) throw new AppError(423, "not_enabled", "the buyer finder is not switched on for this company yet");
  if (await isStopped(db)) throw new AppError(423, "stopped", "the emergency stop holds every agent");
  if ((await runsThisMonth(db, orgId, now)) >= BUYER.runsPerMonth) throw new AppError(429, "monthly_cap", `${BUYER.runsPerMonth} searches a month are used`);
  const finders = (deps.finders ?? (deps.finder === undefined ? companySearchesFromEnv() : deps.finder ? [deps.finder] : [])).map((f) => ({ ...f, source: f.source ?? "maps" }));
  if (!finders.length) throw new AppError(400, "no_search", "No company search set: add APIFY_TOKEN (or allow the free tender source), then redeploy");
  const [org] = await db.select().from(organizations).where(eq(organizations.id, orgId));
  const limit = Math.max(1, Math.min(o.limit ?? BUYER.maxPerRun, BUYER.maxPerRun));
  const started = Date.now();
  const late = () => Date.now() - started > (deps.budgetMs ?? 200_000);
  const queries = planQueries(p);
  if (!queries.length) throw new AppError(400, "incomplete", "add at least one kind of buyer with search words");
  const per = Math.max(5, Math.ceil((limit * 2) / queries.length));
  const res: FindResult = { found: 0, bySource: {}, added: 0, skipped: { seen: 0, avoided: 0, closed: 0, self: 0, weak: 0 }, aiRead: 0, costEur: 0, errors: [], leads: [] };
  let spent = 0;
  // every source gets its share of the searches; tenders are searched per country (buyer addresses are not filtered)
  const jobs = finders.flatMap((f) => {
    const qs = queries.slice(0, f.queries ?? queries.length).map((q) => (f.source === "tender" ? { ...q, region: "" } : q));
    const uniqueQs = [...new Map(qs.map((q) => [`${q.term}|${q.country}|${q.region}`, q])).values()];
    return uniqueQs.map((q) => ({ f, q }));
  });
  const lists = await pool(jobs, 3, async ({ f, q }) => {
    try {
      const places = await f.search({ term: q.term, region: q.region, country: q.country, max: per });
      spent += places.length * f.eurPerResult;
      res.bySource[f.source] = (res.bySource[f.source] ?? 0) + places.length;
      return places.map((pl) => ({ pl: { ...pl, source: pl.source ?? f.source }, q }));
    } catch (err) {
      if (res.errors.length < 4) res.errors.push(`${f.source} ${q.term}${q.region ? ` / ${q.region}` : ""}: ${(err instanceof Error ? err.message : String(err)).slice(0, 200)}`);
      return [];
    }
  });
  const found = lists.flat();
  res.found = found.length;
  const known = new Set((await db.select({ key: buyerLeads.key }).from(buyerLeads).where(eq(buyerLeads.orgId, orgId))).map((r) => r.key));
  const avoid = p.avoid.map(norm);
  const self = norm(cleanName(org?.name ?? ""));
  const seen = new Set<string>();
  const kept: { pl: Place; q: (typeof queries)[number]; key: string; score: number; reasons: Reason[] }[] = [];
  for (const { pl, q } of found) {
    const name = cleanName(pl.name);
    const key = prospectKey({ website: pl.website, name, city: pl.city });
    if (seen.has(key)) {
      const first = kept.find((k) => k.key === key);
      if (first && pl.signal && !first.pl.signal) Object.assign(first, { pl: { ...first.pl, signal: pl.signal } }, scoreBuyer({ ...first.pl, signal: pl.signal }, first.q, p));
      continue;
    }
    seen.add(key);
    if (pl.closed) { res.skipped.closed++; continue; }
    if (known.has(key)) { res.skipped.seen++; continue; }
    if (self && norm(name) === self) { res.skipped.self++; continue; }
    if (avoid.some((a) => a && norm(pl.category ?? "").includes(a))) { res.skipped.avoided++; continue; }
    const s = scoreBuyer({ ...pl, name }, q, p);
    if (s.score < 35) { res.skipped.weak++; continue; }
    kept.push({ pl: { ...pl, name }, q, key, ...s });
  }
  kept.sort((a, b) => b.score - a.score);
  const best = kept.slice(0, limit);
  const company = org?.name ?? "";
  const offer = p.sells[0] ?? "";
  const drafts = best.map((b) => ({ ...b, message: templateMessage(p.lang, company, offer, { name: b.pl.name, category: b.pl.category, city: b.pl.city }) as Lead["message"], aiCost: 0 }));

  // The AI model reads the best buyers' own websites: a sharper reason and a first line on a real fact. Only while the
  // agent is on and under budget (free tier first); a failure keeps the template.
  const gate = await agentStatus(db, "buyer-finder");
  const useAi = (deps.ai ?? true) && gate.allowed;
  if (useAi) {
    const read = deps.read ?? readSite;
    const top = drafts.filter((d) => d.pl.website).slice(0, BUYER.aiReadTop);
    const langName = p.lang === "it" ? "Italian" : p.lang === "de" ? "German" : "English";
    await pool(top, 2, async (d) => {
      if (late()) return;
      try {
        const site = await read(d.pl.website!);
        if (!site.text) return;
        d.pl.email ??= siteEmail(site.text, d.pl.website!);
        const r = await runAgent(db, "buyer-finder", "buyer.read", async () => {
          const out = await llm().complete({ maxTokens: 1200, tier: "light", timeoutMs: 45_000, messages: [{ role: "user", content: `Company A (${company}) sells: ${p.sells.join("; ")}. It looks for buyers of this kind: ${d.q.type}.
Below is the website of company B (${d.pl.name}, ${d.pl.city ?? ""}), pages ${site.urls.join(", ")}:
${site.text.slice(0, 6000)}
1. fit 0-10: how likely B buys what A sells, judged only from B's site.
2. reason: one sentence in ${langName}, a real fact from B's site that shows the need (no invented numbers).
3. message: a first message from A to B in ${langName}, max 4 sentences: who writes, the fact you saw, the offer, one small ask (15-minute call). Plain, no flattery.
4. messageFa: the same message in Persian.
Reply with one JSON object only: {"fit":number,"reason":string,"message":string,"messageFa":string}` }] });
          return readSchema.parse(extractJson(out.text));
        }, { org: orgId, buyer: d.key });
        res.aiRead++;
        d.score = Math.round(d.score * 0.6 + r.fit * 4);
        d.reasons = [{ code: "site", text: r.reason, source: site.urls[0] }, ...d.reasons];
        d.message = { lang: p.lang, subject: d.message.subject, local: r.message, fa: r.messageFa, by: "ai" };
      } catch (err) {
        if (res.errors.length < 3) res.errors.push(`read ${d.pl.name}: ${(err instanceof Error ? err.message : String(err)).slice(0, 160)}`);
      }
    });
  }

  const each = best.length ? spent / best.length : 0;
  await db.transaction(async (tx) => {
    for (const d of drafts) {
      const ch = channelFor(d.q.country, d.pl.phone);
      const title = p.titles[0] ?? "";
      const [row] = await tx.insert(buyerLeads).values({
        orgId, profileId: p.id, key: d.key, name: d.pl.name, website: d.pl.website, phone: d.pl.phone, country: d.q.country, region: d.pl.region ?? (d.q.region || null),
        city: d.pl.city, category: d.pl.category, rating: d.pl.rating, reviews: d.pl.reviews, mapsUrl: d.pl.mapsUrl, buyerType: d.q.type, query: d.q.term,
        score: Math.max(0, Math.min(100, d.score)), reasons: d.reasons,
        contact: { role: title || undefined, phone: d.pl.phone, linkedinSearch: `https://www.linkedin.com/search/results/people/?keywords=${encodeURIComponent(`${d.pl.name} ${title}`.trim())}` },
        message: d.message, channel: ch.channel, channelNote: ch.note, costEur: each.toFixed(4), source: d.pl.source ?? "maps", email: d.pl.email ?? null,
      }).onConflictDoNothing().returning({ id: buyerLeads.id });
      if (row) res.leads.push(row.id);
    }
    res.added = res.leads.length;
    res.costEur = Math.round(spent * 100) / 100;
    // one row per run: the monthly cap counts these, the cockpit shows cost per company
    await tx.insert(agentRuns).values({ agent: "buyer-finder", action: "buyer.run", costEur: spent.toFixed(4), meta: { org: orgId, found: res.found, added: res.added, aiRead: res.aiRead, finder: finders.map((f) => f.provider).join(","), bySource: res.bySource } });
    const facts = { found: res.found, bySource: res.bySource, added: res.added, aiRead: res.aiRead, costEur: res.costEur, skipped: res.skipped, demo: org?.demo ?? false };
    await emit(tx, actor, "buyers.found", { type: "organization", id: orgId }, facts);
    await audit(tx, actor, "buyers.found", { type: "organization", id: orgId }, null, facts);
  });
  return res;
}

/* ───────────── The company decides, our team approves, the company sends ───────────── */

async function leadOf(db: DbOrTx, orgId: string | null, id: string) {
  const [l] = await db.select().from(buyerLeads).where(orgId ? and(eq(buyerLeads.id, id), eq(buyerLeads.orgId, orgId)) : eq(buyerLeads.id, id));
  if (!l) throw notFound("buyer");
  return l;
}

export const reviewInput = z.discriminatedUnion("decision", [
  z.object({ decision: z.literal("keep"), note: z.string().max(300).optional() }),
  z.object({ decision: z.literal("drop"), reason: z.enum(DROP_REASONS), note: z.string().max(300).optional() }),
]);

/** Keep → waits for our approval of the first contact. Drop "wrong type" → that category is never suggested again. */
export async function reviewBuyer(db: Db, actor: Actor, orgId: string, id: string, raw: unknown, now = new Date()) {
  const v = reviewInput.parse(raw);
  const l = await leadOf(db, orgId, id);
  if (!["suggested", "kept", "dropped"].includes(l.status)) throw new AppError(409, "decided", "already approved");
  return db.transaction(async (tx) => {
    if (v.decision === "keep") {
      await tx.update(buyerLeads).set({ status: "kept", keptAt: now, dropReason: null, note: v.note ?? l.note }).where(eq(buyerLeads.id, id));
      const [org] = await tx.select({ name: organizations.name, demo: organizations.demo }).from(organizations).where(eq(organizations.id, orgId));
      const facts = { company: org?.name, buyer: l.name, country: l.country, score: l.score, demo: org?.demo ?? false };
      await emit(tx, actor, "buyer.kept", { type: "buyer_lead", id }, facts);
      await audit(tx, actor, "buyer.kept", { type: "buyer_lead", id }, { status: l.status }, facts);
      return { status: "kept" };
    }
    await tx.update(buyerLeads).set({ status: "dropped", dropReason: v.reason, note: v.note ?? l.note, keptAt: null }).where(eq(buyerLeads.id, id));
    // the finder learns: a business category the company says is not a buyer is skipped from the next run on
    if (v.reason === "wrong_type" && l.category) {
      await tx.update(buyerProfiles).set({ avoid: sql`array(select distinct unnest(${buyerProfiles.avoid} || array[${l.category}]::text[]))` }).where(eq(buyerProfiles.id, l.profileId));
    }
    await audit(tx, actor, "buyer.dropped", { type: "buyer_lead", id }, { status: l.status }, { reason: v.reason, category: l.category });
    return { status: "dropped" };
  });
}

/** Our team's yes for the first contact (one decision per buyer): the message may be edited first. */
export async function approveBuyer(db: Db, actor: Actor, id: string, edit: { local?: string } = {}, now = new Date()) {
  const l = await leadOf(db, null, id);
  if (l.status !== "kept") throw new AppError(409, "not_kept", "only a buyer the company kept can be approved");
  const local = edit.local?.trim();
  return db.transaction(async (tx) => {
    await tx.update(buyerLeads).set({ status: "approved", approvedAt: now, approvedBy: actor.id, ...(local && local !== l.message.local ? { message: { ...l.message, local, fa: undefined } } : {}) }).where(eq(buyerLeads.id, id));
    const facts = { buyer: l.name, org: l.orgId, edited: Boolean(local && local !== l.message.local) };
    await emit(tx, actor, "buyer.approved", { type: "buyer_lead", id }, facts);
    await audit(tx, actor, "buyer.approved", { type: "buyer_lead", id }, { status: l.status }, facts);
  });
}

/** Our team sends a kept buyer back to the company with a note (wrong fit, message not fine). */
export async function returnBuyer(db: Db, actor: Actor, id: string, note: string) {
  const l = await leadOf(db, null, id);
  if (l.status !== "kept") throw new AppError(409, "not_kept", "only a kept buyer can be returned");
  await db.transaction(async (tx) => {
    await tx.update(buyerLeads).set({ status: "suggested", note: note.slice(0, 300), keptAt: null }).where(eq(buyerLeads.id, id));
    await audit(tx, actor, "buyer.returned", { type: "buyer_lead", id }, { status: l.status }, { note });
  });
}

const ORDER = ["approved", "contacted", "replied", "meeting", "won"];

/** The company records what happened after it sent the first contact; a won buyer becomes a Persona fact. */
export async function recordBuyerOutcome(db: Db, actor: Actor, orgId: string, id: string, outcome: (typeof OUTCOMES)[number], note?: string, now = new Date()) {
  if (!OUTCOMES.includes(outcome)) throw new AppError(400, "invalid", "unknown outcome");
  const l = await leadOf(db, orgId, id);
  if (!ORDER.includes(l.status) && !(l.status === "lost" && outcome !== "lost")) throw new AppError(409, "not_approved", "the first contact is not approved yet");
  const stamp = { contacted: "contactedAt", replied: "repliedAt", meeting: "meetingAt", won: "closedAt", lost: "closedAt" } as const;
  await db.transaction(async (tx) => {
    // stages only move forward, except lost; the earlier stamps stay so the funnel counts every step
    const set: Partial<Lead> = { status: outcome, note: note?.slice(0, 300) ?? l.note, [stamp[outcome]]: now };
    if (outcome !== "lost" && !l.contactedAt) set.contactedAt = now;
    await tx.update(buyerLeads).set(set).where(eq(buyerLeads.id, id));
    if (outcome === "won") {
      const persona = await ensurePersona(tx, actor, orgId);
      await tx.insert(personaFacts).values({ orgId, personaId: persona.id, area: "deals", kind: "deal", title: l.name, detail: `New customer found by the buyer finder (${l.buyerType ?? "buyer"}, ${[l.city, l.country].filter(Boolean).join(", ")})`, data: { buyerLead: id, website: l.website }, source: "module:buyer-finder", basis: "contract", createdBy: actor.id });
    }
    const facts = { outcome, buyer: l.name, org: orgId };
    await emit(tx, actor, "buyer.outcome", { type: "buyer_lead", id }, facts);
    await audit(tx, actor, "buyer.outcome", { type: "buyer_lead", id }, { status: l.status }, facts);
  });
}

/* ───────────── Views and watchers ───────────── */

/** The company's own page: profile + buyers grouped by what needs doing. */
export async function buyersPage(db: Db, actor: Actor, orgId: string, now = new Date()) {
  const profile = await ensureProfile(db, actor, orgId);
  const leads = await db.select().from(buyerLeads).where(eq(buyerLeads.orgId, orgId)).orderBy(desc(buyerLeads.score), desc(buyerLeads.createdAt));
  const by = (s: string[]) => leads.filter((l) => s.includes(l.status));
  return {
    profile,
    runsLeft: Math.max(0, BUYER.runsPerMonth - (await runsThisMonth(db, orgId, now))),
    // Javad's overall switch for sending by the system (the company's own choice is profile.autoSend)
    autoSendAll: await autoSendOn(db),
    toReview: by(["suggested"]),
    waiting: by(["kept"]),
    toSend: by(["approved"]),
    open: by(["contacted", "replied", "meeting"]),
    done: by(["won", "lost"]),
    dropped: by(["dropped"]).length,
    // private room links for approved buyers (guest entry, sale rooms); loaded late: guests → rooms → … is a cycle risk
    links: await (await import("./guests")).buyerLinks(db, orgId, now),
  };
}

/** Buyers waiting for the company's action badge in the portal menu. */
export async function buyersToAct(db: DbOrTx, orgId: string) {
  const [r] = await db.select({ n: count() }).from(buyerLeads).where(and(eq(buyerLeads.orgId, orgId), inArray(buyerLeads.status, ["suggested", "approved"])));
  return Number(r?.n ?? 0);
}

/** Cockpit › Buyer finder: every company with a profile, its funnel, and the buyers waiting for our approval. */
export async function buyerBoard(db: Db) {
  const profiles = await db.select({ p: buyerProfiles, org: organizations }).from(buyerProfiles).innerJoin(organizations, eq(organizations.id, buyerProfiles.orgId)).orderBy(desc(buyerProfiles.updatedAt));
  const funnel = await db.select({ orgId: buyerLeads.orgId, status: buyerLeads.status, n: count() }).from(buyerLeads).groupBy(buyerLeads.orgId, buyerLeads.status);
  const spend = await db.select({ org: sql<string>`${agentRuns.meta}->>'org'`, eur: sql<string>`sum(${agentRuns.costEur})` }).from(agentRuns).where(eq(agentRuns.agent, "buyer-finder")).groupBy(sql`${agentRuns.meta}->>'org'`);
  const waiting = await db.select({ l: buyerLeads, org: organizations.name }).from(buyerLeads).innerJoin(organizations, eq(organizations.id, buyerLeads.orgId)).where(eq(buyerLeads.status, "kept")).orderBy(buyerLeads.keptAt);
  // approved first contacts the system is to send (the company chose it): what each still needs
  const toSend = await db.select({ l: buyerLeads, org: organizations.name }).from(buyerLeads).innerJoin(organizations, eq(organizations.id, buyerLeads.orgId)).innerJoin(buyerProfiles, eq(buyerProfiles.id, buyerLeads.profileId))
    .where(and(eq(buyerLeads.status, "approved"), eq(buyerProfiles.autoSend, true))).orderBy(buyerLeads.approvedAt);
  return {
    companies: profiles.map(({ p, org }) => ({
      p, org,
      counts: Object.fromEntries(funnel.filter((f) => f.orgId === org.id).map((f) => [f.status, Number(f.n)])) as Record<string, number>,
      spentEur: Math.round(Number(spend.find((s) => s.org === org.id)?.eur ?? 0) * 100) / 100,
    })),
    waiting,
    toSend,
    autoSendAll: await autoSendOn(db),
  };
}

const HOUR = 36e5;

/** Watcher (ops-watch): a kept buyer waits for our approval longer than the promise. */
export async function buyersAwaitingApproval(db: DbOrTx, now = new Date()) {
  return db.select({ id: buyerLeads.id, name: buyerLeads.name, org: organizations.name, at: buyerLeads.keptAt }).from(buyerLeads).innerJoin(organizations, eq(organizations.id, buyerLeads.orgId))
    .where(and(eq(buyerLeads.status, "kept"), lt(buyerLeads.keptAt, new Date(now.getTime() - BUYER.approvalHours * HOUR)), eq(organizations.demo, false)));
}

/** Watcher: approved first contacts the company has not sent, and suggestions it never looked at. */
export async function buyersStalled(db: DbOrTx, now = new Date()) {
  const unsent = await db.select({ orgId: buyerLeads.orgId, org: organizations.name, n: count() }).from(buyerLeads).innerJoin(organizations, eq(organizations.id, buyerLeads.orgId))
    .where(and(eq(buyerLeads.status, "approved"), lt(buyerLeads.approvedAt, new Date(now.getTime() - BUYER.sendDays * 864e5)), eq(organizations.demo, false))).groupBy(buyerLeads.orgId, organizations.name);
  const unreviewed = await db.select({ orgId: buyerLeads.orgId, org: organizations.name, n: count() }).from(buyerLeads).innerJoin(organizations, eq(organizations.id, buyerLeads.orgId))
    .where(and(eq(buyerLeads.status, "suggested"), lt(buyerLeads.createdAt, new Date(now.getTime() - BUYER.reviewDays * 864e5)), eq(organizations.demo, false))).groupBy(buyerLeads.orgId, organizations.name);
  return { unsent: unsent.map((r) => ({ ...r, n: Number(r.n) })), unreviewed: unreviewed.map((r) => ({ ...r, n: Number(r.n) })) };
}
