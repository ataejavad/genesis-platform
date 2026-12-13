import { createHash, randomBytes } from "node:crypto";
import { and, count, eq, gte, sql } from "drizzle-orm";
import { z } from "zod";
import { repEnabled, repTurn } from "@/agents/persona-rep";
import { LOCALES } from "@/config/locales";
import { fill, personaPublicCopy } from "@/config/persona-public-copy";
import type { Db, DbOrTx } from "@/db";
import { agentRuns, customerRequests, marketplaceListings, marketplaceRequests, organizations, personaFacts, personas, subscriptions } from "@/db/schema";
import type { Actor } from "./actor";
import { agentStatus, runAgent } from "./agents";
import { getCatalog } from "./catalog";
import { AppError, notFound } from "./errors";
import { audit, emit } from "./events";
import { getListing, type PublicListing } from "./marketplace";
import { ensurePersona } from "./persona";
import { createRequest } from "./portal";
import { redact } from "./redact";

/*
 * A company's public Persona (2026-12-12): the outward side of the digital twin. The company decides fact by fact what
 * is public; publishing turns those facts into its Persona Marketplace listing (one source: the Persona), which people
 * and outside AI assistants (MCP list_personas / get_persona / ask_persona / request_offer) can read and ask.
 *  - A new listing waits for Javad's check (Cockpit › Persona Marketplace) before it is public; after that the
 *    company's own changes to its public facts update its listing directly (the company approved them itself).
 *  - The public Persona answers only from public material; prices, dates and commitments go to people (a request).
 *  - Persona is the PAID level 5 (Javad 2026-12-13: never free, never L1). A new public Persona needs an active "persona"
 *    subscription; the free account is the company file. Listings published before that rule stay (kept, not taken down);
 *    the company can still update or withdraw them. Asking for Persona = an upgrade request (1 working day, ops-watch).
 */

export const ASK_PER_HOUR = Number(process.env.PERSONA_ASK_PER_HOUR ?? 20);
export const ASK_PER_DAY = Number(process.env.PERSONA_ASK_PER_DAY ?? 300);
const LOCALE_KEYS = Object.keys(LOCALES) as [string, ...string[]];
const langOfLocale = (locale: string) => LOCALES[locale as keyof typeof LOCALES]?.lang ?? "en";
const localeOfLang = (lang: string) => (Object.keys(LOCALES) as (keyof typeof LOCALES)[]).find((k) => LOCALES[k].lang === lang) ?? "en-gb";
const slugify = (name: string) => `${name.toLowerCase().normalize("NFKD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40) || "company"}-${randomBytes(2).toString("hex")}`;

/* ───────────── What the company made public ───────────── */

async function publicFacts(db: DbOrTx, orgId: string) {
  return db
    .select({ id: personaFacts.id, area: personaFacts.area, kind: personaFacts.kind, title: personaFacts.title, detail: personaFacts.detail })
    .from(personaFacts)
    .where(and(eq(personaFacts.orgId, orgId), eq(personaFacts.status, "active"), eq(personaFacts.visibility, "public")))
    .orderBy(personaFacts.createdAt);
}

/** Listing texts from the Persona: public offers and needs, in the language they were written in. */
async function listingTexts(tx: DbOrTx, orgId: string, lang: string) {
  const facts = await publicFacts(tx, orgId);
  const line = (t: string) => ({ [lang]: t.slice(0, 140) });
  return { offers: facts.filter((f) => f.kind === "offer").slice(0, 8).map((f) => line(f.title)), needs: facts.filter((f) => f.kind === "need").slice(0, 5).map((f) => line(f.title)), facts };
}

/* ───────────── Persona = paid level 5 ───────────── */

/** subscriptions.product of the Persona plan (level 5). */
export const PERSONA_PRODUCT = "persona";
export const PERSONA_REQUEST_TEXT = "Persona (level 5): the company asks for its own Persona";

export async function hasPersonaPlan(db: DbOrTx, orgId: string) {
  const [s] = await db.select({ id: subscriptions.id }).from(subscriptions).where(and(eq(subscriptions.orgId, orgId), eq(subscriptions.product, PERSONA_PRODUCT), eq(subscriptions.status, "active"))).limit(1);
  return Boolean(s);
}

async function openPersonaAsk(db: DbOrTx, orgId: string) {
  const [r] = await db.select({ id: customerRequests.id }).from(customerRequests).where(and(eq(customerRequests.orgId, orgId), eq(customerRequests.kind, "upgrade"), eq(customerRequests.text, PERSONA_REQUEST_TEXT), sql`${customerRequests.status} <> 'done'`)).limit(1);
  return r?.id ?? null;
}

/** "Ask for my Persona" in the dashboard: one open upgrade request per company (answered within one working day). */
export async function askForPersona(db: Db, actor: Actor, orgId: string, userId: string | null) {
  const open = await openPersonaAsk(db, orgId);
  if (open) return { id: open, already: true };
  const row = await createRequest(db, actor, orgId, userId, "upgrade", PERSONA_REQUEST_TEXT);
  return { id: row.id, already: false };
}

export async function ownListing(db: DbOrTx, orgId: string) {
  return (await db.select().from(marketplaceListings).where(and(eq(marketplaceListings.orgId, orgId), eq(marketplaceListings.source, "persona"))).limit(1))[0];
}

/** The public side as the company sees it on its Persona page. */
export async function publicSide(db: Db, orgId: string) {
  const [listing, facts, [asks]] = await Promise.all([
    ownListing(db, orgId),
    publicFacts(db, orgId),
    db.select({ n: count() }).from(marketplaceRequests).innerJoin(marketplaceListings, eq(marketplaceListings.id, marketplaceRequests.listingId)).where(and(eq(marketplaceListings.orgId, orgId), eq(marketplaceListings.source, "persona"))),
  ]);
  const [plan, asked] = await Promise.all([hasPersonaPlan(db, orgId), openPersonaAsk(db, orgId)]);
  // the paid plan, or a listing from before the paid rule (kept)
  const canShow = plan || Boolean(listing);
  return { listing: listing ? { slug: listing.slug, status: listing.status } : null, publicFacts: facts.length, publicOffers: facts.filter((f) => f.kind === "offer").length, requests: asks.n, plan, canShow, asked: Boolean(asked) };
}

export const publishInput = z.object({ email: z.email().max(200), consent: z.literal(true), consentText: z.string().min(10).max(1000) });

/** "Show my Persona on the Persona Marketplace": first time = pending (Javad checks the company is real), later = sync. */
export async function publishPersona(db: Db, actor: Actor, orgId: string, raw: unknown) {
  const p = publishInput.safeParse(raw);
  if (!p.success) throw new AppError(400, "invalid", p.error.issues[0]?.message ?? "invalid input");
  const v = p.data;
  return db.transaction(async (tx) => {
    const [org] = await tx.select().from(organizations).where(eq(organizations.id, orgId));
    if (!org) throw notFound("organization");
    const persona = await ensurePersona(tx, actor, orgId);
    const lang = (org.locale ?? "en").slice(0, 2);
    const t = await listingTexts(tx, orgId, lang);
    if (!t.offers.length) throw new AppError(400, "no_public_offer", "mark at least one offer as public first");
    const cat = await getCatalog(tx as unknown as Db);
    const industry = org.industry && cat.industries.some((i) => i.slug === org.industry) ? org.industry : null;
    const had = await ownListing(tx, orgId);
    if (!had && !(await hasPersonaPlan(tx, orgId))) throw new AppError(403, "persona_plan_needed", "Persona is the paid level 5: ask for it first");
    let id: string;
    let status: string;
    if (had) {
      const back = had.status === "hidden" ? "pending" : had.status;
      await tx.update(marketplaceListings).set({ offers: t.offers, needs: t.needs, name: org.name, contactEmail: v.email.toLowerCase(), status: back, consentText: v.consentText, consentAt: new Date() }).where(eq(marketplaceListings.id, had.id));
      id = had.id;
      status = back;
    } else {
      const [row] = await tx
        .insert(marketplaceListings)
        .values({ slug: slugify(org.name), orgId, name: org.name, country: (org.country ?? "IT").toUpperCase(), industry, locale: localeOfLang(lang), offers: t.offers, needs: t.needs, contactEmail: v.email.toLowerCase(), status: "pending", source: "persona", consentText: v.consentText, consentAt: new Date() })
        .returning({ id: marketplaceListings.id });
      id = row.id;
      status = "pending";
    }
    const facts = { orgId, personaId: persona.id, op: had ? "republished" : "published", status, offers: t.offers.length, needs: t.needs.length, publicFacts: t.facts.length };
    await emit(tx, actor, "persona.published", { type: "marketplace_listing", id }, facts);
    // the listing waits for Javad like every new listing (same review list, same 48 h watcher)
    if (!had || had.status === "hidden") await emit(tx, actor, "marketplace.listing_submitted", { type: "marketplace_listing", id }, { company: org.name, country: org.country, industry, offers: t.offers.length, needs: t.needs.length, from: "persona" });
    await audit(tx, actor, "persona.published", { type: "marketplace_listing", id }, had ? { status: had.status } : null, facts);
    return { id, status };
  });
}

/** The company takes its Persona off the Marketplace (it can publish again any time). */
export async function withdrawPersona(db: Db, actor: Actor, orgId: string) {
  return db.transaction(async (tx) => {
    const had = await ownListing(tx, orgId);
    if (!had) throw notFound("listing");
    await tx.update(marketplaceListings).set({ status: "hidden" }).where(eq(marketplaceListings.id, had.id));
    const facts = { orgId, op: "withdrawn", status: "hidden" };
    await emit(tx, actor, "persona.published", { type: "marketplace_listing", id: had.id }, facts);
    await audit(tx, actor, "persona.withdrawn", { type: "marketplace_listing", id: had.id }, { status: had.status }, { status: "hidden" });
  });
}

/** After the company keeps a fact or changes what is public: its listing shows the same offers and needs. */
export async function syncPublicListing(db: Db, orgId: string) {
  const had = await ownListing(db, orgId);
  if (!had) return false;
  const [org] = await db.select({ locale: organizations.locale }).from(organizations).where(eq(organizations.id, orgId));
  const t = await listingTexts(db, orgId, (org?.locale ?? "en").slice(0, 2));
  // never empty a live card by accident: with no public offer left the card keeps its last offers until withdrawn
  await db.update(marketplaceListings).set({ ...(t.offers.length ? { offers: t.offers } : {}), needs: t.needs }).where(eq(marketplaceListings.id, had.id));
  return true;
}

/* ───────────── The public Persona (page, MCP) ───────────── */

export type PublicPersona = PublicListing & { summary: string | null; facts: { area: string; kind: string; title: string; detail: string | null }[] };

/** One live company Persona with everything it may say (never contact details or private facts). */
export async function publicPersona(db: Db, slug: string, locale?: string): Promise<PublicPersona> {
  const listing = await getListing(db, slug, locale);
  const [row] = await db.select({ orgId: marketplaceListings.orgId, source: marketplaceListings.source }).from(marketplaceListings).where(eq(marketplaceListings.slug, slug));
  if (!row?.orgId || row.source !== "persona") return { ...listing, summary: null, facts: [] };
  const lang = langOfLocale(locale ?? "en-gb");
  const [p] = await db.select({ summary: personas.summary }).from(personas).where(eq(personas.orgId, row.orgId));
  const facts = (await publicFacts(db, row.orgId)).filter((f) => f.kind !== "offer" && f.kind !== "need").map(({ area, kind, title, detail }) => ({ area, kind, title, detail }));
  const summary = p ? (p.summary[lang] ?? p.summary.en ?? Object.values(p.summary)[0] ?? null) : null;
  return { ...listing, summary, facts };
}

/* ───────────── Asking a company's Persona ───────────── */

export const askInput = z.object({
  persona: z.string().min(2).max(80),
  locale: z.enum(LOCALE_KEYS).default("en-gb"),
  transcript: z.array(z.object({ role: z.enum(["user", "assistant"]), text: z.string().max(1000) })).min(1).max(30),
});

export type AskResult = { reply: string; request: boolean; by: "ai" | "rules" };

export const askerOf = (ip: string | null, via: string) => createHash("sha256").update(`ask:${via}:${ip ?? "?"}`).digest("hex").slice(0, 16);

async function underCaps(db: Db, who: string, now: Date) {
  const [mine] = await db.select({ n: count() }).from(agentRuns).where(and(eq(agentRuns.agent, "persona-rep"), gte(agentRuns.createdAt, new Date(now.getTime() - 36e5)), sql`${agentRuns.meta}->>'who' = ${who}`));
  if (mine.n >= ASK_PER_HOUR) return false;
  const [all] = await db.select({ n: count() }).from(agentRuns).where(and(eq(agentRuns.agent, "persona-rep"), gte(agentRuns.createdAt, new Date(now.getTime() - 864e5))));
  return all.n < ASK_PER_DAY;
}

const PRICE = /(prezz|cost|price|preis|kost|tarif|quanto|how much|wie viel|sconto|discount|rabatt|offerta|quote|angebot|preventiv|€|قیمت|هزینه|چند|تخفیف|پیش.?فاکتور)/i;
const WHERE = /(where|dove|zona|zone|area|region|wo |gebiet|città|city|stadt|کجا|منطقه|شهر)/i;
const OFFER = /(offer|offrite|fate|servizi|services|leistung|bieten|anbieten|produkt|prodott|product|what do you|cosa|was |چه|خدمات|محصول)/i;
const NEED = /(look|cerca|suchen|need|bisogno|partner|fornitor|supplier|lieferant|دنبال|نیاز|تأمین)/i;
const words = (s: string) => s.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter((w) => w.length > 3).map((w) => w.slice(0, 5));

/** Built-in answers from the public material only (no AI): matches the question to offers, needs, region, facts. */
export function ruleAnswer(p: PublicPersona, question: string, lang: string): AskResult {
  const c = personaPublicCopy(lang).rules;
  const list = (xs: string[]) => xs.slice(0, 4).join("; ");
  const out: string[] = [];
  if (PRICE.test(question)) return { reply: fill(c.price, p.name), request: true, by: "rules" };
  if (WHERE.test(question) && (p.region || p.country)) out.push(fill(c.where, p.name, [p.region, p.country].filter(Boolean).join(", ")));
  if (NEED.test(question) && p.needs.length) out.push(fill(c.needs, p.name, list(p.needs)));
  if (OFFER.test(question) && p.offers.length) out.push(fill(c.offers, p.name, list(p.offers)));
  if (!out.length) {
    const q = new Set(words(question));
    const hits = [...p.offers.map((t) => ({ t, k: "offer" })), ...p.needs.map((t) => ({ t, k: "need" })), ...p.facts.map((f) => ({ t: f.detail ? `${f.title} (${f.detail})` : f.title, k: "fact" })), ...(p.summary ? [{ t: p.summary, k: "fact" }] : [])]
      .map((x) => ({ ...x, s: words(x.t).filter((w) => q.has(w)).length }))
      .filter((x) => x.s > 0)
      .sort((a, b) => b.s - a.s)
      .slice(0, 2);
    if (hits.length) out.push(`${fill(c.intro, p.name)} ${hits.map((h) => h.t).join(". ")}.`);
  }
  if (!out.length) return { reply: fill(c.unknown, p.name), request: true, by: "rules" };
  return { reply: `${out.join(" ")} ${fill(c.request, p.name)}`, request: true, by: "rules" };
}

/** Every number in the answer must be in the public material (no invented prices, dates or counts). */
export function onlyKnownNumbers(reply: string, material: string) {
  const nums = reply.match(/\d+(?:[.,]\d+)?/g) ?? [];
  return nums.every((n) => material.includes(n));
}

/** A visitor or an outside AI assistant asks a company's Persona. Capped per caller; built-in answers when AI is off. */
export async function askPersona(db: Db, raw: unknown, ctx: { via: "site" | "mcp"; ip: string | null; now?: Date }): Promise<AskResult> {
  const v = askInput.safeParse(raw);
  if (!v.success) throw new AppError(400, "invalid", v.error.issues[0]?.message ?? "invalid input");
  const { persona: slug, locale, transcript } = v.data;
  const lang = langOfLocale(locale);
  const now = ctx.now ?? new Date();
  const p = await publicPersona(db, slug, locale);
  const question = [...transcript].reverse().find((m) => m.role === "user")?.text ?? "";
  const who = askerOf(ctx.ip, ctx.via);
  const knowledge = { company: p.name, country: p.country, region: p.region, industry: p.industryName, website: p.website, summary: p.summary, offers: p.offers, lookingFor: p.needs, facts: p.facts.map((f) => (f.detail ? `${f.title}: ${f.detail}` : f.title)) };
  let result: AskResult | null = null;
  if (repEnabled() && (await agentStatus(db, "persona-rep")).allowed && (await underCaps(db, who, now))) {
    // personal details (emails, phones, tax ids, links) leave the question before it reaches the model
    const clean = transcript.slice(-10).map((m) => ({ role: m.role, text: redact(m.text, { company: [], people: [] }).clean.slice(0, 600) }));
    const t = await runAgent(db, "persona-rep", ctx.via, () => repTurn({ company: p.name, lang, knowledge, transcript: clean }), { who, persona: slug }).catch(() => null);
    if (t && onlyKnownNumbers(t.reply, JSON.stringify(knowledge))) result = { reply: t.reply, request: t.request || PRICE.test(question), by: "ai" };
  }
  result ??= ruleAnswer(p, question, lang);
  const facts = { persona: slug, via: ctx.via, by: result.by, request: result.request };
  await db.transaction(async (tx) => {
    await emit(tx, { type: "system", id: ctx.via === "mcp" ? "mcp-server" : "public-site" }, "persona.asked", { type: "marketplace_listing", id: p.id }, facts);
  });
  return result;
}

/* ───────────── Cockpit ───────────── */

/** How often each public Persona was asked (last 30 days), for Cockpit › Persona Marketplace. */
export async function askBoard(db: Db, now = new Date()) {
  const rows = await db.execute<{ persona: string; n: number; ai: number }>(sql`select payload->>'persona' as persona, count(*)::int as n, count(*) filter (where payload->>'by' = 'ai')::int as ai from events where type = 'persona.asked' and created_at >= ${new Date(now.getTime() - 30 * 864e5)} group by 1 order by 2 desc limit 50`);
  return [...rows] as { persona: string; n: number; ai: number }[];
}
