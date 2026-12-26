import { and, asc, count, desc, eq, gte, inArray, isNull, lt, ne, or, sql } from "drizzle-orm";
import { z } from "zod";
import { MARKET } from "@/config/market";
import { marketCopy } from "@/config/market-copy";
import type { Db, DbOrTx } from "@/db";
import { agentRuns, apiKeys, trustProfiles, events, exchangeIntros, exchangePosts, marketAgentHits, marketAgents, marketTenders, memberships, organizations, partners, user } from "@/db/schema";
import { MIN_FIT, type Door, fitOf, pickLang, questionsFor, words } from "@/lib/exchange-rules";
import { type TenderSource, tendersFromEnv } from "@/providers/tenders";
import type { Actor } from "./actor";
import { type AgentAuth, createApiKey } from "./api-keys";
import { getCatalog } from "./catalog";
import { AppError, notFound } from "./errors";
import { audit, emit } from "./events";
import { type Viewer, answerIntro, listAreas, postFromPartner, postFromPortal } from "./exchange";


/*
 * Marketplace (Javad 2026-12-25, design https://claude.ai/artifact/FLxuVkdy1FgbaAxLLFtPSj): the Persona Marketplace
 * becomes one market with four lists.
 *  - Demand / Supply: the two-door posts a company chose to show (`listed`), WITHOUT its name or contact; plus public
 *    tenders (TED) as real demand with their official link. No invented listings.
 *  - Companies: the Persona listings that existed before (src/server/marketplace.ts).
 *  - Agents: agents companies switched on and chose to show, named only by trade and country.
 * "Interested" on a post opens the existing double opt-in match with the interested side's yes; names and contact
 * only after the other side's yes too. A company's own agent (stage 2) watches the market for its mission and may say
 * "interested" by itself within a daily cap. An outside agent (stage 3) uses the company's own key (scope market:act):
 * it can read without a key, and say "interested" or post only for the company that made the key; the other side sees
 * that company's trust level. Prices, commitments and contracts are never made by an agent: they wait for a person.
 */

const langOf = (l: string) => (["en", "it", "de", "fa"].includes(l.slice(0, 2)) ? l.slice(0, 2) : "en");
const whoOf = (v: Viewer) => (v.orgId ? `org:${v.orgId}` : `partner:${v.partnerId}`);
const ownsPost = (p: { orgId: string | null; partnerId: string | null }, v: Viewer) => Boolean((v.orgId && p.orgId === v.orgId) || (v.partnerId && p.partnerId === v.partnerId));
const viewerCond = (v: Viewer, t: { orgId: typeof marketAgents.orgId; partnerId: typeof marketAgents.partnerId }) => (v.orgId ? eq(t.orgId, v.orgId) : eq(t.partnerId, v.partnerId!));

/* ───────────── Public lists (no names, no contact) ───────────── */

/** Trust level of companies that made their badge public (suppliers stay white-label: never in public, src/server/trust.ts). */
async function publicLevels(db: DbOrTx, orgIds: string[]) {
  const ids = [...new Set(orgIds)];
  const out = new Map<string, "basic" | "verified">();
  if (!ids.length) return out;
  for (const r of await db.select({ orgId: trustProfiles.orgId, level: trustProfiles.level }).from(trustProfiles).where(and(inArray(trustProfiles.orgId, ids), eq(trustProfiles.public, true))))
    if (r.orgId && (r.level === "basic" || r.level === "verified")) out.set(r.orgId, r.level);
  return out;
}


export type MarketCard = {
  id: string;
  kind: Door;
  title: string;
  area: string;
  areaName: string;
  country: string | null;
  details: { label: string; value: string }[];
  since: string;
  until: string;
  /** trust level of the company behind it, when it chose to show its badge (never its name) */
  trust: "basic" | "verified" | null;
};

export type TenderCard = { id: string; title: string; buyer: string; country: string; areaName: string | null; url: string; source: string; publishedAt: string | null; deadline: string | null };

const listQuery = z.object({
  kind: z.enum(["need", "offer"]),
  area: z.string().regex(/^[a-z0-9-]+$/).max(40).optional(),
  country: z.string().length(2).optional(),
  q: z.string().trim().max(120).optional(),
  lang: z.string().min(2).max(5).default("en"),
  limit: z.coerce.number().int().min(1).max(100).default(60),
});

/** Open posts companies chose to show, newest first. Demo posts never show in public. */
export async function marketList(db: DbOrTx, raw: unknown): Promise<MarketCard[]> {
  const v = listQuery.parse(raw);
  const lang = langOf(v.lang);
  const conds = [eq(exchangePosts.kind, v.kind), eq(exchangePosts.status, "open"), eq(exchangePosts.listed, true), eq(exchangePosts.demo, false)];
  if (v.area) conds.push(eq(exchangePosts.area, v.area));
  if (v.country) conds.push(eq(exchangePosts.country, v.country.toUpperCase()));
  const rows = await db.select().from(exchangePosts).where(and(...conds)).orderBy(desc(exchangePosts.createdAt)).limit(200);
  const areas = await listAreas(db);
  const levels = await publicLevels(db, rows.flatMap((r) => (r.orgId ? [r.orgId] : [])));
  const cards = rows.map((r) => {
    const area = areas.find((a) => a.slug === r.area);
    const qs = questionsFor(area, r.kind as Door);
    return {
      id: r.id,
      kind: r.kind as Door,
      title: r.title,
      area: r.area,
      areaName: pickLang(area?.name, lang),
      country: r.country,
      details: Object.entries(r.details)
        .map(([key, value]) => ({ label: pickLang(qs.find((q) => q.key === key)?.label, lang).replace(/([?؟]).*$/s, "").trim(), value }))
        .filter((d) => d.label && d.value),
      since: r.createdAt.toISOString(),
      until: r.expiresAt.toISOString(),
      trust: (r.orgId && levels.get(r.orgId)) || null,
    };
  });
  if (!v.q) return cards.slice(0, v.limit);
  const q = words(v.q);
  return cards.filter((c) => [...words(`${c.title} ${c.areaName} ${c.details.map((d) => d.value).join(" ")}`)].some((w) => q.has(w) || [...q].some((x) => w.startsWith(x)))).slice(0, v.limit);
}

/** Open public tenders (shown with Demand, labelled with their source). */
export async function marketTenderList(db: DbOrTx, opts: { country?: string; area?: string; q?: string; lang?: string; limit?: number } = {}): Promise<TenderCard[]> {
  const conds = [eq(marketTenders.status, "open")];
  if (opts.country) conds.push(eq(marketTenders.country, opts.country.toUpperCase()));
  if (opts.area) conds.push(eq(marketTenders.area, opts.area));
  const rows = await db.select().from(marketTenders).where(and(...conds)).orderBy(desc(marketTenders.publishedAt)).limit(200);
  const areas = await listAreas(db);
  const lang = langOf(opts.lang ?? "en");
  const q = opts.q ? words(opts.q) : null;
  return rows
    .filter((r) => !q || [...words(`${r.title} ${r.buyer}`)].some((w) => q.has(w) || [...q].some((x) => w.startsWith(x))))
    .slice(0, opts.limit ?? 40)
    .map((r) => ({ id: r.id, title: r.title, buyer: r.buyer, country: r.country, areaName: r.area ? pickLang(areas.find((a) => a.slug === r.area)?.name, lang) || null : null, url: r.url, source: r.source, publishedAt: r.publishedAt?.toISOString() ?? null, deadline: r.deadline?.toISOString() ?? null }));
}

export type AgentCard = { id: string; kind: "own" | "outside"; mission: "find" | "sell"; brief: string; areaName: string | null; countries: string[]; trade: string | null; country: string | null; trust: "basic" | "verified" | null; since: string };

/** Agents companies switched on and chose to show: mission and scope, the company only by trade and country. */
export async function publicAgents(db: Db, lang = "en"): Promise<AgentCard[]> {
  const rows = await db
    .select({ a: marketAgents, orgCountry: organizations.country, orgIndustry: organizations.industry, partnerCountry: partners.country })
    .from(marketAgents)
    .leftJoin(organizations, eq(organizations.id, marketAgents.orgId))
    .leftJoin(partners, eq(partners.id, marketAgents.partnerId))
    .where(and(eq(marketAgents.public, true), eq(marketAgents.status, "active"), eq(marketAgents.demo, false)))
    .orderBy(desc(marketAgents.createdAt))
    .limit(100);
  const areas = await listAreas(db);
  const cat = await getCatalog(db).catch(() => null);
  const l = langOf(lang);
  const levels = await publicLevels(db, rows.flatMap((r) => (r.a.orgId ? [r.a.orgId] : [])));
  return rows.map(({ a, orgCountry, orgIndustry, partnerCountry }) => {
    const ind = orgIndustry && orgIndustry !== "other" ? cat?.industries.find((i) => i.slug === orgIndustry) : undefined;
    return {
      id: a.id,
      kind: a.kind as "own" | "outside",
      mission: a.mission as "find" | "sell",
      brief: a.brief.slice(0, 200),
      areaName: a.area ? pickLang(areas.find((x) => x.slug === a.area)?.name, l) || null : null,
      countries: a.countries,
      trade: ind ? pickLang(ind.name as Record<string, string>, l) : null,
      country: orgCountry ?? partnerCountry ?? null,
      trust: (a.orgId && levels.get(a.orgId)) || null,
      since: a.createdAt.toISOString(),
    };
  });
}

/** Numbers on the marketplace page (real only). */
export async function marketCounts(db: DbOrTx) {
  const open = and(eq(exchangePosts.status, "open"), eq(exchangePosts.listed, true), eq(exchangePosts.demo, false));
  const [need] = await db.select({ n: count() }).from(exchangePosts).where(and(open, eq(exchangePosts.kind, "need")));
  const [offer] = await db.select({ n: count() }).from(exchangePosts).where(and(open, eq(exchangePosts.kind, "offer")));
  const [tenders] = await db.select({ n: count() }).from(marketTenders).where(eq(marketTenders.status, "open"));
  const [agents] = await db.select({ n: count() }).from(marketAgents).where(and(eq(marketAgents.public, true), eq(marketAgents.status, "active"), eq(marketAgents.demo, false)));
  return { demand: need.n, supply: offer.n, tenders: tenders.n, agents: agents.n };
}

/* ───────────── "Interested": opens the double opt-in match ───────────── */

export type Who = { viewer: Viewer; email: string; actor: Actor };

/** The email of the company's owner (an outside agent's key or our agent acts for the company). */
async function companyEmail(db: DbOrTx, v: Viewer) {
  if (v.orgId) {
    const people = await db.select({ email: user.email, role: memberships.role }).from(memberships).innerJoin(user, eq(user.id, memberships.userId)).where(eq(memberships.orgId, v.orgId));
    const p = people.find((x) => x.role === "owner") ?? people[0];
    if (p) return p.email;
  }
  if (v.partnerId) {
    const [p] = await db.select({ email: partners.email }).from(partners).where(eq(partners.id, v.partnerId));
    if (p) return p.email;
  }
  throw new AppError(403, "forbidden", "no company behind this account");
}

async function interestToday(db: DbOrTx, v: Viewer, now: Date) {
  const [r] = await db.select({ n: count() }).from(events).where(and(eq(events.type, "market.interest"), gte(events.createdAt, new Date(now.getTime() - 864e5)), sql`${events.payload}->>'by' = ${whoOf(v)}`));
  return r.n;
}

export const interestInput = z.object({
  post: z.uuid(),
  /** a short line in the company's words (optional): what it can supply or what it needs */
  text: z.string().trim().min(8).max(1000).optional(),
  lang: z.string().min(2).max(5).default("en"),
});

/**
 * The company says "interested" on a post of the other side. Its own open post of the other door in the same area is
 * reused, else a short one is made (not listed, its words or a line from the title). A match is opened with this
 * company's yes; the owner of the post sees it without names and answers. Two yeses connect as before.
 */
export async function expressInterest(db: Db, who: Who, raw: unknown, ctx: { via: "site" | "agent" | "api" | "mcp"; agentId?: string; now?: Date } = { via: "site" }) {
  const v = interestInput.parse(raw);
  const now = ctx.now ?? new Date();
  const [target] = await db.select().from(exchangePosts).where(eq(exchangePosts.id, v.post));
  if (!target || target.status !== "open" || (!target.listed && ctx.via !== "agent")) throw notFound("post");
  if (ownsPost(target, who.viewer)) throw new AppError(409, "own_post", "this is your own post");
  if ((await interestToday(db, who.viewer, now)) >= MARKET.interestPerDay) throw new AppError(429, "rate_limited", "too many today; try again tomorrow");
  const door: Door = target.kind === "need" ? "offer" : "need";
  const mineConds = [eq(exchangePosts.kind, door), eq(exchangePosts.status, "open"), eq(exchangePosts.area, target.area)];
  const ownerCond = who.viewer.orgId ? eq(exchangePosts.orgId, who.viewer.orgId) : eq(exchangePosts.partnerId, who.viewer.partnerId!);
  let [mine] = await db.select().from(exchangePosts).where(and(...mineConds, ownerCond)).orderBy(desc(exchangePosts.createdAt)).limit(1);
  if (!mine) {
    const c = marketCopy(v.lang);
    const text = v.text ?? (door === "offer" ? c.auto.offer : c.auto.need).replace("{title}", target.title);
    const body = { door, area: target.area, text, answers: {}, lang: v.lang, listed: false };
    const made = who.viewer.orgId ? await postFromPortal(db, who.actor, who.viewer.orgId, who.email, body) : await postFromPartner(db, who.actor, who.viewer.partnerId!, body);
    [mine] = await db.select().from(exchangePosts).where(eq(exchangePosts.id, made.postId));
  }
  const [need, offer] = target.kind === "need" ? [target, mine] : [mine, target];
  const f = fitOf(need, offer);
  const introId = await db.transaction(async (tx) => {
    const [row] = await tx.insert(exchangeIntros).values({ needId: need.id, offerId: offer.id, fit: Math.max(f.fit, MIN_FIT), why: ["interest", ...(f.sameArea ? ["area"] : []), ...(f.sameCountry ? ["country"] : []), ...f.shared.map((w) => `word:${w}`)] }).onConflictDoNothing().returning();
    if (row) {
      await emit(tx, who.actor, "exchange.intro_proposed", { type: "exchange_intro", id: row.id }, { needId: need.id, offerId: offer.id, fit: row.fit, needTitle: need.title, offerTitle: offer.title, demo: need.demo, interest: true });
      await audit(tx, who.actor, "exchange.intro_proposed", { type: "exchange_intro", id: row.id }, null, { fit: row.fit, why: row.why });
    }
    let id = row?.id;
    if (!id) {
      // the match already existed (proposed by the matching engine): it now also carries the company's interest
      const [old] = await tx.select({ id: exchangeIntros.id, why: exchangeIntros.why }).from(exchangeIntros).where(and(eq(exchangeIntros.needId, need.id), eq(exchangeIntros.offerId, offer.id)));
      id = old.id;
      if (!old.why.includes("interest")) await tx.update(exchangeIntros).set({ why: ["interest", ...old.why] }).where(eq(exchangeIntros.id, id));
    }
    // no names or free text in events (forwarded to automations)
    await emit(tx, who.actor, "market.interest", { type: "exchange_intro", id }, { by: whoOf(who.viewer), postId: target.id, kind: target.kind, area: target.area, via: ctx.via, agentId: ctx.agentId ?? null, demo: target.demo });
    await audit(tx, who.actor, "market.interest", { type: "exchange_post", id: target.id }, null, { introId: id, via: ctx.via, agentId: ctx.agentId ?? null });
    return id;
  });
  const r = await answerIntro(db, who.actor, who.viewer, introId, true);
  return { introId, status: r.status, myPost: mine.id };
}

/* ───────────── Public tenders (daily job market.tenders) ───────────── */

/** Fetches open tenders for every open area × every country we have a site for; expires old ones. */
export async function syncTenders(db: Db, now = new Date(), source: TenderSource = tendersFromEnv()) {
  const actor: Actor = { type: "system", id: "market.tenders" };
  const expired = await db
    .update(marketTenders)
    .set({ status: "expired" })
    .where(and(eq(marketTenders.status, "open"), or(lt(marketTenders.deadline, now), and(isNull(marketTenders.deadline), lt(marketTenders.publishedAt, new Date(now.getTime() - MARKET.tenderTtlDays * 864e5))))))
    .returning({ id: marketTenders.id });
  if (source.provider === "none") return { added: 0, expired: expired.length, errors: [] as string[] };
  const cat = await getCatalog(db);
  const countries = [...new Set(cat.sites.map((s) => s.country.toUpperCase()))];
  const areas = (await listAreas(db)).filter((a) => a.open && a.keywords.length);
  const since = new Date(now.getTime() - MARKET.tenderLookbackDays * 864e5);
  let added = 0;
  let queries = 0;
  const errors: string[] = [];
  for (const country of countries)
    for (const area of areas) {
      const kw = [...new Set(area.keywords.filter((k) => k.length >= 4 && /^[\p{Script=Latin}\s-]+$/u.test(k)))].sort((a, b) => b.length - a.length).slice(0, MARKET.tenderWords);
      if (!kw.length) continue;
      queries++;
      try {
        for (const t of await source.search({ words: kw, country, since, max: MARKET.tendersPerQuery })) {
          if (t.deadline && t.deadline < now) continue;
          const [row] = await db.insert(marketTenders).values({ source: source.provider, ref: t.ref, title: t.title, buyer: t.buyer, country: t.country, area: area.slug, url: t.url, publishedAt: t.publishedAt, deadline: t.deadline }).onConflictDoNothing().returning({ id: marketTenders.id });
          if (row) added++;
        }
      } catch (e) {
        errors.push(`${country}/${area.slug}: ${(e as Error).message.slice(0, 120)}`);
      }
    }
  // every search failed (source down, host blocked): the job fails, so the job board and ops-watch show it
  if (queries && errors.length === queries) throw new Error(`tenders: all ${queries} searches failed (${errors[0]})`);
  await db.transaction(async (tx) => {
    await emit(tx, actor, "market.tenders_synced", { type: "market_tenders", id: now.toISOString().slice(0, 10) }, { added, expired: expired.length, errors: errors.length, source: source.provider });
  });
  return { added, expired: expired.length, errors };
}

/* ───────────── Stage 2: the company's own agent ───────────── */

export const agentInput = z.object({
  mission: z.enum(["find", "sell"]),
  brief: z.string().trim().min(8).max(500),
  area: z.string().regex(/^[a-z0-9-]+$/).max(40).nullish(),
  countries: z.array(z.string().length(2)).max(10).default([]),
  budget: z.string().trim().max(120).nullish(),
  until: z.iso.date().nullish(),
  authority: z.enum(["notify", "interest"]).default("notify"),
  public: z.boolean().default(false),
  name: z.string().trim().min(2).max(80).optional(),
});

async function demoOf(db: DbOrTx, v: Viewer) {
  if (v.orgId) return (await db.select({ demo: organizations.demo }).from(organizations).where(eq(organizations.id, v.orgId)))[0]?.demo ?? false;
  return (await db.select({ demo: partners.demo }).from(partners).where(eq(partners.id, v.partnerId!)))[0]?.demo ?? false;
}

/** Creates or changes the company's agent (from the short set-up conversation). */
export async function saveAgent(db: Db, actor: Actor, v: Viewer, raw: unknown, id?: string) {
  const p = agentInput.parse(raw);
  const areas = await listAreas(db);
  const area = p.area && areas.some((a) => a.slug === p.area) ? p.area : null;
  const c = marketCopy("en");
  const values = { mission: p.mission, brief: p.brief, area, countries: p.countries.map((x) => x.toUpperCase()), budget: p.budget || null, until: p.until ? new Date(`${p.until}T23:59:59Z`) : null, authority: p.authority, public: p.public, name: p.name ?? (p.mission === "find" ? c.agent.nameFind : c.agent.nameSell) };
  return db.transaction(async (tx) => {
    if (id) {
      const [before] = await tx.select().from(marketAgents).where(and(eq(marketAgents.id, id), viewerCond(v, marketAgents)));
      if (!before || before.kind !== "own") throw notFound("agent");
      const [row] = await tx.update(marketAgents).set({ ...values, status: "active" }).where(eq(marketAgents.id, id)).returning();
      await emit(tx, actor, "market.agent_saved", { type: "market_agent", id }, { mission: row.mission, authority: row.authority, public: row.public, status: row.status, changed: true, demo: row.demo });
      await audit(tx, actor, "market.agent_saved", { type: "market_agent", id }, { brief: before.brief, authority: before.authority, public: before.public }, values);
      return row;
    }
    const [n] = await tx.select({ n: count() }).from(marketAgents).where(and(viewerCond(v, marketAgents), eq(marketAgents.kind, "own"), ne(marketAgents.status, "ended")));
    if (n.n >= MARKET.agentsPerCompany) throw new AppError(409, "too_many", `at most ${MARKET.agentsPerCompany} agents per company`);
    const [row] = await tx.insert(marketAgents).values({ ...values, kind: "own", orgId: v.orgId ?? null, partnerId: v.orgId ? null : v.partnerId, demo: await demoOf(tx, v) }).returning();
    await emit(tx, actor, "market.agent_saved", { type: "market_agent", id: row.id }, { mission: row.mission, authority: row.authority, public: row.public, status: row.status, changed: false, demo: row.demo });
    await audit(tx, actor, "market.agent_saved", { type: "market_agent", id: row.id }, null, values);
    return row;
  });
}

/** Pause, resume or end an agent (own or outside); ending an outside agent revokes its key. */
export async function setAgentStatus(db: Db, actor: Actor, v: Viewer, id: string, status: "active" | "paused" | "ended") {
  return db.transaction(async (tx) => {
    const [a] = await tx.select().from(marketAgents).where(and(eq(marketAgents.id, id), viewerCond(v, marketAgents)));
    if (!a) throw notFound("agent");
    await tx.update(marketAgents).set({ status }).where(eq(marketAgents.id, id));
    if (a.apiKeyId && status !== "active") {
      await tx.update(apiKeys).set({ revokedAt: new Date() }).where(and(eq(apiKeys.id, a.apiKeyId), isNull(apiKeys.revokedAt)));
      await emit(tx, actor, "market.key_revoked", { type: "market_agent", id }, { status, demo: a.demo });
    } else await emit(tx, actor, "market.agent_saved", { type: "market_agent", id }, { mission: a.mission, authority: a.authority, public: a.public, status, changed: true, demo: a.demo });
    await audit(tx, actor, "market.agent_status", { type: "market_agent", id }, { status: a.status }, { status });
    return { ok: true };
  });
}

const pseudoPost = (a: typeof marketAgents.$inferSelect) => ({ area: a.area ?? "", text: a.brief, title: "", country: null, details: {} as Record<string, string> });

/** Runs every active own agent: new posts of the other side (and tenders for a selling agent) that fit its mission. */
export async function runAgents(db: Db, now = new Date()) {
  const agents = await db.select().from(marketAgents).where(and(eq(marketAgents.kind, "own"), eq(marketAgents.status, "active")));
  let hits = 0;
  let interested = 0;
  for (const a of agents) {
    const v: Viewer = a.orgId ? { orgId: a.orgId, partnerId: a.partnerId } : { partnerId: a.partnerId! };
    if (a.until && a.until < now) {
      await setAgentStatus(db, { type: "system", id: "market.agents" }, v, a.id, "ended");
      continue;
    }
    const since = a.lastRunAt ?? new Date(now.getTime() - MARKET.agentLookbackDays * 864e5);
    const kind: Door = a.mission === "find" ? "offer" : "need";
    const posts = await db.select().from(exchangePosts).where(and(eq(exchangePosts.kind, kind), eq(exchangePosts.status, "open"), eq(exchangePosts.listed, true), eq(exchangePosts.demo, a.demo), gte(exchangePosts.createdAt, since)));
    const me = pseudoPost(a);
    const found: { postId?: string; tenderId?: string; fit: number; why: string[] }[] = [];
    for (const p of posts) {
      if (ownsPost(p, v)) continue;
      if (a.countries.length && (!p.country || !a.countries.includes(p.country))) continue;
      const f = a.mission === "find" ? fitOf(me, p) : fitOf(p, me);
      if (f.fit >= MIN_FIT) found.push({ postId: p.id, fit: f.fit, why: [...(f.sameArea ? ["area"] : []), ...f.shared.map((w) => `word:${w}`)] });
    }
    if (a.mission === "sell" && !a.demo) {
      const tconds = [eq(marketTenders.status, "open"), gte(marketTenders.createdAt, since)];
      if (a.countries.length) tconds.push(inArray(marketTenders.country, a.countries));
      const brief = words(a.brief);
      for (const t of await db.select().from(marketTenders).where(and(...tconds))) {
        const shared = [...words(t.title)].filter((w) => brief.has(w));
        const fit = Math.min(100, Math.min(60, shared.length * 20) + (a.area && t.area === a.area ? 30 : 0));
        if (fit >= MARKET.minTenderFit && shared.length) found.push({ tenderId: t.id, fit, why: ["tender", ...(a.area && t.area === a.area ? ["area"] : []), ...shared.slice(0, 5).map((w) => `word:${w}`)] });
      }
    }
    found.sort((x, y) => y.fit - x.fit);
    let made = 0;
    const newPostHits: { id: string; postId: string }[] = [];
    for (const h of found.slice(0, MARKET.hitsPerRun)) {
      const [row] = await db.insert(marketAgentHits).values({ agentId: a.id, postId: h.postId ?? null, tenderId: h.tenderId ?? null, fit: h.fit, why: h.why }).onConflictDoNothing().returning({ id: marketAgentHits.id });
      if (!row) continue;
      made++;
      if (h.postId) newPostHits.push({ id: row.id, postId: h.postId });
    }
    if (a.authority === "interest" && newPostHits.length) {
      const [today] = await db.select({ n: count() }).from(events).where(and(eq(events.type, "market.interest"), gte(events.createdAt, new Date(now.getTime() - 864e5)), sql`${events.payload}->>'agentId' = ${a.id}`));
      let left = MARKET.autoInterestPerDay - today.n;
      for (const h of newPostHits) {
        if (left <= 0) break;
        try {
          const r = await expressInterest(db, { viewer: v, email: await companyEmail(db, v), actor: { type: "system", id: `market-agent:${a.id.slice(0, 8)}` } }, { post: h.postId, lang: "en" }, { via: "agent", agentId: a.id, now });
          await db.update(marketAgentHits).set({ status: "interested", introId: r.introId }).where(eq(marketAgentHits.id, h.id));
          interested++;
          left--;
        } catch {
          // a cap or a post that closed meanwhile: the hit stays for the company to decide
        }
      }
    }
    await db.update(marketAgents).set({ lastRunAt: now }).where(eq(marketAgents.id, a.id));
    hits += made;
    // one email a day at most per agent (the menu count shows new results at once): "found" = results still waiting
    const [told] = await db.select({ n: count() }).from(events).where(and(eq(events.type, "market.agent_found"), eq(events.subjectId, a.id), gte(events.createdAt, new Date(now.getTime() - 20 * 36e5))));
    const [waiting] = await db.select({ n: count() }).from(marketAgentHits).where(and(eq(marketAgentHits.agentId, a.id), eq(marketAgentHits.status, "new")));
    if ((made || waiting.n) && !told.n && waiting.n)
      await db.transaction(async (tx) => {
        await emit(tx, { type: "system", id: "market.agents" }, "market.agent_found", { type: "market_agent", id: a.id }, { found: waiting.n, name: a.name, orgId: a.orgId, partnerId: a.partnerId, demo: a.demo });
      });
  }
  return { agents: agents.length, hits, interested };
}

/** The company's agents with what each found (newest first); posts shown without names, tenders with their source. */
export async function myAgents(db: DbOrTx, v: Viewer, lang = "en") {
  const agents = await db.select().from(marketAgents).where(and(viewerCond(v, marketAgents), ne(marketAgents.status, "ended"))).orderBy(asc(marketAgents.kind), desc(marketAgents.createdAt));
  const ids = agents.map((a) => a.id);
  const hits = ids.length ? await db.select().from(marketAgentHits).where(inArray(marketAgentHits.agentId, ids)).orderBy(desc(marketAgentHits.createdAt)).limit(100) : [];
  const postIds = hits.flatMap((h) => (h.postId ? [h.postId] : []));
  const tenderIds = hits.flatMap((h) => (h.tenderId ? [h.tenderId] : []));
  const posts = postIds.length ? await db.select().from(exchangePosts).where(inArray(exchangePosts.id, postIds)) : [];
  const tenders = tenderIds.length ? await db.select().from(marketTenders).where(inArray(marketTenders.id, tenderIds)) : [];
  const keyIds = agents.flatMap((a) => (a.apiKeyId ? [a.apiKeyId] : []));
  const keys = keyIds.length ? await db.select({ id: apiKeys.id, prefix: apiKeys.prefix, lastUsedAt: apiKeys.lastUsedAt, revokedAt: apiKeys.revokedAt }).from(apiKeys).where(inArray(apiKeys.id, keyIds)) : [];
  const areas = await listAreas(db);
  const l = langOf(lang);
  const areaName = (s: string | null) => (s ? pickLang(areas.find((a) => a.slug === s)?.name, l) : null);
  return {
    agents: agents.map((a) => {
      const k = keys.find((x) => x.id === a.apiKeyId);
      return { id: a.id, kind: a.kind as "own" | "outside", name: a.name, mission: a.mission as "find" | "sell", brief: a.brief, area: a.area, areaName: areaName(a.area), countries: a.countries, budget: a.budget, until: a.until?.toISOString().slice(0, 10) ?? null, authority: a.authority as "notify" | "interest", public: a.public, status: a.status, lastRunAt: a.lastRunAt?.toISOString() ?? null, key: k ? { prefix: k.prefix, lastUsedAt: k.lastUsedAt?.toISOString() ?? null, revoked: Boolean(k.revokedAt) } : null };
    }),
    hits: hits.flatMap((h) => {
      const p = h.postId ? posts.find((x) => x.id === h.postId) : undefined;
      const t = h.tenderId ? tenders.find((x) => x.id === h.tenderId) : undefined;
      if (!p && !t) return [];
      return [{ id: h.id, agentId: h.agentId, fit: h.fit, why: h.why, status: h.status, at: h.createdAt.toISOString(), post: p ? { id: p.id, kind: p.kind as Door, title: p.title, areaName: areaName(p.area), country: p.country, open: p.status === "open" } : null, tender: t ? { title: t.title, buyer: t.buyer, country: t.country, url: t.url, deadline: t.deadline?.toISOString() ?? null } : null }];
    }),
  };
}

/** The company acts on a hit: "interested" (opens the match) or drop it. */
export async function decideHit(db: Db, who: Who, hitId: string, action: "interest" | "drop", lang = "en") {
  const [h] = await db.select({ h: marketAgentHits, a: marketAgents }).from(marketAgentHits).innerJoin(marketAgents, eq(marketAgents.id, marketAgentHits.agentId)).where(eq(marketAgentHits.id, hitId));
  if (!h || !(who.viewer.orgId ? h.a.orgId === who.viewer.orgId : h.a.partnerId === who.viewer.partnerId)) throw notFound("result");
  if (action === "drop" || !h.h.postId) {
    await db.update(marketAgentHits).set({ status: "dropped" }).where(eq(marketAgentHits.id, hitId));
    return { status: "dropped" };
  }
  const r = await expressInterest(db, who, { post: h.h.postId, lang }, { via: "agent", agentId: h.a.id });
  await db.update(marketAgentHits).set({ status: "interested", introId: r.introId }).where(eq(marketAgentHits.id, hitId));
  return { status: "interested", introId: r.introId };
}

/** Results nobody looked at (menu count). */
export async function newHits(db: DbOrTx, v: Viewer) {
  const [r] = await db.select({ n: count() }).from(marketAgentHits).innerJoin(marketAgents, eq(marketAgents.id, marketAgentHits.agentId)).where(and(viewerCond(v, marketAgents), eq(marketAgentHits.status, "new"), ne(marketAgents.status, "ended")));
  return r.n;
}

/* ───────────── Stage 3: the company's outside agent (its own key) ───────────── */

export const keyInput = z.object({ name: z.string().trim().min(2).max(80), mission: z.enum(["find", "sell"]).default("find"), brief: z.string().trim().max(500).default(""), public: z.boolean().default(false) });

/** The company connects its own outside agent: a key that works only for this company (shown once). */
export async function createAgentKey(db: Db, actor: Actor, v: Viewer, raw: unknown) {
  const p = keyInput.parse(raw);
  const [n] = await db.select({ n: count() }).from(marketAgents).where(and(viewerCond(v, marketAgents), eq(marketAgents.kind, "outside"), eq(marketAgents.status, "active")));
  if (n.n >= MARKET.keysPerCompany) throw new AppError(409, "too_many", `at most ${MARKET.keysPerCompany} connected agents`);
  const k = await createApiKey(db, { name: `market:${p.name}`.slice(0, 100), scopes: ["market:act"], orgId: v.orgId ?? undefined, partnerId: v.orgId ? undefined : (v.partnerId ?? undefined) });
  const row = await db.transaction(async (tx) => {
    const [a] = await tx.insert(marketAgents).values({ kind: "outside", name: p.name, mission: p.mission, brief: p.brief || p.name, orgId: v.orgId ?? null, partnerId: v.orgId ? null : v.partnerId, public: p.public, apiKeyId: k.id, demo: await demoOf(tx, v) }).returning();
    await emit(tx, actor, "market.key_created", { type: "market_agent", id: a.id }, { public: a.public, demo: a.demo });
    await audit(tx, actor, "market.key_created", { type: "market_agent", id: a.id }, null, { name: p.name, prefix: k.key.slice(0, 10) });
    return a;
  });
  return { agentId: row.id, key: k.key };
}

/** Who a market key acts for; daily cap on writes; every call logged (agent "market-agent-api"). */
export async function keyWho(db: Db, auth: AgentAuth, action: string, now = new Date()): Promise<Who> {
  const viewer: Viewer | null = auth.orgId ? { orgId: auth.orgId, partnerId: auth.partnerId } : auth.partnerId ? { partnerId: auth.partnerId } : null;
  if (!viewer) throw new AppError(403, "forbidden", "this key is not a company's marketplace key");
  const [agent] = await db.select().from(marketAgents).where(eq(marketAgents.apiKeyId, auth.actor.apiKeyId!));
  if (agent && agent.status !== "active") throw new AppError(403, "forbidden", "this agent is paused by its company");
  const [r] = await db.select({ n: count() }).from(agentRuns).where(and(eq(agentRuns.agent, "market-agent-api"), eq(agentRuns.apiKeyId, auth.actor.apiKeyId!), gte(agentRuns.createdAt, new Date(now.getTime() - 864e5))));
  if (r.n >= MARKET.keyWritesPerDay) throw new AppError(429, "rate_limited", "this key's daily limit is reached");
  await db.insert(agentRuns).values({ agent: "market-agent-api", apiKeyId: auth.actor.apiKeyId!, action, ok: true, costEur: "0", meta: { agentId: agent?.id ?? null } });
  return { viewer, email: await companyEmail(db, viewer), actor: auth.actor };
}

export const agentPostInput = z.object({
  door: z.enum(["need", "offer"]),
  text: z.string().trim().min(8).max(2000),
  area: z.string().regex(/^[a-z0-9-]+$/).max(40),
  answers: z.record(z.string(), z.string().max(300)).default({}),
  title: z.string().trim().min(3).max(120).optional(),
  lang: z.string().min(2).max(5).default("en"),
  listed: z.boolean().default(true),
});

/** An outside agent posts a need or an offer for its company (same path as the company's own dashboard). */
export async function postFromAgent(db: Db, who: Who, raw: unknown) {
  const v = agentPostInput.parse(raw);
  const r = who.viewer.orgId ? await postFromPortal(db, who.actor, who.viewer.orgId, who.email, v) : await postFromPartner(db, who.actor, who.viewer.partnerId!, v);
  return { postId: r.postId, matches: r.intros };
}

/* ───────────── Cockpit ───────────── */

export async function marketBoard(db: DbOrTx) {
  const counts = await marketCounts(db);
  const agents = await db
    .select({ a: marketAgents, org: organizations.name, partner: partners.name })
    .from(marketAgents)
    .leftJoin(organizations, eq(organizations.id, marketAgents.orgId))
    .leftJoin(partners, eq(partners.id, marketAgents.partnerId))
    .orderBy(desc(marketAgents.createdAt))
    .limit(100);
  const [hits] = await db.select({ n: count() }).from(marketAgentHits);
  const [interest] = await db.select({ n: count() }).from(events).where(and(eq(events.type, "market.interest"), gte(events.createdAt, new Date(Date.now() - 30 * 864e5))));
  const tenders = await db.select().from(marketTenders).orderBy(desc(marketTenders.createdAt)).limit(30);
  return { counts, agents, hits: hits.n, interest30d: interest.n, tenders };
}

/** KPI for Cockpit › Systems. */
export async function marketKpi(db: DbOrTx, now = new Date()) {
  const [i] = await db.select({ n: count() }).from(events).where(and(eq(events.type, "market.interest"), gte(events.createdAt, new Date(now.getTime() - 30 * 864e5)), sql`coalesce((${events.payload}->>'demo')::boolean, false) = false`));
  const [a] = await db.select({ n: count() }).from(marketAgents).where(and(eq(marketAgents.status, "active"), eq(marketAgents.demo, false)));
  return { interest30d: i.n, activeAgents: a.n };
}
