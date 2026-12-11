import { createHmac, timingSafeEqual } from "node:crypto";
import { and, count, desc, eq, gte, sql } from "drizzle-orm";
import { z } from "zod";
import type { Db } from "@/db";
import { events, leads, prospects, visitors } from "@/db/schema";
import { NEED_WORDS, NEEDS, type Need } from "@/config/visitor-signals";
import type { Industry } from "@/lib/catalog";
import { getCatalog } from "./catalog";
import { SOLUTION_GROUPS } from "@/config/site-structure";
import { hubKey, pick, productsFor, tenders as sampleTenders } from "@/mock/site";
import type { Actor } from "./actor";
import { audit, emit } from "./events";
import { buildHubDoc, getHubDoc, allResearch, type HubDoc } from "./hubs";
import { findingsFrom, FOCUS, type Finding, type Focus } from "./persona-preview";
import { radarForHub } from "./radar";

/*
 * Personalised public site (Javad 2026-12-11): every section of the home page and the industry sites shows what this
 * visitor most likely needs, from what we know about them. Signal ladder (the highest one wins):
 *   L0  IP country + site language                      always (no cookie)
 *   L1  trade / needs: industry picked, site search, ad keyword, campaign   picked = always; inferred = only after "accept all"
 *   L2  the 60-second check (company name or P.IVA)     remembered after "accept all" or the visitor's "remember me"
 *   L3  a signed link in an email we sent (prospect / lead)                 remembered after "accept all"
 *   L4  signed in to the customer portal
 * IP alone never names a company (that needs paid reverse-IP tools: not in the free-first phase).
 * Everything shown comes from approved, sourced content (industry-site research, kept radar items, catalog).
 */

export const WHO_COOKIE = "lp_who";
export const ME_COOKIE = "lp_me";
export const CONSENT_COOKIE = "consent";
export const YEAR = 60 * 60 * 24 * 365;

export type Level = 0 | 1 | 2 | 3 | 4;
export type Via = "ip" | "behavior" | "check" | "email" | "login";

export type VisitorProfile = {
  level: Level;
  via: Via;
  country: string | null;
  industry: string | null;
  company: { name: string; vat?: "verified" | "not_found" | "none"; city?: string | null } | null;
  focus: Focus | null;
  needs: Need[];
  terms: string[];
  source: string | null;
  identity: { kind: "prospect" | "lead" | "org"; id: string } | null;
};

/* ───────────── signed links (L3) ───────────── */

const secret = () => process.env.BETTER_AUTH_SECRET ?? "dev-secret";
const sign = (v: string) => createHmac("sha256", secret()).update(`visitor:${v}`).digest("base64url").slice(0, 22);

/** Token for links in our emails: p = prospect (outreach), l = lead (newsletter / hub hook). */
export function visitorToken(kind: "p" | "l", id: string) {
  return `${kind}.${id}.${sign(`${kind}.${id}`)}`;
}

export function readVisitorToken(token: string | null | undefined): { kind: "prospect" | "lead"; id: string } | null {
  const m = /^([pl])\.([0-9a-f-]{36})\.([\w-]{22})$/.exec(token ?? "");
  if (!m) return null;
  const want = Buffer.from(sign(`${m[1]}.${m[2]}`));
  const got = Buffer.from(m[3]);
  if (want.length !== got.length || !timingSafeEqual(want, got)) return null;
  return { kind: m[1] === "p" ? "prospect" : "lead", id: m[2] };
}

/* ───────────── what a visitor told us (L1, L2) ───────────── */

type Trades = Pick<Industry, "slug" | "keywords">[];
// trades we know = industry rows in the catalogue (src/server/catalog.ts) plus sites with research
const knownIndustries = (trades: Trades) => new Set([...allResearch().map((r) => r.industry), ...trades.map((i) => i.slug)]);
const tradesOf = async (db: Db): Promise<Trades> => (await getCatalog(db)).industries;

/**
 * Trade and needs from free text (site search, ad keyword, campaign name). The trade words are each industry row's chat
 * words (one pattern per industry, edited in the cockpit); the need words are the same for every trade. No AI call.
 */
export function readSignals(text: string, trades: Trades): { industry: string | null; needs: Need[] } {
  const t = ` ${text.toLowerCase()} `;
  const hit = (words: string[]) => words.filter((w) => t.includes(w)).length;
  const count = (pattern: string) => {
    try {
      return (t.match(new RegExp(pattern, "gi")) ?? []).length;
    } catch {
      return 0;
    }
  };
  const ind = trades.filter((i) => i.keywords).map((i) => [i.slug, count(i.keywords)] as const).filter(([, n]) => n > 0).sort((a, b) => b[1] - a[1])[0];
  return { industry: ind?.[0] ?? null, needs: NEEDS.filter((n) => hit(NEED_WORDS[n]) > 0) };
}

const meSchema = z.object({
  co: z.object({ name: z.string().max(120), vat: z.enum(["verified", "not_found", "none"]).optional() }).optional(),
  ind: z.string().max(60).optional(),
  cc: z.string().length(2).optional(),
  focus: z.enum(FOCUS).optional(),
  needs: z.array(z.enum(NEEDS)).max(7).optional(),
  terms: z.array(z.string().max(60)).max(5).optional(),
  src: z.string().max(60).optional(),
});
export type Me = z.infer<typeof meSchema>;

export function readMe(raw: string | undefined): Me {
  if (!raw) return {};
  try {
    const r = meSchema.safeParse(JSON.parse(Buffer.from(raw, "base64url").toString("utf8")));
    return r.success ? r.data : {};
  } catch {
    return {};
  }
}
export const writeMe = (me: Me) => Buffer.from(JSON.stringify(me)).toString("base64url");

/* ───────────── the profile ───────────── */

export type VisitorInput = {
  cookie: (name: string) => string | undefined;
  ipCountry?: string | null;
  localeCountry?: string | null;
  /** ?k= on this request (email link) and ?q= / utm_term (search) */
  k?: string | null;
  q?: string | null;
  org?: { id: string; name: string; industry: string | null; country: string | null } | null;
};

export async function resolveVisitor(db: Db, input: VisitorInput): Promise<VisitorProfile> {
  const me = readMe(input.cookie(ME_COOKIE));
  const trades = await tradesOf(db);
  const fromQuery = input.q ? readSignals(input.q, trades) : { industry: null, needs: [] as Need[] };
  const savedIndustry = input.cookie("industry") ?? null;
  const savedCountry = input.cookie("country")?.toUpperCase() ?? null;

  let identity: VisitorProfile["identity"] = null;
  let company: VisitorProfile["company"] = me.co ?? null;
  let industry: string | null = null;
  let country: string | null = null;
  let level: Level = 0;
  let via: Via = "ip";

  const token = readVisitorToken(input.k) ?? readVisitorToken(input.cookie(WHO_COOKIE));
  if (input.org) {
    identity = { kind: "org", id: input.org.id };
    company = { name: input.org.name };
    industry = input.org.industry;
    country = input.org.country;
    level = 4;
    via = "login";
  } else if (token) {
    const who = await whoIs(db, token).catch(() => null);
    if (who) {
      identity = { kind: token.kind, id: token.id };
      company = who.name ? { name: who.name, city: who.city } : company;
      industry = who.industry;
      country = who.country;
      level = 3;
      via = "email";
    }
  }
  if (level < 3 && me.co) {
    level = 2;
    via = "check";
  }
  industry ??= me.ind ?? savedIndustry ?? fromQuery.industry;
  if (!knownIndustries(trades).has(industry ?? "")) industry = null;
  if (level === 0 && (industry || me.needs?.length || fromQuery.needs.length)) {
    level = 1;
    via = "behavior";
  }
  country ??= me.cc ?? savedCountry ?? input.localeCountry ?? input.ipCountry?.toUpperCase() ?? null;
  const needs = [...new Set([...(me.focus === "tenders" ? ["tenders" as const] : me.focus === "deadlines" ? ["deadlines" as const] : []), ...fromQuery.needs, ...(me.needs ?? [])])];
  return { level, via, country, industry, company, focus: me.focus ?? null, needs, terms: [...(input.q ? [input.q.slice(0, 60)] : []), ...(me.terms ?? [])].slice(0, 5), source: me.src ?? null, identity };
}

async function whoIs(db: Db, t: { kind: "prospect" | "lead"; id: string }) {
  if (t.kind === "prospect") {
    const [p] = await db.select({ name: prospects.name, city: prospects.city, industry: prospects.industry, country: prospects.country, stage: prospects.stage }).from(prospects).where(eq(prospects.id, t.id));
    return p && p.stage !== "do_not_contact" ? p : null;
  }
  const [l] = await db.select({ industry: leads.industry, country: leads.country, answers: leads.answers, unsub: leads.unsubscribedAt }).from(leads).where(eq(leads.id, t.id));
  if (!l || l.unsub) return null;
  const name = typeof l.answers.company === "string" ? l.answers.company : null;
  return { name, city: null, industry: l.industry === "general" ? null : l.industry, country: l.country };
}

/* ───────────── what we show: one ranked list ───────────── */

export type ForYouKind = "deadline" | "tender" | "news" | "service";
export type ForYouCard = {
  id: string;
  kind: ForYouKind;
  title: string;
  text: string;
  /** the result we deliver for it (deadline offer, solution outcome, our take) */
  take: string | null;
  href: string;
  external: boolean;
  date: string | null;
  daysLeft: number | null;
  source: string | null;
  /** why it is shown: a need, a search word, or just the trade */
  why: Need | "term" | "trade";
  score: number;
};

export type ForYou = {
  doc: HubDoc | null;
  cards: ForYouCard[];
  top: ForYouCard[];
  findings: Finding[];
  services: string[];
};

const DAY = 86_400_000;
const daysTo = (d: string, now: Date) => Math.ceil((new Date(`${d}T00:00:00Z`).getTime() - now.getTime()) / DAY);
const groupOf = (slug: string) => SOLUTION_GROUPS.find((g) => g.products.includes(slug))?.id as Need | undefined;

type Deps = { hubDoc?: (industry: string, country: string) => Promise<HubDoc | null>; radar?: (nace: string[]) => Promise<HubDoc["news"]> };

/** Industry-site content for this visitor, ranked by what they need. Empty when the trade is unknown. */
export async function forYou(db: Db, p: VisitorProfile, locale: string, now = new Date(), deps: Deps = {}): Promise<ForYou> {
  const empty: ForYou = { doc: null, cards: [], top: [], findings: [], services: [] };
  if (!p.industry) return empty;
  const research = allResearch().filter((r) => r.industry === p.industry);
  const cc = research.find((r) => r.country === p.country)?.country ?? research[0]?.country ?? p.country;
  if (!cc) return empty;
  const r = research.find((x) => x.country === cc);
  const doc = deps.hubDoc
    ? await deps.hubDoc(p.industry, cc)
    : ((await getHubDoc(db, locale, p.industry, cc).catch(() => null))?.doc ?? (r ? buildHubDoc(r, null, locale as never) : null));
  const lang = locale.slice(0, 2);
  const q = `industry=${p.industry}&country=${cc.toLowerCase()}`;
  const wants = (n: Need) => p.needs.includes(n);
  const termHit = (s: string) => p.terms.some((t) => t.length > 2 && t.toLowerCase().split(/\s+/).some((w) => w.length > 3 && s.toLowerCase().includes(w)));
  const cards: ForYouCard[] = [];

  for (const d of doc?.deadlines ?? []) {
    const left = d.date ? daysTo(d.date, now) : null;
    if (left !== null && left < 0) continue;
    const urgency = left === null ? 5 : left <= 30 ? 30 : left <= 90 ? 20 : 8;
    const why: ForYouCard["why"] = wants("deadlines") || wants("money") ? "deadlines" : termHit(d.title + d.what) ? "term" : "trade";
    cards.push({ id: `d:${d.id}`, kind: "deadline", title: d.title, text: d.what, take: d.offer, href: `/${locale}/checkup?${q}&from=foryou-deadline`, external: false, date: d.date, daysLeft: left, source: d.sources[0]?.name ?? null, why, score: 50 + urgency + (why === "deadlines" ? 40 : why === "term" ? 25 : 0) });
  }

  const tenders = sampleTenders.filter((t) => t.hub === hubKey(p.industry!, cc));
  for (const t of tenders) {
    const left = daysTo(t.deadline, now);
    if (left < 0) continue;
    cards.push({ id: `t:${t.cpv}:${t.deadline}`, kind: "tender", title: pick(t.title, locale), text: t.value, take: null, href: `/${locale}/tools?${q}&from=foryou-tender#tenders`, external: false, date: t.deadline, daysLeft: left, source: null, why: wants("tenders") ? "tenders" : "trade", score: 40 + (wants("tenders") ? 40 : 0) });
  }

  // no tender feed for this trade yet: the card is the weekly alert itself, with no invented numbers (UI fills the words)
  if (!tenders.length) cards.push({ id: "t:alert", kind: "tender", title: "", text: "", take: null, href: `/${locale}/tools?${q}&from=foryou-tender#tenders`, external: false, date: null, daysLeft: null, source: null, why: wants("tenders") ? "tenders" : "trade", score: 28 + (wants("tenders") ? 40 : 0) });

  const news = [...(deps.radar ? await deps.radar(doc?.nace ?? []) : doc ? await radarForHub(db, doc.nace, lang, now).catch(() => []) : []), ...(doc?.news ?? [])];
  const seen = new Set<string>();
  for (const n of news) {
    if (seen.has(n.url)) continue;
    seen.add(n.url);
    const age = Math.max(0, -daysTo(n.date, now));
    const why: ForYouCard["why"] = termHit(n.title + n.takeaway) ? "term" : "trade";
    cards.push({ id: `n:${n.url}`, kind: "news", title: n.title, text: n.takeaway, take: n.takeaway, href: n.url, external: true, date: n.date, daysLeft: null, source: n.publisher, why, score: 35 - Math.min(20, age / 3) + (why === "term" ? 25 : 0) });
  }

  for (const s of productsFor(p.industry, cc)) {
    const g = groupOf(s.slug);
    const need = g && wants(g) ? g : s.slug === "incentive-docs" && wants("deadlines") ? "deadlines" : null;
    const why: ForYouCard["why"] = need ?? (termHit(pick(s.kind, locale) + pick(s.outcome, locale)) ? "term" : "trade");
    cards.push({ id: `s:${s.slug}`, kind: "service", title: pick(s.kind, locale), text: pick(s.name, locale), take: pick(s.outcome, locale), href: `/${locale}/market/${s.slug}?${q}&from=foryou-service`, external: false, date: null, daysLeft: null, source: null, why, score: 30 + (need ? 40 : why === "term" ? 25 : 0) });
  }

  cards.sort((a, b) => b.score - a.score);
  // three cards of three different kinds when possible: the best of each, best first
  const top: ForYouCard[] = [];
  for (const c of cards) if (top.length < 3 && !top.some((t) => t.kind === c.kind)) top.push(c);
  for (const c of cards) if (top.length < 3 && !top.includes(c)) top.push(c);
  const findings = doc ? findingsFrom(doc, p.focus ?? (wants("tenders") ? "tenders" : "deadlines"), now) : [];
  return { doc, cards, top, findings, services: cards.filter((c) => c.kind === "service").map((c) => c.id.slice(2)) };
}

/* ───────────── capture: what the browser sends (api/v1/visitor) ───────────── */

export const VID_COOKIE = "lp_vid";

export const captureInput = z.object({
  k: z.string().max(80).nullish(),
  company: z.object({ name: z.string().trim().min(2).max(120), vat: z.enum(["verified", "not_found", "none"]).optional(), number: z.string().trim().max(20).optional() }).nullish(),
  industry: z.string().regex(/^[a-z0-9-]+$/).max(60).nullish(),
  country: z.string().length(2).nullish(),
  focus: z.enum(FOCUS).nullish(),
  /** ?q= on our site or the ad keyword (utm_term) */
  search: z.string().trim().max(120).nullish(),
  /** utm source/campaign, the referrer's host or our ?from= tag */
  source: z.string().trim().max(60).nullish(),
  path: z.string().max(200).nullish(),
  locale: z.string().max(5).nullish(),
  /** the visitor pressed "remember me" (L2 without accepting all cookies) */
  remember: z.boolean().optional(),
});

export type CookieSet = { name: string; value: string; maxAge: number };
type CaptureCtx = { consentAll: boolean; me: Me; who?: string; vid?: string; org?: { id: string; industry: string | null; country: string | null; name: string } | null };

const uniq = <T,>(xs: T[], max: number) => [...new Set(xs)].slice(0, max);
const VISIT_GAP = 30 * 60_000;

/**
 * Turns signals into cookies and the visitor's database row, within consent (Javad 2026-12-11):
 *  - the trade a visitor picked is kept always (they chose it);
 *  - the company from the check is kept after "accept all" or the visitor's own "remember me";
 *  - searches, sources, pages and the database row need "accept all" (or "remember me" for the company only);
 *  - a prospect or lead arriving from our email link is recorded on their CRM company (visitor.recognized, once per link
 *    click): a warm sales signal. Without "accept all" no cookie is set and only that visit is noted.
 * Nothing is stored for a visitor who only allowed necessary cookies and did none of the above.
 */
export async function captureVisitor(db: Db, raw: unknown, ctx: CaptureCtx, now = new Date()) {
  const v = captureInput.parse(raw);
  const out: CookieSet[] = [];
  const me: Me = { ...ctx.me };
  let changed = false;
  const set = <K extends keyof Me>(k: K, val: Me[K] | undefined | null) => {
    if (val === undefined || val === null || JSON.stringify(me[k]) === JSON.stringify(val)) return;
    me[k] = val;
    changed = true;
  };
  const trades = await tradesOf(db);
  const sig = v.search ? readSignals(v.search, trades) : null;

  if (v.industry && knownIndustries(trades).has(v.industry)) {
    set("ind", v.industry);
    if (v.industry !== ctx.me.ind) out.push({ name: "industry", value: v.industry, maxAge: YEAR });
  }
  if (v.country) set("cc", v.country.toUpperCase());
  if (v.focus) set("focus", v.focus);
  const keepCompany = !!v.company && (ctx.consentAll || !!v.remember);
  if (keepCompany) set("co", { name: v.company!.name, vat: v.company!.vat });
  if (ctx.consentAll) {
    if (v.search) {
      set("terms", uniq([v.search.slice(0, 60), ...(me.terms ?? [])], 5));
      if (sig!.needs.length) set("needs", uniq([...sig!.needs, ...(me.needs ?? [])], 7));
      if (sig!.industry && !me.ind) set("ind", sig!.industry);
    }
    if (v.source && !me.src) set("src", v.source);
  }
  if (changed) out.push({ name: ME_COOKIE, value: writeMe(me), maxAge: YEAR });

  // email link: who it is (prospect or lead in our CRM)
  const token = readVisitorToken(v.k);
  const fresh = token && v.k !== ctx.who ? await whoIs(db, token) : null;
  const known = fresh ? token : readVisitorToken(ctx.who);
  if (fresh && ctx.consentAll) out.push({ name: WHO_COOKIE, value: v.k!, maxAge: YEAR });

  const basis = ctx.consentAll ? "all" : keepCompany ? "remember" : fresh ? "link" : null;
  let visitorId: string | null = null;
  if (basis) {
    visitorId = await db.transaction(async (tx) => {
      const byId = ctx.vid && /^[0-9a-f-]{36}$/.test(ctx.vid) ? (await tx.select().from(visitors).where(eq(visitors.id, ctx.vid)))[0] : undefined;
      // without a cookie, a returning email-link visitor is found by their CRM company
      const row = byId ?? (fresh && token?.kind === "prospect" ? (await tx.select().from(visitors).where(eq(visitors.prospectId, token.id)).orderBy(desc(visitors.lastSeenAt)).limit(1))[0] : undefined);
      const level = Math.max(row?.level ?? 0, ctx.org ? 4 : known ? 3 : me.co ? 2 : me.ind || me.needs?.length ? 1 : 0);
      const patch = {
        basis: row?.basis === "all" ? "all" : basis,
        level,
        country: ctx.org?.country ?? fresh?.country ?? me.cc ?? row?.country ?? null,
        industry: ctx.org?.industry ?? fresh?.industry ?? me.ind ?? row?.industry ?? null,
        companyName: ctx.org?.name ?? fresh?.name ?? (keepCompany ? v.company!.name : null) ?? row?.companyName ?? null,
        vat: (keepCompany && v.company!.number) || row?.vat || null,
        vatStatus: (keepCompany && v.company!.vat) || row?.vatStatus || null,
        prospectId: known?.kind === "prospect" ? known.id : (row?.prospectId ?? null),
        leadId: known?.kind === "lead" ? known.id : (row?.leadId ?? null),
        orgId: ctx.org?.id ?? row?.orgId ?? null,
        locale: v.locale ?? row?.locale ?? null,
        needs: ctx.consentAll ? uniq([...(sig?.needs ?? []), ...(row?.needs ?? []), ...(v.focus ? [v.focus] : [])], 10) : (row?.needs ?? []),
        terms: ctx.consentAll && v.search ? uniq([v.search.slice(0, 60), ...(row?.terms ?? [])], 20) : (row?.terms ?? []),
        sources: ctx.consentAll && v.source ? uniq([...(row?.sources ?? []), v.source], 10) : (row?.sources ?? []),
        pages: ctx.consentAll && v.path ? [{ p: v.path, at: now.toISOString() }, ...(row?.pages ?? [])].slice(0, 30) : (row?.pages ?? []),
        pageViews: (row?.pageViews ?? 0) + (ctx.consentAll && v.path ? 1 : 0),
        visits: (row?.visits ?? 0) + (!row || now.getTime() - row.lastSeenAt.getTime() > VISIT_GAP ? 1 : 0),
        facts: { ...(row?.facts ?? {}), ...(v.focus ? { focus: v.focus } : {}) },
        lastSeenAt: now,
      };
      const id = row
        ? (await tx.update(visitors).set(patch).where(eq(visitors.id, row.id)).returning({ id: visitors.id }))[0].id
        : (await tx.insert(visitors).values({ ...patch, firstSeenAt: now }).returning({ id: visitors.id }))[0].id;
      if (fresh && token) {
        const actor: Actor = { type: "system", id: "site-visitor" };
        await emit(tx, actor, "visitor.recognized", { type: token.kind, id: token.id }, { via: "email", visitorId: id, company: fresh.name, industry: fresh.industry, country: fresh.country });
        await audit(tx, actor, "visitor.recognized", { type: token.kind, id: token.id }, null, { via: "email", visitorId: id });
      }
      return id;
    });
    if ((ctx.consentAll || keepCompany) && visitorId !== ctx.vid) out.push({ name: VID_COOKIE, value: visitorId, maxAge: YEAR });
  }
  return { cookies: out, recognized: fresh ? { kind: token!.kind, id: token!.id } : null, visitorId, changed: changed || !!fresh };
}

/** "Forget me" on the site (GDPR art. 17): the visitor's row goes; the browser drops every visitor cookie. */
export async function forgetVisitor(db: Db, vid: string | undefined, now = new Date()) {
  if (!vid || !/^[0-9a-f-]{36}$/.test(vid)) return { deleted: 0 };
  return db.transaction(async (tx) => {
    const gone = await tx.delete(visitors).where(eq(visitors.id, vid)).returning({ id: visitors.id });
    if (gone.length) await audit(tx, { type: "system", id: "site-visitor" }, "visitor.forgotten", { type: "visitor", id: vid }, null, { at: now.toISOString() });
    return { deleted: gone.length };
  });
}

/** "My data" on the site (GDPR art. 15/20): the visitor's own row as JSON. */
export async function exportVisitor(db: Db, vid: string | undefined) {
  if (!vid || !/^[0-9a-f-]{36}$/.test(vid)) return null;
  const [row] = await db.select().from(visitors).where(eq(visitors.id, vid));
  return row ?? null;
}

/* ───────────── Cockpit › Visitors: who comes, what they want, does it bring customers? ───────────── */

export async function visitorBoard(db: Db, now = new Date()) {
  const since = new Date(now.getTime() - 30 * DAY);
  const rows = await db.select().from(visitors).where(gte(visitors.lastSeenAt, since)).orderBy(desc(visitors.lastSeenAt)).limit(500);
  const byLevel = [0, 1, 2, 3, 4].map((l) => rows.filter((r) => r.level === l).length);
  const tally = (xs: (string | null)[]) => Object.entries(xs.filter((x): x is string => !!x).reduce<Record<string, number>>((m, x) => ((m[x] = (m[x] ?? 0) + 1), m), {})).sort((a, b) => b[1] - a[1]).slice(0, 10);
  const companies = rows.filter((r) => r.companyName).slice(0, 50);
  const ids = uniq(companies.map((r) => r.prospectId).filter((x): x is string => !!x), 50);
  const stages = ids.length ? await db.select({ id: prospects.id, stage: prospects.stage }).from(prospects).where(sql`${prospects.id} in ${ids}`) : [];
  const [fromBlocks] = await db.select({ n: count() }).from(leads).where(and(gte(leads.createdAt, since), sql`exists (select 1 from unnest(${leads.tags}) t where t like 'from:foryou-%')`));
  const [recognized] = await db.select({ n: count() }).from(events).where(and(eq(events.type, "visitor.recognized"), gte(events.createdAt, since)));
  return {
    visitors: rows.length,
    byLevel,
    pageViews: rows.reduce((n, r) => n + r.pageViews, 0),
    industries: tally(rows.map((r) => r.industry && `${r.industry} · ${r.country ?? "?"}`)),
    needs: tally(rows.flatMap((r) => r.needs)),
    terms: tally(rows.flatMap((r) => r.terms)),
    sources: tally(rows.flatMap((r) => r.sources)),
    companies: companies.map((r) => ({ id: r.id, name: r.companyName!, industry: r.industry, country: r.country, level: r.level, vat: r.vatStatus, visits: r.visits, pageViews: r.pageViews, needs: r.needs, lastSeenAt: r.lastSeenAt, prospectId: r.prospectId, stage: stages.find((x) => x.id === r.prospectId)?.stage ?? null })),
    recognized: recognized?.n ?? 0,
    leadsFromBlocks: fromBlocks?.n ?? 0,
  };
}
