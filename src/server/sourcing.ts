import { and, desc, eq, gte, inArray, isNull, lt, ne, or, sql } from "drizzle-orm";
import type { Db, DbOrTx } from "@/db";
import { exchangeAreas, exchangePosts, marketplaceListings, marketplaceRequests, missions, organizations, partners, sourcingLeads } from "@/db/schema";
import { SOURCING_COPY, sourcingLang } from "@/config/sourcing-copy";
import { type CompanySearch, companySearchFromEnv } from "@/providers/company-search";
import { type Embedder, privateEmbedder } from "@/providers/embeddings";
import type { Actor } from "./actor";
import { AppError, notFound } from "./errors";
import { audit, emit } from "./events";
import { MATCH, relevance, words } from "./matching";
import { money, queue } from "./notify";
import { maskContacts, SKILLS } from "./partner-rules";
import { suggestSuppliers } from "./rooms";
import { realOrg } from "./demo";

/*
 * Outside sourcing (Javad 2026-12-25): when nobody on the platform fits a mission well, the system looks OUTSIDE.
 *
 *   mission.started ─► fewer than MATCH.enoughFits good fits?
 *        │ yes
 *        ▼
 *   1. Persona Marketplace: live listings of other companies whose offers fit (they opted in to receive requests)
 *   2. earlier applicants (applied / turned away) whose profile fits
 *   3. the map (COMPANY_SEARCH_PROVIDER, Apify Google Maps): businesses for a short search term in the customer's country
 *        │ at most SOURCING.keep, best first, each with a first message drafted in ITS language, never the customer's name
 *        ▼
 *   Cockpit › Missions & rooms: our team edits, approves or dismisses each (promise: 1 working day, ops-watch)
 *        │ approved
 *        ▼
 *   marketplace → request passed on (mk.forward) · applicant → email invite to apply again · map → our team calls
 *   with the script (country phone rules apply), then marks it contacted (ops-watch after 2 days)
 *
 * Nothing reaches an outside company without a person's approval (outreach law differs per country, Italy art. 130).
 * Demo missions never spend map credits. The search term holds no names: product words of the need only.
 */

export const SOURCING = {
  /** businesses asked from the map per mission (Apify: about €0.004 each) */
  mapsMax: Number(process.env.SOURCING_MAPS_MAX ?? 8),
  /** candidates kept per mission */
  keep: 6,
  /** hours a proposed candidate may wait for our decision, and an approved call for its contact */
  decideHours: 24,
  contactHours: 48,
} as const;

const appUrl = () => (process.env.APP_URL ?? process.env.BETTER_AUTH_URL ?? "http://localhost:3000").replace(/\/$/, "");
const DAY = 864e5;

/** Short product words for the map search: the need's first sentence without numbers, sizes, places' prepositions or filler. */
export function searchTermOf(title: string, need = "") {
  const first = (title || need).split(/[.!?,;:\n(]/)[0];
  const clean = [...words(first.replace(/\b\d[\w×x./-]*\b/g, " "))].filter((w) => !/\d/.test(w) && !FILLER.has(w));
  return clean.slice(0, 4).join(" ") || [...words(need)].slice(0, 3).join(" ");
}
const FILLER = new Set("find supplier suppliers vendor provider company someone who can does make delivered deliver fornitore fornitori azienda qualcuno consegna consegnato lieferant lieferanten anbieter firma jemand geliefert".split(" "));

const countryName = (code: string | null | undefined, lang: string) => {
  if (!code) return "";
  try {
    return new Intl.DisplayNames([lang], { type: "region" }).of(code.toUpperCase()) ?? code;
  } catch {
    return code;
  }
};

/** The drafted first message: the need with the customer's name and contacts removed, in the company's language. */
export function draftFor(channel: "marketplace" | "applicant" | "phone", m: { need: string; title: string; maxPriceEur: number | null; byDate: Date | null }, o: { name: string; country: string | null }, toCountry: string | null) {
  const lang = sourcingLang(toCountry);
  const c = SOURCING_COPY[lang];
  let need = maskContacts(m.need.length > 400 ? `${m.need.slice(0, 397).trimEnd()}…` : m.need, "[…]").shown;
  if (o.name.trim().length >= 3) need = need.replace(new RegExp(o.name.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "gi"), "[…]");
  const limits = [m.maxPriceEur != null ? c.limitPrice.replace("{price}", money(m.maxPriceEur, lang)) : "", m.byDate ? c.limitDate.replace("{date}", m.byDate.toISOString().slice(0, 10)) : ""].join("");
  const tpl = channel === "marketplace" ? c.marketplace : channel === "applicant" ? c.applicant : c.phone;
  return { lang, text: tpl.replace("{need}", need).replace("{limits}", limits).replace("{country}", countryName(o.country, lang)).replaceAll("{link}", `${appUrl()}/${lang === "it" ? "it-it" : lang === "de" ? "de-de" : "en-gb"}/partners`) };
}

type Candidate = Omit<typeof sourcingLeads.$inferInsert, "missionId" | "orgId" | "draft" | "lang"> & { draftChannel: "marketplace" | "applicant" | "phone"; toCountry: string | null };

const labels = (skills: string[]) => skills.map((id) => SKILLS.find((s) => s.id === id)?.label).filter(Boolean).map((l) => Object.values(l!).join(". ")).join(". ");
const host = (url: string) => {
  try {
    return new URL(url.startsWith("http") ? url : `https://${url}`).hostname.replace(/^www\./, "");
  } catch {
    return url.toLowerCase();
  }
};

/**
 * Looks outside the platform for one mission. Skips when enough suppliers here already fit (unless forced from the
 * cockpit). Returns what it found per source.
 */
export async function sourceOutside(db: Db, missionId: string, deps: { search?: CompanySearch | null; embedder?: Embedder; term?: string; force?: boolean; actor?: Actor; now?: Date } = {}) {
  const now = deps.now ?? new Date();
  const actor: Actor = deps.actor ?? { type: "system", id: "sourcing" };
  const [m] = await db.select().from(missions).where(eq(missions.id, missionId));
  if (!m) throw notFound("mission");
  if (["completed", "canceled"].includes(m.status)) return { skipped: "closed" as const };
  // A need posted through the two doors: only areas open to outside search are looked for outside (Cockpit › Two doors)
  const [door] = await db.select({ outside: exchangeAreas.outsideSearch }).from(exchangePosts).innerJoin(exchangeAreas, eq(exchangeAreas.slug, exchangePosts.area)).where(eq(exchangePosts.missionId, m.id)).limit(1);
  if (door && !door.outside && !deps.force) return { skipped: "area_inside_only" as const };
  const [org] = await db.select().from(organizations).where(eq(organizations.id, m.orgId));
  const demo = Boolean(org?.demo);
  const embedder = deps.embedder ?? privateEmbedder(demo);
  const here = await suggestSuppliers(db, m.id, { embedder });
  const good = here.filter((x) => x.fit >= MATCH.autoInviteFit).length;
  if (good >= MATCH.enoughFits && !deps.force) {
    await db.update(missions).set({ sourcedAt: now }).where(eq(missions.id, m.id));
    return { skipped: "enough" as const, here: good };
  }
  const need = `${m.title}. ${m.need}`;
  const found: Candidate[] = [];

  // 1. Persona Marketplace: other companies that listed what they offer (never our own listing, never the customer itself)
  const listings = await db.select().from(marketplaceListings).where(and(eq(marketplaceListings.status, "live"), ne(marketplaceListings.source, "internal")));
  const mk = listings.filter((l) => l.orgId !== m.orgId && l.offers.length);
  if (mk.length) {
    const { rel, by } = await relevance(need, mk.map((l) => l.offers.flatMap((o) => Object.values(o)).join(". ")), embedder);
    mk.forEach((l, i) => {
      if (rel[i] < MATCH.minRelevance) return;
      found.push({ source: "marketplace", ref: l.id, name: l.name, country: l.country, city: l.region, website: l.website, fit: Math.round(50 + 45 * rel[i]), why: [`Persona Marketplace listing, ${by === "meaning" ? "close in meaning" : "similar words"} (${Math.round(rel[i] * 100)}%)`], channel: "marketplace", draftChannel: "marketplace", toCountry: l.country });
    });
  }

  // 2. earlier applicants: their skills and pitch fit; turned-away ones get an invitation, waiting ones a decision
  const applicants = await db.select().from(partners).where(and(inArray(partners.status, ["applied", "rejected"]), eq(partners.demo, demo))).orderBy(desc(partners.createdAt)).limit(200);
  if (applicants.length) {
    const { rel, by } = await relevance(need, applicants.map((p) => [labels(p.skills), p.pitch ?? ""].filter(Boolean).join(". ")), embedder);
    applicants.forEach((p, i) => {
      if (rel[i] < MATCH.minRelevance) return;
      found.push({ source: "applicant", ref: p.id, name: p.name, country: p.country, fit: Math.round(45 + 45 * rel[i]), why: [p.status === "applied" ? "applied, waits for our decision" : "applied before, was turned away", `${by === "meaning" ? "profile close in meaning" : "profile has similar words"} (${Math.round(rel[i] * 100)}%)`], channel: p.status === "applied" ? "application" : "email", draftChannel: "applicant", toCountry: p.country });
    });
  }

  // 3. the map: real businesses for the product words, in the customer's country (never for demo missions)
  const term = (deps.term ?? m.sourcingTerm ?? searchTermOf(m.title, m.need)).trim().slice(0, 80);
  const search = deps.search !== undefined ? deps.search : demo ? null : companySearchFromEnv();
  let mapError: string | null = null;
  if (search && term && org?.country) {
    try {
      const places = (await search.search({ term, region: "", country: org.country, max: SOURCING.mapsMax })).filter((p) => !p.closed && (p.phone || p.website));
      const { rel } = places.length ? await relevance(need, places.map((p) => [p.name, p.category ?? ""].join(". ")), embedder) : { rel: [] as number[] };
      places.forEach((p, i) => {
        const stars = p.rating != null && (p.reviews ?? 0) >= 10 ? Math.round(Math.max(0, p.rating - 3.5) * 6) : 0;
        found.push({ source: "maps", ref: p.website ? host(p.website) : (p.mapsUrl ?? `${p.name}|${p.city ?? ""}`), name: p.name, country: org.country, city: p.city ?? p.region ?? null, website: p.website ?? null, phone: p.phone ?? null, category: p.category ?? null, fit: Math.min(90, Math.round(40 + 35 * rel[i] + stars)), why: [`found on the map for "${term}"`, ...(p.category ? [p.category] : []), ...(p.rating != null ? [`★ ${p.rating} (${p.reviews ?? 0})`] : [])], channel: "phone", draftChannel: "phone", toCountry: org.country });
      });
    } catch (err) {
      mapError = err instanceof Error ? err.message.slice(0, 200) : String(err);
    }
  }

  const keep = found.sort((a, b) => b.fit - a.fit).slice(0, SOURCING.keep);
  const counts = { marketplace: 0, applicant: 0, maps: 0 } as Record<string, number>;
  await db.transaction(async (tx) => {
    for (const c of keep) {
      const { draftChannel, toCountry, ...row } = c;
      const d = draftFor(draftChannel, m, { name: org?.name ?? "", country: org?.country ?? null }, toCountry);
      const [ins] = await tx.insert(sourcingLeads).values({ ...row, missionId: m.id, orgId: m.orgId, draft: d.text, lang: d.lang, createdAt: now }).onConflictDoNothing().returning({ id: sourcingLeads.id });
      if (ins) counts[c.source]++;
    }
    await tx.update(missions).set({ sourcedAt: now, sourcingTerm: term || null }).where(eq(missions.id, m.id));
    const n = counts.marketplace + counts.applicant + counts.maps;
    // no names or need text in events: they reach automations
    await emit(tx, actor, "mission.sourced", { type: "mission", id: m.id }, { title: m.title, found: n, ...counts, here: good, term, ...(mapError ? { mapError } : {}) });
    await audit(tx, actor, "mission.sourced", { type: "mission", id: m.id }, null, { found: n, ...counts, term, search: search?.provider ?? null });
  });
  return { here: good, term, ...counts, mapError, search: search?.provider ?? null };
}

/** Hourly catch-up: open missions that were never looked at outside (the event handler failed or ran before a restart). */
export async function sourcingDue(db: Db, now = new Date()) {
  const due = await db
    .select({ id: missions.id })
    .from(missions)
    .where(and(inArray(missions.status, ["submitted", "working"]), isNull(missions.sourcedAt), lt(missions.createdAt, new Date(now.getTime() - 10 * 60e3))))
    .limit(10);
  let ran = 0;
  for (const m of due) {
    await sourceOutside(db, m.id, { now });
    ran++;
  }
  return { missions: ran };
}

/* ───────────── Our team's decision ───────────── */

export async function leadsFor(db: DbOrTx, missionIds: string[]) {
  if (!missionIds.length) return [];
  return db.select().from(sourcingLeads).where(and(inArray(sourcingLeads.missionId, missionIds), inArray(sourcingLeads.status, ["proposed", "approved"]))).orderBy(desc(sourcingLeads.fit));
}

/**
 * Approve (with the text as edited) or dismiss one candidate. Approving does what its channel says at once:
 * marketplace → a request to the listed company (Javad passes it on, mk.forward); turned-away applicant → email;
 * waiting applicant and map business → stays approved for our team's own step (decide the application / call).
 */
export async function decideLead(db: Db, actor: Actor, id: string, input: { decision: "approve" | "dismiss"; draft?: string }, now = new Date()) {
  return db.transaction(async (tx) => {
    const [l] = await tx.select().from(sourcingLeads).where(eq(sourcingLeads.id, id)).for("update");
    if (!l) throw notFound("lead");
    if (l.status !== "proposed") throw new AppError(409, "decided", "already decided");
    const draft = input.draft?.trim() || l.draft;
    if (input.decision === "dismiss") {
      await tx.update(sourcingLeads).set({ status: "dismissed", decidedAt: now, decidedBy: `${actor.type}:${actor.id}` }).where(eq(sourcingLeads.id, l.id));
      await emit(tx, actor, "sourcing.decided", { type: "sourcing_lead", id: l.id }, { missionId: l.missionId, source: l.source, decision: "dismissed" });
      await audit(tx, actor, "sourcing.decided", { type: "sourcing_lead", id: l.id }, { status: l.status }, { status: "dismissed" });
      return { status: "dismissed" as const };
    }
    let status: "approved" | "contacted" = "approved";
    if (l.channel === "marketplace") {
      const [listing] = await tx.select().from(marketplaceListings).where(eq(marketplaceListings.id, l.ref));
      if (!listing || listing.status !== "live") throw new AppError(409, "listing_gone", "the listing is no longer live");
      const [req] = await tx
        .insert(marketplaceRequests)
        .values({ listingId: listing.id, orgId: listing.orgId, need: draft.slice(0, 1000), fromCompany: "Legend Partner", fromEmail: (process.env.MAIL_FROM ?? "team@legendpartner.com").toLowerCase(), country: null, locale: l.lang === "it" ? "it-it" : l.lang === "de" ? "de-de" : "en-gb", via: "sourcing", who: `sourcing:${l.missionId.slice(0, 8)}`, consentText: "Sent by Legend Partner for a customer's mission after our team's approval; no personal data of the customer.", createdAt: now })
        .returning({ id: marketplaceRequests.id });
      await emit(tx, actor, "marketplace.request_created", { type: "marketplace_request", id: req.id }, { to: listing.name, own: false, via: "sourcing", from: "Legend Partner", country: null });
      status = "contacted";
    } else if (l.channel === "email") {
      const [p] = await tx.select().from(partners).where(eq(partners.id, l.ref));
      if (!p) throw notFound("partner");
      const [m] = await tx.select({ title: missions.title }).from(missions).where(eq(missions.id, l.missionId));
      await queue(tx, { audience: "partner", email: p.email, locale: p.locale, name: p.name, partnerId: p.id }, "recruitInvite", { skill: m?.title ?? "", link: `${appUrl()}/${p.locale}/partners` });
      status = "contacted";
    }
    await tx.update(sourcingLeads).set({ status, draft, decidedAt: now, decidedBy: `${actor.type}:${actor.id}`, ...(status === "contacted" ? { contactedAt: now } : {}) }).where(eq(sourcingLeads.id, l.id));
    await emit(tx, actor, "sourcing.decided", { type: "sourcing_lead", id: l.id }, { missionId: l.missionId, source: l.source, channel: l.channel, decision: status });
    await audit(tx, actor, "sourcing.decided", { type: "sourcing_lead", id: l.id }, { status: l.status }, { status, edited: draft !== l.draft });
    return { status };
  });
}

/** Our team called the business (or decided the application): the candidate is done here. */
export async function markContacted(db: Db, actor: Actor, id: string, now = new Date()) {
  await db.transaction(async (tx) => {
    const [l] = await tx.update(sourcingLeads).set({ status: "contacted", contactedAt: now }).where(and(eq(sourcingLeads.id, id), eq(sourcingLeads.status, "approved"))).returning();
    if (!l) throw notFound("lead");
    await audit(tx, actor, "sourcing.contacted", { type: "sourcing_lead", id }, { status: "approved" }, { status: "contacted" });
  });
}

/** ops-watch: candidates waiting for a decision past a working day, approved calls not made after two days. */
export async function sourcingStuck(db: DbOrTx, now = new Date()) {
  return db
    .select({ id: sourcingLeads.id, name: sourcingLeads.name, status: sourcingLeads.status, missionId: sourcingLeads.missionId })
    .from(sourcingLeads)
    .where(
      and(
        realOrg(sourcingLeads.orgId),
        or(
          and(eq(sourcingLeads.status, "proposed"), lt(sourcingLeads.createdAt, new Date(now.getTime() - SOURCING.decideHours * 36e5))),
          and(eq(sourcingLeads.status, "approved"), lt(sourcingLeads.decidedAt, new Date(now.getTime() - SOURCING.contactHours * 36e5))),
        ),
      ),
    );
}

/** Cockpit KPI: candidates found, approved and contacted in the last 30 days (real missions only). */
export async function sourcingStats(db: DbOrTx, now = new Date()) {
  const [r] = await db
    .select({
      found: sql<number>`count(*)::int`,
      waiting: sql<number>`count(*) filter (where ${sourcingLeads.status} = 'proposed')::int`,
      contacted: sql<number>`count(*) filter (where ${sourcingLeads.status} = 'contacted')::int`,
    })
    .from(sourcingLeads)
    .where(and(realOrg(sourcingLeads.orgId), gte(sourcingLeads.createdAt, new Date(now.getTime() - 30 * DAY))));
  return r;
}
