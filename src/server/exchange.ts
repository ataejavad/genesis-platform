import { createHash, createHmac } from "node:crypto";
import { and, asc, count, desc, eq, gte, inArray, isNull, lt, ne, or, sql } from "drizzle-orm";
import { z } from "zod";
import { LOCALES } from "@/config/locales";
import type { Db, DbOrTx } from "@/db";
import { events, exchangeAreas, exchangeIntros, exchangePosts, missions, organizations, partnerServices, partners, personaFacts, user } from "@/db/schema";
import { skillLabel } from "./partner-rules";
import { getCatalog } from "./catalog";
import { addFact } from "./persona";
import { type AreaRow, type Door, MIN_FIT, type Profile, applyProfile, cleanAnswers, detectArea, fitOf, nextQuestion, pickChips, pickLang, titleOf } from "@/lib/exchange-rules";
import type { Actor } from "./actor";
import { isDemo } from "./demo";
import { AppError, notFound } from "./errors";
import { audit, emit } from "./events";
import { applyPartner } from "./partners";
import { ingest } from "./persona-intake";
import { createCustomer } from "./portal";
import { inviteSuppliers, startMission } from "./rooms";

/*
 * Two doors (Javad 2026-12-25): "I have something to offer" / "I need something", on the home page and in both
 * dashboards. Research first (business-plan/research/two-door-chat-2026-12-25.html): winners turn a conversation into a
 * card the company confirms, never contact anyone without a yes, keep contacts inside, and charge for deals, not leads.
 *
 *  1. intake: the chat asks the area's own questions (data rows), one at a time with ready answers → a card
 *  2. post: a guest gets a free company account at the moment of value (invite email sets the password); an offer also
 *     becomes a supplier application (our check before it can be put in front of a buyer)
 *  3. match inside the platform: up to 3 posts of the other door, each with its reasons; a need from a customer also
 *     runs as a mission (suppliers that fit invited into a request room; outside sourcing is the matching engine's job,
 *     only in areas with outside_search on)
 *  4. double opt-in: both sides see the other without names and say yes or no; two yeses connect them (the supplier is
 *     invited into the need's request room: translation, hidden contacts and our filter are already there)
 *  5. every post asks "still needed?" before it expires after 30 days (no stale requests, the Bark complaint)
 * Step one is B2B (Javad 2026-12-25); audience is a column, so B2C and other areas later are rows, not code.
 */

export const POST_DAYS = 30;
export const POSTS_PER_HOUR = Number(process.env.EXCHANGE_POSTS_PER_HOUR ?? 5);
export const INTRO_DAYS = 14;
export const EXCHANGE_WATCH = { unmatchedHours: 48, waitingYesHours: 72, byHandHours: 24 };
const AUDIENCE = "b2b";
const LANGS = ["en", "it", "de", "fa"] as const;
const LOCALE_KEYS = Object.keys(LOCALES) as [string, ...string[]];

const appUrl = () => (process.env.APP_URL ?? process.env.BETTER_AUTH_URL ?? "http://localhost:3000").replace(/\/$/, "");
const secret = () => process.env.BETTER_AUTH_SECRET ?? "dev-secret";
const langOf = (l: string) => ((LANGS as readonly string[]).includes(l.slice(0, 2)) ? l.slice(0, 2) : "en");

/* ───────────── Areas ───────────── */

export async function listAreas(db: DbOrTx, audience = AUDIENCE): Promise<(AreaRow & { outsideSearch: boolean; skill: string | null; audience: string })[]> {
  return db.select().from(exchangeAreas).where(eq(exchangeAreas.audience, audience)).orderBy(asc(exchangeAreas.sort));
}

export const areaPatch = z.object({
  open: z.boolean().optional(),
  outsideSearch: z.boolean().optional(),
  name: z.record(z.string(), z.string().max(120)).optional(),
  keywords: z.array(z.string().trim().min(2).max(60)).max(200).optional(),
  questions: z
    .array(z.object({ key: z.string().regex(/^[a-z0-9_]+$/).max(30), door: z.enum(["need", "offer", "both"]), label: z.record(z.string(), z.string().min(2).max(200)), chips: z.record(z.string(), z.array(z.string().min(1).max(60)).max(6)).optional() }))
    .max(20)
    .optional(),
});

/** Cockpit › Two doors: open/close an area, switch outside search, edit its questions and words. */
export async function saveArea(db: Db, actor: Actor, slug: string, raw: unknown) {
  const v = areaPatch.parse(raw);
  return db.transaction(async (tx) => {
    const [before] = await tx.select().from(exchangeAreas).where(eq(exchangeAreas.slug, slug));
    if (!before) throw notFound("area");
    const [row] = await tx.update(exchangeAreas).set(v).where(eq(exchangeAreas.slug, slug)).returning();
    await audit(tx, actor, "exchange.area_saved", { type: "exchange_area", id: slug }, { open: before.open, outsideSearch: before.outsideSearch }, v);
    return row;
  });
}

/* ───────────── 1. Intake: the area's questions, one at a time ───────────── */

export const turnInput = z.object({
  door: z.enum(["need", "offer"]),
  text: z.string().trim().min(3).max(2000),
  area: z.string().regex(/^[a-z0-9-]+$/).max(40).optional(),
  answers: z.record(z.string(), z.string().max(300)).default({}),
  lang: z.string().min(2).max(5).default("en"),
});

export type Turn = {
  area: string;
  areaName: string;
  areas: { slug: string; name: string }[];
  closed: boolean;
  next: { key: string; label: string; chips: string[]; index: number; total: number } | null;
  card: { title: string; details: { key: string; label: string; value: string; fromProfile: boolean }[] } | null;
  /** answers taken from the company's Persona (sent back with the post; the company may change them on the card) */
  prefilled: Record<string, string>;
  /** what the chat already knows about the company, shown once ("From your profile: Italy · metalworking") */
  profile: string[];
};

const countryName = (cc: string, lang: string) => {
  try {
    return new Intl.DisplayNames([lang], { type: "region" }).of(cc) ?? cc;
  } catch {
    return cc;
  }
};

/**
 * Context from the company's Persona (Javad 2026-12-25): a signed-in company is not asked again what its Persona
 * knows (country, industry, what it offers, to whom). Active facts only; nothing leaves the company's own account.
 */
export async function profileFor(db: Db, v: Viewer | null, lang: string): Promise<Profile | null> {
  if (!v) return null;
  const l = langOf(lang);
  if (v.orgId) {
    const [org] = await db.select().from(organizations).where(eq(organizations.id, v.orgId));
    if (!org) return null;
    const facts = await db.select({ kind: personaFacts.kind, title: personaFacts.title }).from(personaFacts).where(and(eq(personaFacts.orgId, v.orgId), eq(personaFacts.status, "active"), inArray(personaFacts.kind, ["offer", "customer_type"]))).orderBy(desc(personaFacts.createdAt)).limit(12);
    const ind = org.industry && org.industry !== "other" ? (await getCatalog(db).catch(() => null))?.industries.find((i) => i.slug === org.industry) : undefined;
    const industry = ind ? pickLang(ind.name as Record<string, string>, l) : "";
    const offers = facts.filter((f) => f.kind === "offer").slice(0, 3).map((f) => f.title).join(", ");
    const customers = facts.filter((f) => f.kind === "customer_type").slice(0, 3).map((f) => f.title).join(", ");
    const country = org.country ? countryName(org.country, l) : "";
    return { values: { ...(country && { country }), ...(industry && { industry }), ...(offers && { offers }), ...(customers && { customers }) }, line: [country, industry, offers].filter(Boolean) };
  }
  const [p] = await db.select().from(partners).where(eq(partners.id, v.partnerId!));
  if (!p) return null;
  const services = await db.select({ title: partnerServices.title }).from(partnerServices).where(and(eq(partnerServices.partnerId, p.id), eq(partnerServices.active, true))).limit(3);
  const country = countryName(p.country, l);
  const offers = (services.length ? services.map((s) => s.title) : p.skills.map((s) => skillLabel(s, l))).slice(0, 3).join(", ");
  return { values: { country, ...(offers && { offers }) }, line: [country, offers].filter(Boolean) };
}

/** One step of the conversation. Stateless: the page keeps the answers; nothing is stored before the company confirms. */
export async function intakeTurn(db: DbOrTx, raw: unknown, profile?: Profile | null): Promise<Turn> {
  const v = turnInput.parse(raw);
  const lang = langOf(v.lang);
  const areas = await listAreas(db);
  const slug = v.area && areas.some((a) => a.slug === v.area) ? v.area : detectArea(v.text, areas);
  const area = areas.find((a) => a.slug === slug);
  const { answers, filled } = applyProfile(area, v.door, v.answers, profile);
  const n = nextQuestion(area, v.door, answers);
  const details = cleanAnswers(area, v.door, answers);
  const label = (key: string) => pickLang(area?.questions.find((q) => q.key === key && (q.door === v.door || q.door === "both"))?.label, lang);
  return {
    area: slug,
    areaName: pickLang(area?.name, lang),
    areas: areas.filter((a) => a.open).map((a) => ({ slug: a.slug, name: pickLang(a.name, lang) })),
    closed: area ? !area.open : false,
    next: n ? { key: n.q.key, label: pickLang(n.q.label, lang), chips: pickChips(n.q.chips, lang), index: n.index, total: n.total } : null,
    card: n ? null : { title: titleOf(v.text), details: Object.entries(details).map(([key, value]) => ({ key, value, label: label(key).replace(/([?؟]).*$/s, "$1"), fromProfile: filled.includes(key) })) },
    prefilled: Object.fromEntries(filled.map((k) => [k, answers[k]])),
    profile: profile?.line ?? [],
  };
}

/* ───────────── 2. Post ───────────── */

const postBody = {
  door: z.enum(["need", "offer"]),
  text: z.string().trim().min(8).max(2000),
  area: z.string().regex(/^[a-z0-9-]+$/).max(40),
  answers: z.record(z.string(), z.string().max(300)).default({}),
  title: z.string().trim().min(3).max(120).optional(),
  /** the company ticked "also keep it in my Persona" (private fact; signed-in companies) */
  toPersona: z.boolean().optional(),
  /** shown in the public marketplace without the company's name (ticked by default on the card; the company can untick) */
  listed: z.boolean().default(true),
};
export const postInput = z.object({ ...postBody, lang: z.string().min(2).max(5).default("en") });

export const sitePostInput = z.object({
  ...postBody,
  locale: z.enum(LOCALE_KEYS).default("en-gb"),
  company: z.string().trim().min(2).max(120),
  email: z.email().max(200),
  website: z.string().trim().max(300).optional().default(""),
  country: z.string().length(2).optional(),
  consent: z.literal(true),
  consentText: z.string().min(10).max(1000),
  phone: z.string().max(0).optional(), // honeypot
});

export type Owner = { orgId: string | null; partnerId: string | null; country: string | null; demo: boolean };

async function areaOrThrow(db: DbOrTx, slug: string) {
  const [a] = await db.select().from(exchangeAreas).where(eq(exchangeAreas.slug, slug));
  if (!a) throw new AppError(400, "invalid_area", "unknown area");
  if (!a.open) throw new AppError(409, "area_closed", "we do not cover this area yet; it is logged as demand");
  return a;
}

/** Saves the post (one transaction with its event), then starts the mission for a customer's need and matches it. */
export async function createPost(db: Db, actor: Actor, owner: Owner, v: z.input<typeof postInput>, source: "site" | "portal" | "partner" | "market", now = new Date()) {
  const area = await areaOrThrow(db, v.area);
  const details = cleanAnswers(area, v.door, v.answers ?? {});
  const title = v.title ?? titleOf(v.text);
  const post = await db.transaction(async (tx) => {
    const [row] = await tx
      .insert(exchangePosts)
      .values({ kind: v.door, area: area.slug, audience: area.audience, orgId: owner.orgId, partnerId: owner.partnerId, title, text: v.text, details, country: owner.country, lang: langOf(v.lang ?? "en"), source, listed: v.listed ?? true, demo: owner.demo, expiresAt: new Date(now.getTime() + POST_DAYS * 864e5) })
      .returning();
    await emit(tx, actor, "exchange.posted", { type: "exchange_post", id: row.id }, { kind: row.kind, area: row.area, title, country: row.country, source, orgId: row.orgId, partnerId: row.partnerId, demo: row.demo });
    await audit(tx, actor, "exchange.posted", { type: "exchange_post", id: row.id }, null, { kind: row.kind, area: row.area, title, details });
    return row;
  });
  // a customer's need also runs as a mission: suppliers that fit are invited into one request room
  if (post.kind === "need" && post.orgId) {
    const need = [post.text, ...Object.values(details)].join("\n").slice(0, 2000);
    const m = await startMission(db, actor, post.orgId, { need: need.length >= 8 ? need : `${title} ${need}`, title: title.length >= 3 ? title : undefined }).catch(() => null);
    if (m) await db.update(exchangePosts).set({ missionId: m.id }).where(eq(exchangePosts.id, post.id));
  }
  // the Persona learns from real work (Javad 2026-12-15): what the company offers or needs, private, with its own tick
  if (post.orgId && v.toPersona) await addFact(db, actor, post.orgId, { kind: post.kind === "offer" ? "offer" : "need", area: "profile", title: title.slice(0, 300), detail: v.text.slice(0, 2000), data: { exchangePostId: post.id, area: post.area, ...details }, source: "module:two-doors", basis: "contract" }).catch(() => null);
  const intros = await matchPost(db, post.id);
  return { post, intros };
}

/** An offer needs its supplier record (our check before a buyer sees it): the company's existing one, or an application. */
async function supplierFor(db: Db, name: string, email: string, country: string, lang: string, skill: string | null, pitch: string) {
  const [p] = await db.select({ id: partners.id }).from(partners).where(eq(partners.email, email.toLowerCase()));
  if (p) return p.id;
  const r = await applyPartner(db, { kind: "company", name, email, country, skills: [skill ?? "industry"], pitch: pitch.slice(0, 3000), locale: lang, consent: true });
  return r.id;
}

export const posterOf = (ip: string | null) => createHash("sha256").update(`exchange:${ip ?? "?"}`).digest("hex").slice(0, 16);
export const claimToken = (postId: string) => createHmac("sha256", secret()).update(`exchange-claim:${postId}`).digest("base64url").slice(0, 32);

export type SitePostResult = { status: "posted"; postId: string; intros: number; mission: boolean } | { status: "sent" };

/**
 * A visitor posts from the public site. New email → free company account (+ supplier application for an offer), the
 * invite email sets the password. An email that already has an account gets the same answer and nothing is attached:
 * the post waits, unowned, and the owner gets a link to claim it after signing in (no account discovery, nobody can
 * put words into someone else's account).
 */
export async function postFromSite(db: Db, raw: unknown, ctx: { ip: string | null; now?: Date; fetchImpl?: typeof fetch; resolve?: (h: string) => Promise<string[]> }): Promise<SitePostResult> {
  const p = sitePostInput.safeParse(raw);
  if (!p.success) throw new AppError(400, "invalid", p.error.issues[0]?.message ?? "invalid input");
  const v = p.data;
  const now = ctx.now ?? new Date();
  const who = posterOf(ctx.ip);
  const [recent] = await db.select({ n: count() }).from(events).where(and(eq(events.type, "exchange.posted"), gte(events.createdAt, new Date(now.getTime() - 36e5)), sql`${events.payload}->>'who' = ${who}`));
  if (recent.n >= POSTS_PER_HOUR) throw new AppError(429, "rate_limited", "too many posts this hour");
  const area = await areaOrThrow(db, v.area);
  const { lang, country: localeCountry } = LOCALES[v.locale as keyof typeof LOCALES];
  const country = (v.country ?? localeCountry).toUpperCase();
  const email = v.email.toLowerCase();
  const actor: Actor = { type: "system", id: "two-doors" };
  const demo = isDemo(v.company, email);
  const [existing] = await db.select({ id: user.id }).from(user).where(eq(user.email, email));
  if (existing) {
    const details = cleanAnswers(area, v.door, v.answers);
    await db.transaction(async (tx) => {
      const [row] = await tx
        .insert(exchangePosts)
        .values({ kind: v.door, area: area.slug, audience: area.audience, title: v.title ?? titleOf(v.text), text: v.text, details, country, lang, source: "site", status: "unclaimed", demo, expiresAt: new Date(now.getTime() + 7 * 864e5) })
        .returning();
      await emit(tx, actor, "exchange.posted", { type: "exchange_post", id: row.id }, { who, kind: row.kind, area: row.area, title: row.title, country, source: "site", outcome: "existing_account", userId: existing.id, claim: `${appUrl()}/portal/matches?claim=${row.id}&t=${claimToken(row.id)}`, demo });
      await audit(tx, actor, "exchange.posted", { type: "exchange_post", id: row.id }, null, { outcome: "existing_account", consentText: v.consentText });
    });
    return { status: "sent" };
  }
  const made = await db.transaction(async (tx) => {
    const c = await createCustomer(tx, actor, { name: v.company, country, industry: "other", locale: lang, email, contactName: v.company });
    await audit(tx, actor, "exchange.signed_up", { type: "organization", id: c.org.id }, null, { door: v.door, area: area.slug, consentText: v.consentText, who });
    return c;
  });
  const partnerId = v.door === "offer" ? await supplierFor(db, v.company, email, country, lang, area.skill, [v.text, ...Object.values(v.answers)].join("\n")) : null;
  const r = await createPost(db, actor, { orgId: made.org.id, partnerId, country, demo: made.org.demo }, { ...v, lang }, "site", now);
  await db.update(events).set({ payload: sql`${events.payload} || ${JSON.stringify({ who })}::jsonb` }).where(and(eq(events.type, "exchange.posted"), eq(events.subjectId, r.post.id)));
  // the website builds the company's profile (Persona) right away: suggestions wait at the first login
  if (v.website) await ingest(db, actor, made.org.id, made.userId, { kind: "website", url: v.website }, { lang, fetchImpl: ctx.fetchImpl, resolve: ctx.resolve }).catch(() => null);
  return { status: "posted", postId: r.post.id, intros: r.intros, mission: Boolean(r.post.kind === "need") };
}

/** A signed-in customer posts from its dashboard. An offer gets (or reuses) the company's supplier record. */
export async function postFromPortal(db: Db, actor: Actor, orgId: string, email: string, raw: unknown) {
  const v = postInput.parse(raw);
  const [org] = await db.select().from(organizations).where(eq(organizations.id, orgId));
  if (!org) throw notFound("company");
  const area = await areaOrThrow(db, v.area);
  const partnerId = v.door === "offer" ? await supplierFor(db, org.name, email, org.country ?? "IT", langOf(v.lang), area.skill, [v.text, ...Object.values(v.answers)].join("\n")) : null;
  const r = await createPost(db, actor, { orgId, partnerId, country: org.country, demo: org.demo }, v, "portal");
  return { postId: r.post.id, intros: r.intros, mission: Boolean(r.post.missionId) };
}

/** A supplier posts from its dashboard (an offer, or something it needs itself). */
export async function postFromPartner(db: Db, actor: Actor, partnerId: string, raw: unknown) {
  const v = postInput.parse(raw);
  const [p] = await db.select().from(partners).where(eq(partners.id, partnerId));
  if (!p) throw notFound("supplier");
  const r = await createPost(db, actor, { orgId: null, partnerId, country: p.country, demo: p.demo }, v, "partner");
  return { postId: r.post.id, intros: r.intros, mission: false };
}

/** The owner of an account claims a post made from the site with their email (link in the email). */
export async function claimPost(db: Db, actor: Actor, viewer: Viewer, postId: string, token: string) {
  if (token !== claimToken(postId)) throw new AppError(400, "invalid_link", "this link is not valid");
  const [post] = await db.select().from(exchangePosts).where(eq(exchangePosts.id, postId));
  if (!post) throw notFound("post");
  if (post.status !== "unclaimed") return { postId, intros: 0, already: true };
  const owner = await ownerOf(db, viewer);
  if (!owner.orgId && !owner.partnerId) throw new AppError(403, "forbidden", "no company on this account");
  await db.transaction(async (tx) => {
    await tx.update(exchangePosts).set({ orgId: owner.orgId, partnerId: post.kind === "offer" || !owner.orgId ? owner.partnerId : null, country: owner.country ?? post.country, status: "open", expiresAt: new Date(Date.now() + POST_DAYS * 864e5) }).where(eq(exchangePosts.id, postId));
    await audit(tx, actor, "exchange.claimed", { type: "exchange_post", id: postId }, { status: "unclaimed" }, { status: "open", orgId: owner.orgId, partnerId: owner.partnerId });
  });
  if (post.kind === "need" && owner.orgId) {
    const m = await startMission(db, actor, owner.orgId, { need: post.text, title: post.title.length >= 3 ? post.title : undefined }).catch(() => null);
    if (m) await db.update(exchangePosts).set({ missionId: m.id }).where(eq(exchangePosts.id, postId));
  }
  return { postId, intros: await matchPost(db, postId), already: false };
}

/* ───────────── 3. Match inside the platform ───────────── */

/** Proposes up to 3 posts of the other door that fit (both directions: a new post also finds older ones). */
export async function matchPost(db: Db, postId: string, max = 3) {
  const [post] = await db.select().from(exchangePosts).where(eq(exchangePosts.id, postId));
  if (!post || post.status !== "open") return 0;
  const other = await db
    .select()
    .from(exchangePosts)
    .where(and(eq(exchangePosts.kind, post.kind === "need" ? "offer" : "need"), eq(exchangePosts.status, "open"), eq(exchangePosts.audience, post.audience), eq(exchangePosts.demo, post.demo), ne(exchangePosts.id, post.id)));
  const sameOwner = (o: typeof post) => (post.orgId && o.orgId === post.orgId) || (post.partnerId && o.partnerId === post.partnerId);
  const scored = other
    .filter((o) => !sameOwner(o))
    .map((o) => {
      const [need, offer] = post.kind === "need" ? [post, o] : [o, post];
      return { need, offer, ...fitOf(need, offer) };
    })
    .filter((s) => s.fit >= MIN_FIT)
    .sort((a, b) => b.fit - a.fit)
    .slice(0, max);
  let made = 0;
  for (const s of scored) {
    const why = [...(s.sameArea ? ["area"] : []), ...(s.sameCountry ? ["country"] : []), ...s.shared.map((w) => `word:${w}`)];
    await db.transaction(async (tx) => {
      const [row] = await tx.insert(exchangeIntros).values({ needId: s.need.id, offerId: s.offer.id, fit: s.fit, why }).onConflictDoNothing().returning();
      if (!row) return;
      made++;
      await emit(tx, { type: "system", id: "two-doors" }, "exchange.intro_proposed", { type: "exchange_intro", id: row.id }, { needId: s.need.id, offerId: s.offer.id, fit: s.fit, needTitle: s.need.title, offerTitle: s.offer.title, demo: post.demo });
      await audit(tx, { type: "system", id: "two-doors" }, "exchange.intro_proposed", { type: "exchange_intro", id: row.id }, null, { fit: s.fit, why });
    });
  }
  return made;
}

/* ───────────── 4. Double opt-in ───────────── */

export type Viewer = { orgId: string; partnerId?: string | null } | { partnerId: string; orgId?: null };

async function ownerOf(db: DbOrTx, v: Viewer): Promise<{ orgId: string | null; partnerId: string | null; country: string | null }> {
  if (v.orgId) {
    const [o] = await db.select({ country: organizations.country }).from(organizations).where(eq(organizations.id, v.orgId));
    return { orgId: v.orgId, partnerId: v.partnerId ?? null, country: o?.country ?? null };
  }
  const [p] = await db.select({ country: partners.country }).from(partners).where(eq(partners.id, v.partnerId!));
  return { orgId: null, partnerId: v.partnerId ?? null, country: p?.country ?? null };
}

const owns = (post: { orgId: string | null; partnerId: string | null }, v: Viewer) => Boolean((v.orgId && post.orgId === v.orgId) || (v.partnerId && post.partnerId === v.partnerId));

/** The viewer (owner of the need or the offer) says yes or no. Two yeses connect. */
export async function answerIntro(db: Db, actor: Actor, v: Viewer, introId: string, yes: boolean) {
  const res = await db.transaction(async (tx) => {
    const [i] = await tx.select().from(exchangeIntros).where(eq(exchangeIntros.id, introId)).for("update");
    if (!i) throw notFound("match");
    const [need] = await tx.select().from(exchangePosts).where(eq(exchangePosts.id, i.needId));
    const [offer] = await tx.select().from(exchangePosts).where(eq(exchangePosts.id, i.offerId));
    const side = owns(need, v) ? "need" : owns(offer, v) ? "offer" : null;
    if (!side) throw notFound("match");
    if (i.status !== "proposed") return { status: i.status, side, connect: false };
    const answer = yes ? "yes" : "no";
    const patch = side === "need" ? { needAnswer: answer } : { offerAnswer: answer };
    const needAnswer = side === "need" ? answer : i.needAnswer;
    const offerAnswer = side === "offer" ? answer : i.offerAnswer;
    const status = !yes ? "declined" : needAnswer === "yes" && offerAnswer === "yes" ? "connecting" : "proposed";
    await tx.update(exchangeIntros).set({ ...patch, status: status === "connecting" ? "proposed" : status, decidedAt: status === "proposed" ? null : new Date() }).where(eq(exchangeIntros.id, i.id));
    await emit(tx, actor, "exchange.intro_answered", { type: "exchange_intro", id: i.id }, { side, answer, needId: i.needId, offerId: i.offerId, title: side === "need" ? offer.title : need.title, demo: need.demo });
    await audit(tx, actor, "exchange.intro_answered", { type: "exchange_intro", id: i.id }, { needAnswer: i.needAnswer, offerAnswer: i.offerAnswer }, patch);
    return { status, side, connect: status === "connecting" };
  });
  if (res.connect) return { ...res, ...(await connect(db, actor, introId)) };
  return res;
}

/**
 * Two yeses: the supplier joins the need's request room (names stay hidden, our filter in the middle). A supplier still in
 * our check waits (waiting_check) and joins the moment it is activated. A need without a mission (posted by a supplier)
 * is connected by our team (ops-watch exchange_by_hand).
 */
export async function connect(db: Db, actor: Actor, introId: string) {
  const [i] = await db.select().from(exchangeIntros).where(eq(exchangeIntros.id, introId));
  if (!i) throw notFound("match");
  const [need] = await db.select().from(exchangePosts).where(eq(exchangePosts.id, i.needId));
  const [offer] = await db.select().from(exchangePosts).where(eq(exchangePosts.id, i.offerId));
  const [sup] = offer.partnerId ? await db.select({ status: partners.status }).from(partners).where(eq(partners.id, offer.partnerId)) : [];
  let status = "connected";
  let roomId: string | null = null;
  if (need.missionId && offer.partnerId) {
    if (sup?.status !== "active") status = "waiting_check";
    else {
      const [m] = await db.select({ status: missions.status }).from(missions).where(eq(missions.id, need.missionId));
      if (m && !["completed", "canceled"].includes(m.status)) roomId = (await inviteSuppliers(db, actor, need.missionId, [offer.partnerId])).roomId;
    }
  }
  await db.transaction(async (tx) => {
    await tx.update(exchangeIntros).set({ status, roomId, decidedAt: new Date() }).where(eq(exchangeIntros.id, i.id));
    if (status === "connected") await emit(tx, actor, "exchange.connected", { type: "exchange_intro", id: i.id }, { needId: need.id, offerId: offer.id, roomId, needTitle: need.title, offerTitle: offer.title, byHand: !roomId, demo: need.demo });
    await audit(tx, actor, "exchange.connect", { type: "exchange_intro", id: i.id }, null, { status, roomId });
  });
  return { status, roomId };
}

/** partner.activated: intros that waited for our check of this supplier connect now. */
export async function connectWaiting(db: Db, partnerId: string) {
  const waiting = await db
    .select({ id: exchangeIntros.id })
    .from(exchangeIntros)
    .innerJoin(exchangePosts, eq(exchangePosts.id, exchangeIntros.offerId))
    .where(and(eq(exchangeIntros.status, "waiting_check"), eq(exchangePosts.partnerId, partnerId)));
  for (const w of waiting) await connect(db, { type: "system", id: "two-doors" }, w.id);
  return waiting.length;
}

/* ───────────── The company's own view ───────────── */

/** My posts and my matches; the other side is shown without its name (what, area, country, why it fits). */
export async function myExchange(db: DbOrTx, v: Viewer, lang = "en") {
  const conds = [v.orgId ? eq(exchangePosts.orgId, v.orgId) : undefined, v.partnerId ? eq(exchangePosts.partnerId, v.partnerId) : undefined].filter(Boolean);
  if (!conds.length) return { posts: [], intros: [] };
  const posts = await db.select().from(exchangePosts).where(and(or(...conds), ne(exchangePosts.status, "unclaimed"))).orderBy(desc(exchangePosts.createdAt)).limit(50);
  const ids = posts.map((p) => p.id);
  const intros = ids.length ? await db.select().from(exchangeIntros).where(or(inArray(exchangeIntros.needId, ids), inArray(exchangeIntros.offerId, ids))).orderBy(desc(exchangeIntros.createdAt)) : [];
  const otherIds = intros.map((i) => (ids.includes(i.needId) ? i.offerId : i.needId));
  const others = otherIds.length ? await db.select().from(exchangePosts).where(inArray(exchangePosts.id, otherIds)) : [];
  const areas = await listAreas(db);
  const areaName = (s: string) => pickLang(areas.find((a) => a.slug === s)?.name, langOf(lang));
  return {
    posts: posts.map((p) => ({ id: p.id, kind: p.kind as Door, title: p.title, area: areaName(p.area), status: p.status, listed: p.listed, expiresAt: p.expiresAt, createdAt: p.createdAt, missionId: p.missionId, matches: intros.filter((i) => i.needId === p.id || i.offerId === p.id).length })),
    intros: intros.map((i) => {
      const mineIsNeed = ids.includes(i.needId);
      const o = others.find((x) => x.id === (mineIsNeed ? i.offerId : i.needId))!;
      const mine = posts.find((x) => x.id === (mineIsNeed ? i.needId : i.offerId))!;
      return {
        id: i.id,
        side: (mineIsNeed ? "need" : "offer") as Door,
        mine: mine.title,
        other: { kind: o.kind as Door, title: o.title, text: o.text.slice(0, 600), area: areaName(o.area), country: o.country, details: o.details },
        fit: i.fit,
        why: i.why,
        myAnswer: mineIsNeed ? i.needAnswer : i.offerAnswer,
        theirAnswer: mineIsNeed ? i.offerAnswer : i.needAnswer,
        status: i.status,
        roomId: i.roomId,
      };
    }),
  };
}

/** "Still needed": the company keeps a post open for another 30 days. */
export async function renewPost(db: Db, actor: Actor, v: Viewer, postId: string, now = new Date()) {
  return db.transaction(async (tx) => {
    const [p] = await tx.select().from(exchangePosts).where(eq(exchangePosts.id, postId)).for("update");
    if (!p || !owns(p, v)) throw notFound("post");
    if (!["open", "expired"].includes(p.status)) throw new AppError(409, "closed", "this post is closed");
    await tx.update(exchangePosts).set({ status: "open", expiresAt: new Date(now.getTime() + POST_DAYS * 864e5), remindedAt: null }).where(eq(exchangePosts.id, postId));
    await audit(tx, actor, "exchange.renewed", { type: "exchange_post", id: postId }, { status: p.status, expiresAt: p.expiresAt }, { status: "open" });
    return { ok: true };
  });
}

/** The company shows its post in the public marketplace (without its name) or takes it out. */
export async function setListed(db: Db, actor: Actor, v: Viewer, postId: string, listed: boolean) {
  return db.transaction(async (tx) => {
    const [p] = await tx.select().from(exchangePosts).where(eq(exchangePosts.id, postId)).for("update");
    if (!p || !owns(p, v)) throw notFound("post");
    if (p.listed === listed) return { ok: true };
    await tx.update(exchangePosts).set({ listed }).where(eq(exchangePosts.id, postId));
    await emit(tx, actor, "exchange.listing_changed", { type: "exchange_post", id: postId }, { kind: p.kind, listed, demo: p.demo });
    await audit(tx, actor, "exchange.listing_changed", { type: "exchange_post", id: postId }, { listed: p.listed }, { listed });
    return { ok: true };
  });
}

export async function closePost(db: Db, actor: Actor, v: Viewer, postId: string) {
  return db.transaction(async (tx) => {
    const [p] = await tx.select().from(exchangePosts).where(eq(exchangePosts.id, postId)).for("update");
    if (!p || !owns(p, v)) throw notFound("post");
    if (p.status === "closed") return { ok: true };
    await tx.update(exchangePosts).set({ status: "closed" }).where(eq(exchangePosts.id, postId));
    await tx.update(exchangeIntros).set({ status: "expired", decidedAt: new Date() }).where(and(eq(exchangeIntros.status, "proposed"), or(eq(exchangeIntros.needId, postId), eq(exchangeIntros.offerId, postId))));
    await emit(tx, actor, "exchange.post_closed", { type: "exchange_post", id: postId }, { kind: p.kind, title: p.title });
    await audit(tx, actor, "exchange.post_closed", { type: "exchange_post", id: postId }, { status: p.status }, { status: "closed" });
    return { ok: true };
  });
}

/* ───────────── 5. Freshness (daily job exchange.watch) ───────────── */

/** Asks "still needed?" 3 days before the end, expires what nobody renewed, retires unanswered matches and unclaimed posts. */
export async function exchangeWatch(db: Db, now = new Date()) {
  const actor: Actor = { type: "system", id: "exchange.watch" };
  const soon = await db.select().from(exchangePosts).where(and(eq(exchangePosts.status, "open"), isNull(exchangePosts.remindedAt), lt(exchangePosts.expiresAt, new Date(now.getTime() + 3 * 864e5)), gte(exchangePosts.expiresAt, now)));
  for (const p of soon)
    await db.transaction(async (tx) => {
      await tx.update(exchangePosts).set({ remindedAt: now }).where(eq(exchangePosts.id, p.id));
      await emit(tx, actor, "exchange.post_expiring", { type: "exchange_post", id: p.id }, { title: p.title, orgId: p.orgId, partnerId: p.partnerId, expiresAt: p.expiresAt.toISOString() });
    });
  const over = await db.select().from(exchangePosts).where(and(inArray(exchangePosts.status, ["open", "unclaimed"]), lt(exchangePosts.expiresAt, now)));
  for (const p of over)
    await db.transaction(async (tx) => {
      await tx.update(exchangePosts).set({ status: "expired" }).where(eq(exchangePosts.id, p.id));
      await tx.update(exchangeIntros).set({ status: "expired", decidedAt: now }).where(and(eq(exchangeIntros.status, "proposed"), or(eq(exchangeIntros.needId, p.id), eq(exchangeIntros.offerId, p.id))));
      await emit(tx, actor, "exchange.post_expired", { type: "exchange_post", id: p.id }, { title: p.title, kind: p.kind, area: p.area, unclaimed: p.status === "unclaimed" });
    });
  const old = await db.update(exchangeIntros).set({ status: "expired", decidedAt: now }).where(and(eq(exchangeIntros.status, "proposed"), lt(exchangeIntros.createdAt, new Date(now.getTime() - INTRO_DAYS * 864e5)))).returning({ id: exchangeIntros.id });
  return { reminded: soon.length, expired: over.length, introsExpired: old.length };
}

/* ───────────── Watchers (ops-watch) ───────────── */

/** Open posts with no match and no supplier invited after 48 h: our team finds the other side by hand. */
export async function unmatchedPosts(db: DbOrTx, now = new Date()) {
  const rows = await db
    .select({ id: exchangePosts.id, kind: exchangePosts.kind, title: exchangePosts.title, area: exchangePosts.area, at: exchangePosts.createdAt, missionId: exchangePosts.missionId, roomId: missions.roomId })
    .from(exchangePosts)
    .leftJoin(missions, eq(missions.id, exchangePosts.missionId))
    .where(and(eq(exchangePosts.status, "open"), eq(exchangePosts.demo, false), lt(exchangePosts.createdAt, new Date(now.getTime() - EXCHANGE_WATCH.unmatchedHours * 36e5)), sql`not exists (select 1 from exchange_intros i where i.need_id = ${exchangePosts.id} or i.offer_id = ${exchangePosts.id})`));
  return rows.filter((r) => !r.roomId);
}

/** A match with one yes waiting for the other side for 72 h. */
export async function waitingYes(db: DbOrTx, now = new Date()) {
  return db
    .select({ id: exchangeIntros.id, needAnswer: exchangeIntros.needAnswer, offerAnswer: exchangeIntros.offerAnswer, at: exchangeIntros.createdAt })
    .from(exchangeIntros)
    .innerJoin(exchangePosts, eq(exchangePosts.id, exchangeIntros.needId))
    .where(and(eq(exchangeIntros.status, "proposed"), eq(exchangePosts.demo, false), or(eq(exchangeIntros.needAnswer, "yes"), eq(exchangeIntros.offerAnswer, "yes")), lt(exchangeIntros.createdAt, new Date(now.getTime() - EXCHANGE_WATCH.waitingYesHours * 36e5))));
}

/** Both said yes but no room could be opened (the need came from a supplier): our team introduces them. */
export async function connectByHand(db: DbOrTx, now = new Date()) {
  return db
    .select({ id: exchangeIntros.id, at: exchangeIntros.decidedAt })
    .from(exchangeIntros)
    .innerJoin(exchangePosts, eq(exchangePosts.id, exchangeIntros.needId))
    .where(and(eq(exchangeIntros.status, "connected"), isNull(exchangeIntros.roomId), eq(exchangePosts.demo, false), lt(exchangeIntros.decidedAt, new Date(now.getTime() - EXCHANGE_WATCH.byHandHours * 36e5))));
}

/** Cockpit: the team marks a by-hand introduction as done (the room or email it used is noted in the audit log). */
export async function markIntroduced(db: Db, actor: Actor, introId: string, note: string) {
  return db.transaction(async (tx) => {
    const [i] = await tx.select().from(exchangeIntros).where(eq(exchangeIntros.id, introId));
    if (!i) throw notFound("match");
    await tx.update(exchangeIntros).set({ status: "introduced" }).where(eq(exchangeIntros.id, introId));
    await audit(tx, actor, "exchange.introduced_by_hand", { type: "exchange_intro", id: introId }, null, { note: note.slice(0, 500) });
  });
}

/* ───────────── Cockpit ───────────── */

export async function exchangeBoard(db: Db, now = new Date()) {
  const posts = await db.select().from(exchangePosts).orderBy(desc(exchangePosts.createdAt)).limit(100);
  const intros = await db.select().from(exchangeIntros).orderBy(desc(exchangeIntros.createdAt)).limit(100);
  const areas = await listAreas(db);
  const week = new Date(now.getTime() - 7 * 864e5);
  const real = posts.filter((p) => !p.demo);
  const realIds = new Set(real.map((p) => p.id));
  const realIntros = intros.filter((i) => realIds.has(i.needId) && realIds.has(i.offerId));
  return {
    areas,
    posts,
    intros,
    kpi: {
      needs: real.filter((p) => p.kind === "need" && p.status === "open").length,
      offers: real.filter((p) => p.kind === "offer" && p.status === "open").length,
      thisWeek: real.filter((p) => p.createdAt >= week).length,
      connected: realIntros.filter((i) => i.status === "connected").length,
      waiting: realIntros.filter((i) => i.status === "proposed").length,
    },
  };
}

/** KPI for Cockpit › Systems: open posts (real) and connections in 30 days. */
export async function exchangeKpi(db: DbOrTx, now = new Date()) {
  const [p] = await db.select({ n: count() }).from(exchangePosts).where(and(eq(exchangePosts.status, "open"), eq(exchangePosts.demo, false)));
  const [c] = await db.select({ n: count() }).from(exchangeIntros).where(and(eq(exchangeIntros.status, "connected"), gte(exchangeIntros.decidedAt, new Date(now.getTime() - 30 * 864e5))));
  return { open: p.n, connected30d: c.n };
}


/** Menu count: matches that wait for this company's yes or no. */
export async function waitingForMe(db: DbOrTx, v: Viewer) {
  const mine = await myExchange(db, v);
  return mine.intros.filter((i) => i.status === "proposed" && !i.myAnswer).length;
}
