import { createHash, randomBytes } from "node:crypto";
import { and, asc, count, desc, eq, gte, inArray, lt } from "drizzle-orm";
import { z } from "zod";
import type { Db } from "@/db";
import { marketplaceListings, marketplaceRequests, visitors } from "@/db/schema";
import { LOCALES } from "@/config/locales";
import { getCatalog } from "./catalog";
import type { Actor } from "./actor";
import { AppError, notFound } from "./errors";
import { audit, emit } from "./events";
import { insertLead } from "./leads";
import { type PublicBadge, publicBadges } from "./trust";

/*
 * Persona Marketplace directory (Javad 2026-12-11): company Personas listed as cards; people and outside AI assistants
 * (MCP tools list_personas / get_persona / request_offer) can read them and send a request.
 *  - Opt-in only. A company lists itself → status pending → Javad approves in Cockpit › Marketplace → live. Our own
 *    company (persona #0) is the first real listing. No invented companies: example cards are copy, labelled "Example".
 *  - A request is information, never a deal: it is stored, Javad (later the company's Persona) passes it on to the listed
 *    company, which answers and approves any price or commitment itself (AI Act, liability).
 *  - Contact emails stay private (never in public reads, events or MCP answers).
 */

export const LISTING_HOOK = "persona-marketplace-listing";
export const REQUESTS_PER_HOUR = Number(process.env.MARKETPLACE_REQUESTS_PER_HOUR ?? 10);
export const MARKETPLACE_WATCH = { listingHours: 48, requestHours: 24 };

const LOCALE_KEYS = Object.keys(LOCALES) as [string, ...string[]];
const langOf = (locale: string) => LOCALES[locale as keyof typeof LOCALES]?.lang ?? "en";
const line = z.string().trim().min(3).max(140);

export type PublicListing = {
  id: string;
  name: string;
  country: string;
  industry: string | null;
  industryName: string | null;
  region: string | null;
  offers: string[];
  needs: string[];
  website: string | null;
  own: boolean;
  /** trust hub: what Legend Partner checked, when the company chose to show it */
  trust: PublicBadge | null;
  url: string;
};

const pickText = (r: Record<string, string>, lang: string) => r[lang] ?? r.en ?? Object.values(r)[0] ?? "";

/** Live listings in the reader's language (public: no contact details). */
export async function listListings(db: Db, opts: { locale?: string; industry?: string; country?: string; q?: string } = {}): Promise<PublicListing[]> {
  const locale = opts.locale && opts.locale in LOCALES ? opts.locale : "en-gb";
  const lang = langOf(locale);
  const conds = [eq(marketplaceListings.status, "live")];
  if (opts.industry) conds.push(eq(marketplaceListings.industry, opts.industry));
  if (opts.country) conds.push(eq(marketplaceListings.country, opts.country.toUpperCase()));
  const rows = await db.select().from(marketplaceListings).where(and(...conds)).orderBy(asc(marketplaceListings.source), desc(marketplaceListings.decidedAt));
  const cat = await getCatalog(db);
  const base = process.env.APP_URL ?? "";
  const trust = await publicBadges(db, rows.flatMap((r) => (r.orgId ? [r.orgId] : [])));
  const out = rows.map((r) => {
    const ind = r.industry ? cat.industries.find((i) => i.slug === r.industry) : undefined;
    const name = ind ? ((ind.name as Record<string, string>)[lang] ?? ind.name.en) : null;
    return { id: r.slug, name: r.name, country: r.country, industry: r.industry, industryName: name, region: r.region, offers: r.offers.map((o) => pickText(o, lang)), needs: r.needs.map((o) => pickText(o, lang)), website: r.website, own: r.source === "internal", trust: (r.orgId && trust.get(r.orgId)) || null, url: `${base}/${locale}/persona/marketplace/${r.slug}` };
  });
  if (!opts.q) return out;
  const q = opts.q.toLowerCase();
  return out.filter((l) => [l.name, l.industryName ?? "", l.region ?? "", ...l.offers, ...l.needs].join(" ").toLowerCase().includes(q));
}

export async function getListing(db: Db, slug: string, locale?: string) {
  const l = (await listListings(db, { locale })).find((x) => x.id === slug);
  if (!l) throw notFound("persona");
  return l;
}

/* ───────────── A company lists itself ───────────── */

export const listingInput = z.object({
  name: z.string().trim().min(2).max(120),
  country: z.string().length(2),
  industry: z.string().regex(/^[a-z0-9-]+$/).max(60).nullish(),
  region: z.string().trim().max(80).nullish(),
  offers: z.array(line).min(1).max(5),
  needs: z.array(line).max(5).default([]),
  website: z.url().max(200).nullish().or(z.literal("")),
  email: z.email().max(200),
  locale: z.enum(LOCALE_KEYS),
  consent: z.literal(true),
  consentText: z.string().min(10).max(1000),
  website2: z.string().max(0).optional(), // honeypot
});

const slugify = (name: string) => `${name.toLowerCase().normalize("NFKD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40) || "company"}-${randomBytes(2).toString("hex")}`;

/** "List your company": stored as pending (Javad approves before anything is public) + a lead with consent. */
export async function submitListing(db: Db, raw: unknown, ctx: { vid?: string | null } = {}) {
  const p = listingInput.safeParse(raw);
  if (!p.success) throw new AppError(400, "invalid", p.error.issues[0]?.message ?? "invalid input");
  const v = p.data;
  const cat = await getCatalog(db);
  const industry = v.industry && cat.industries.some((i) => i.slug === v.industry) ? v.industry : null;
  const lang = langOf(v.locale);
  const actor: Actor = { type: "system", id: "public-site" };
  return db.transaction(async (tx) => {
    const [row] = await tx
      .insert(marketplaceListings)
      .values({ slug: slugify(v.name), name: v.name, country: v.country.toUpperCase(), industry, region: v.region || null, offers: v.offers.map((o) => ({ [lang]: o })), needs: v.needs.map((o) => ({ [lang]: o })), locale: v.locale, website: v.website || null, contactEmail: v.email.toLowerCase(), status: "pending", source: "self", consentText: v.consentText, consentAt: new Date() })
      .returning({ id: marketplaceListings.id, slug: marketplaceListings.slug });
    // the company is also a lead (double opt-in email, CRM), keyed apart from hub and waiting-list sign-ups
    const lead = await insertLead(tx, actor, { email: v.email, industry: "persona-marketplace", country: v.country, locale: v.locale, hook: LISTING_HOOK, answers: { listing: row.slug, ...(industry ? { trade: industry } : {}) }, tags: ["marketplace-listing"], consent: true, consentText: v.consentText });
    if (ctx.vid && /^[0-9a-f-]{36}$/i.test(ctx.vid)) await tx.update(visitors).set({ leadId: lead.id, companyName: v.name }).where(eq(visitors.id, ctx.vid));
    const facts = { company: v.name, country: v.country.toUpperCase(), industry, offers: v.offers.length, needs: v.needs.length };
    await emit(tx, actor, "marketplace.listing_submitted", { type: "marketplace_listing", id: row.id }, facts);
    await audit(tx, actor, "marketplace.listing_submitted", { type: "marketplace_listing", id: row.id }, null, facts);
    return { id: row.id, slug: row.slug };
  });
}

/** Javad publishes a listing or hides it (also our own). */
export async function decideListing(db: Db, actor: Actor, id: string, status: "live" | "hidden") {
  return db.transaction(async (tx) => {
    const [before] = await tx.select().from(marketplaceListings).where(eq(marketplaceListings.id, id));
    if (!before) throw notFound("listing");
    const by = `${actor.type}:${actor.id}`;
    await tx.update(marketplaceListings).set({ status, decidedAt: new Date(), decidedBy: by }).where(eq(marketplaceListings.id, id));
    const facts = { company: before.name, from: before.status, to: status };
    await emit(tx, actor, "marketplace.listing_decided", { type: "marketplace_listing", id }, facts);
    await audit(tx, actor, "marketplace.listing_decided", { type: "marketplace_listing", id }, { status: before.status }, { status });
  });
}

/* ───────────── Requests between companies and AI assistants ───────────── */

export const requestInput = z.object({
  persona: z.string().min(2).max(80),
  need: z.string().trim().min(10).max(1000),
  company: z.string().trim().max(120).nullish(),
  email: z.email().max(200),
  country: z.string().length(2).nullish(),
  locale: z.enum(LOCALE_KEYS).default("en-gb"),
  consent: z.literal(true),
  consentText: z.string().min(10).max(1000),
  website: z.string().max(0).optional(), // honeypot
});

export const callerOf = (ip: string | null, via: string) => createHash("sha256").update(`mkt:${via}:${ip ?? "?"}`).digest("hex").slice(0, 16);

/** A visitor or an AI assistant asks a listed company for an offer or information. Capped per caller per hour. */
export async function sendRequest(db: Db, raw: unknown, ctx: { via: "site" | "mcp" | "api"; ip: string | null; now?: Date }) {
  const p = requestInput.safeParse(raw);
  if (!p.success) throw new AppError(400, "invalid", p.error.issues[0]?.message ?? "invalid input");
  const v = p.data;
  const now = ctx.now ?? new Date();
  const who = callerOf(ctx.ip, ctx.via);
  const [recent] = await db.select({ n: count() }).from(marketplaceRequests).where(and(eq(marketplaceRequests.who, who), gte(marketplaceRequests.createdAt, new Date(now.getTime() - 36e5))));
  if (recent.n >= REQUESTS_PER_HOUR) throw new AppError(429, "rate_limited", "too many requests this hour");
  const [listing] = await db.select().from(marketplaceListings).where(and(eq(marketplaceListings.slug, v.persona), eq(marketplaceListings.status, "live")));
  if (!listing) throw notFound("persona");
  const actor: Actor = { type: "system", id: ctx.via === "mcp" ? "mcp-server" : "public-site" };
  return db.transaction(async (tx) => {
    const [row] = await tx
      .insert(marketplaceRequests)
      .values({ listingId: listing.id, orgId: listing.orgId, need: v.need, fromCompany: v.company || null, fromEmail: v.email.toLowerCase(), country: v.country?.toUpperCase() ?? null, locale: v.locale, via: ctx.via, who, consentText: v.consentText, createdAt: now })
      .returning({ id: marketplaceRequests.id });
    // no email address or free text in events: they are forwarded to automations
    const facts = { to: listing.name, own: listing.source === "internal", via: ctx.via, from: v.company ?? null, country: v.country?.toUpperCase() ?? null };
    await emit(tx, actor, "marketplace.request_created", { type: "marketplace_request", id: row.id }, facts);
    await audit(tx, actor, "marketplace.request_created", { type: "marketplace_request", id: row.id }, null, facts);
    return { id: row.id, to: listing.name };
  });
}

/** Javad passed the request on to the listed company (or answered it, for our own listing). */
export async function markForwarded(db: Db, actor: Actor, id: string, status: "forwarded" | "closed" = "forwarded") {
  return db.transaction(async (tx) => {
    const [r] = await tx.update(marketplaceRequests).set({ status, forwardedAt: new Date() }).where(eq(marketplaceRequests.id, id)).returning({ id: marketplaceRequests.id });
    if (!r) throw notFound("request");
    await emit(tx, actor, "marketplace.request_forwarded", { type: "marketplace_request", id }, { status });
    await audit(tx, actor, "marketplace.request_forwarded", { type: "marketplace_request", id }, null, { status });
  });
}

/* ───────────── Cockpit and watchers ───────────── */

export async function marketplaceBoard(db: Db) {
  const listings = await db.select().from(marketplaceListings).orderBy(desc(marketplaceListings.createdAt));
  const requests = await db
    .select({ r: marketplaceRequests, to: marketplaceListings.name, toEmail: marketplaceListings.contactEmail, own: marketplaceListings.source })
    .from(marketplaceRequests)
    .innerJoin(marketplaceListings, eq(marketplaceListings.id, marketplaceRequests.listingId))
    .orderBy(desc(marketplaceRequests.createdAt))
    .limit(100);
  return { listings, requests, live: listings.filter((l) => l.status === "live").length, pending: listings.filter((l) => l.status === "pending").length, open: requests.filter((x) => x.r.status === "new").length };
}

/** Listings waiting for Javad and requests nobody passed on (ops-watch). */
export async function marketplaceStuck(db: Db, now = new Date()) {
  const ago = (h: number) => new Date(now.getTime() - h * 36e5);
  const listings = await db.select({ id: marketplaceListings.id, name: marketplaceListings.name }).from(marketplaceListings).where(and(eq(marketplaceListings.status, "pending"), lt(marketplaceListings.createdAt, ago(MARKETPLACE_WATCH.listingHours))));
  const requests = await db.select({ id: marketplaceRequests.id, at: marketplaceRequests.createdAt }).from(marketplaceRequests).where(and(inArray(marketplaceRequests.status, ["new"]), lt(marketplaceRequests.createdAt, ago(MARKETPLACE_WATCH.requestHours))));
  return { listings, requests };
}
