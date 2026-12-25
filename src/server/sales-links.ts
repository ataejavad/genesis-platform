import { randomBytes } from "node:crypto";
import { and, asc, desc, eq, gt, inArray, isNotNull, sql } from "drizzle-orm";
import { ROOM_FEE_PCT, SALES_LINK_FEE_PCT } from "@/config/delivery-seeds";
import { fill, salesLinkCopy } from "@/config/sales-link-copy";
import type { Db, DbOrTx } from "@/db";
import { offerings, orders, organizations, partners, salesLinks, whiteLabelItems } from "@/db/schema";
import type { Actor } from "./actor";
import { signedPartners } from "./contracts";
import { AppError, notFound } from "./errors";
import { audit, emit } from "./events";
import { sendPartnerMessage } from "./partners";

/*
 * Supplier sales links (Javad 2026-12-25). A supplier lists its services with us as package cards, markets itself
 * outside our platform, and sends its own customers to ONE link (/l/<slug>). The page shows the supplier's own name
 * (the customer already knows it, unlike our white-label catalogue) and its packages that passed our check. The
 * customer orders there and gets everything through us: contract, invoice, payment, quality check, files, support.
 *
 * Money: the customer pays the supplier's own price (not our catalogue price); we keep SALES_LINK_FEE_PCT of it,
 * the supplier gets the rest. A customer who came through a supplier's link stays "brought by" that supplier: its
 * later orders of that supplier's packages keep the same lower share.
 *
 * Nothing new becomes public here: a package shows on the link only once our check published it (white-label item
 * live), the supplier must be active with its framework agreement signed, and our team can stop a link.
 */

type Item = typeof whiteLabelItems.$inferSelect;
export type LinkStatus = "active" | "paused" | "stopped";

export const appUrl = () => (process.env.APP_URL ?? process.env.BETTER_AUTH_URL ?? "http://localhost:3000").replace(/\/$/, "");
export const linkUrl = (slug: string) => `${appUrl()}/l/${slug}`;

/** A readable, stable link name from the supplier's name: "Pixelwerk Studio GmbH" → "pixelwerk-studio". */
export function linkSlug(name: string) {
  const base = name
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\./g, "")
    .replace(/\b(gmbh|srl|srls|spa|ltd|llc|ug|ag|kg|sas|snc|inc|co)\b/g, " ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40)
    .replace(/-+$/, "");
  return base.length >= 3 ? base : `s-${randomBytes(3).toString("hex")}`;
}

/**
 * What a sales-link customer pays and what the supplier gets: the supplier's own price (its card); a card on quote
 * or per hour uses the price our check set. Our share is SALES_LINK_FEE_PCT of it.
 */
export function linkTerms(it: Item, feePct = SALES_LINK_FEE_PCT) {
  const own = it.costEur && (it.costModel === "fixed" || it.costModel === "monthly") ? it.costEur : null;
  const priceEur = it.costModel === "fixed" && own ? own : it.costModel === "monthly" ? 0 : it.priceEur;
  const monthlyEur = it.costModel === "monthly" && own ? own : it.costModel === "fixed" ? 0 : it.monthlyEur;
  return { priceEur, monthlyEur, feePct };
}

/** What the supplier gets from a price at a given share of ours. */
export const supplierShare = (priceEur: number, feePct: number) => Math.round((priceEur * (100 - feePct)) / 100);

/** The supplier's link; made on first use (one per supplier). */
export async function ensureLink(db: Db, actor: Actor, partnerId: string) {
  const [had] = await db.select().from(salesLinks).where(eq(salesLinks.partnerId, partnerId));
  if (had) return had;
  const [p] = await db.select({ name: partners.name }).from(partners).where(eq(partners.id, partnerId));
  if (!p) throw notFound("partner");
  return db.transaction(async (tx) => {
    let slug = linkSlug(p.name);
    const [taken] = await tx.select({ id: salesLinks.id }).from(salesLinks).where(eq(salesLinks.slug, slug));
    if (taken) slug = `${slug}-${randomBytes(2).toString("hex")}`;
    const [row] = await tx.insert(salesLinks).values({ partnerId, slug }).onConflictDoNothing().returning();
    if (!row) return (await tx.select().from(salesLinks).where(eq(salesLinks.partnerId, partnerId)))[0];
    await emit(tx, actor, "sales_link.created", { type: "sales_link", id: row.id }, { partnerId, supplier: p.name, slug });
    await audit(tx, actor, "sales_link.created", { type: "sales_link", id: row.id }, null, { slug });
    return row;
  });
}

/**
 * Pause or resume (the supplier), stop or restart (our team, with a note). A stopped link can only be restarted by us.
 */
export async function setLinkStatus(db: Db, actor: Actor, linkId: string, status: LinkStatus, by: "partner" | "team", note?: string | null, partnerId?: string) {
  const r = await db.transaction(async (tx) => {
    const [l] = await tx.select().from(salesLinks).where(eq(salesLinks.id, linkId)).for("update");
    if (!l || (by === "partner" && l.partnerId !== partnerId)) throw notFound("sales link");
    if (by === "partner" && (status === "stopped" || l.status === "stopped")) throw new AppError(409, "stopped", "this link was stopped by our team: write to us");
    if (by === "team" && status === "stopped" && !note?.trim()) throw new AppError(400, "note", "say why the link is stopped");
    if (l.status === status) return { row: l, changed: false };
    const [row] = await tx.update(salesLinks).set({ status, note: status === "stopped" ? note!.trim().slice(0, 600) : by === "team" ? null : l.note, updatedAt: new Date() }).where(eq(salesLinks.id, linkId)).returning();
    await emit(tx, actor, "sales_link.changed", { type: "sales_link", id: linkId }, { partnerId: l.partnerId, slug: l.slug, from: l.status, to: status, by, note: row.note });
    await audit(tx, actor, "sales_link.changed", { type: "sales_link", id: linkId }, { status: l.status }, { status, by, note: row.note });
    return { row, changed: true };
  });
  const { row: out } = r;
  // a stop or restart by our team reaches the supplier in its portal messages, in its language
  if (by === "team" && r.changed) {
    const [p] = await db.select({ locale: partners.locale }).from(partners).where(eq(partners.id, out.partnerId));
    const c = salesLinkCopy(p?.locale ?? "en");
    const text = status === "stopped" ? `🔗 ${fill(c.stopped, { note: out.note ?? "" })}` : `🔗 ${c.title}: ${c.status.active.toLowerCase()} · ${linkUrl(out.slug)}`;
    await sendPartnerMessage(db, actor, out.partnerId, "us", text).catch(() => null);
  }
  return out;
}

/** The supplier's packages that may show on its link: checked and listed by us (live). */
async function linkItems(db: DbOrTx, partnerId: string) {
  return db
    .select({ item: whiteLabelItems, title: offerings.title, lang: offerings.lang })
    .from(whiteLabelItems)
    .innerJoin(offerings, eq(offerings.id, whiteLabelItems.offeringId))
    .where(and(eq(whiteLabelItems.partnerId, partnerId), eq(whiteLabelItems.status, "live"), eq(offerings.status, "confirmed")))
    .orderBy(asc(whiteLabelItems.createdAt));
}

/**
 * The public page behind /l/<slug>: the supplier (name, country, language) and its packages at its own prices.
 * Null when the link does not exist, is paused or stopped, or the supplier is not active or has not signed.
 */
export async function publicLink(db: DbOrTx, slug: string) {
  const [row] = await db.select({ link: salesLinks, partner: partners }).from(salesLinks).innerJoin(partners, eq(partners.id, salesLinks.partnerId)).where(eq(salesLinks.slug, slug.toLowerCase().slice(0, 60)));
  if (!row || row.link.status !== "active" || row.partner.status !== "active") return null;
  if (!(await signedPartners(db)).has(row.partner.id)) return null;
  const items = await linkItems(db, row.partner.id);
  return {
    link: row.link,
    supplier: { id: row.partner.id, name: row.partner.name, country: row.partner.country, locale: row.partner.locale, demo: row.partner.demo },
    packages: items.map(({ item, title }) => ({ item, title, terms: linkTerms(item) })),
  };
}

/** One page open (no personal data). */
export async function countVisit(db: DbOrTx, linkId: string, now = new Date()) {
  await db.update(salesLinks).set({ visits: sql`${salesLinks.visits} + 1`, lastVisitAt: now }).where(eq(salesLinks.id, linkId));
}

/**
 * The share an order carries (called by createOrder for a white-label package). Through the supplier's own active
 * link, or by a customer that supplier brought before: its own price and SALES_LINK_FEE_PCT. Otherwise null (normal).
 */
export async function linkOrderTerms(db: DbOrTx, it: Item, opts: { link?: string | null; orgId?: string | null }) {
  if (opts.link) {
    const [l] = await db.select().from(salesLinks).where(eq(salesLinks.slug, opts.link.toLowerCase().slice(0, 60)));
    if (!l || l.partnerId !== it.partnerId) throw new AppError(400, "bad_link", "this package is not on that sales link");
    if (l.status !== "active") throw new AppError(409, "link_off", "this sales link is not active");
    return { ...linkTerms(it), salesLinkId: l.id };
  }
  if (opts.orgId) {
    const [o] = await db.select({ by: organizations.broughtByPartnerId }).from(organizations).where(eq(organizations.id, opts.orgId));
    if (o?.by && o.by === it.partnerId) return { ...linkTerms(it), salesLinkId: null };
  }
  return null;
}

/** The supplier's own view: its link, what shows on it, what waits, and what it brought (orders, value). */
export async function linkForPartner(db: Db, actor: Actor, partnerId: string) {
  const link = await ensureLink(db, actor, partnerId);
  const [shown, waiting, signed, stats] = await Promise.all([
    linkItems(db, partnerId),
    db
      .select({ title: offerings.title, status: whiteLabelItems.status, note: whiteLabelItems.note })
      .from(whiteLabelItems)
      .innerJoin(offerings, eq(offerings.id, whiteLabelItems.offeringId))
      .where(and(eq(whiteLabelItems.partnerId, partnerId), inArray(whiteLabelItems.status, ["draft", "rejected", "hidden"]))),
    signedPartners(db),
    linkStats(db, [link.id]),
  ]);
  const s = stats.get(link.id) ?? { orders: 0, won: 0, valueEur: 0 };
  return { link, url: linkUrl(link.slug), shown: shown.map(({ item, title }) => ({ item, title, terms: linkTerms(item) })), waiting, signed: signed.has(partnerId), ...s, visits: link.visits, feePct: SALES_LINK_FEE_PCT, normalPct: ROOM_FEE_PCT };
}

async function linkStats(db: DbOrTx, ids: string[]) {
  const out = new Map<string, { orders: number; won: number; valueEur: number }>();
  if (!ids.length) return out;
  const rows = await db
    .select({ id: orders.salesLinkId, orders: sql<number>`count(*)::int`, won: sql<number>`count(*) filter (where ${orders.status} in ('signed','converted'))::int`, value: sql<number>`coalesce(sum(coalesce(${orders.priceEur},0) + coalesce(${orders.monthlyEur},0) * 12) filter (where ${orders.status} <> 'rejected'),0)::int` })
    .from(orders)
    .where(inArray(orders.salesLinkId, ids))
    .groupBy(orders.salesLinkId);
  for (const r of rows) out.set(r.id!, { orders: r.orders, won: r.won, valueEur: r.value });
  return out;
}

/** Cockpit › Supplier packages › Sales links: every link with visits, orders and value; demo suppliers last. */
export async function linkBoard(db: Db) {
  const rows = await db.select({ link: salesLinks, supplier: partners.name, demo: partners.demo, partnerStatus: partners.status }).from(salesLinks).innerJoin(partners, eq(partners.id, salesLinks.partnerId)).orderBy(asc(partners.demo), desc(salesLinks.visits));
  const [stats, signed, live] = await Promise.all([
    linkStats(db, rows.map((r) => r.link.id)),
    signedPartners(db),
    db.select({ p: whiteLabelItems.partnerId, n: sql<number>`count(*)::int` }).from(whiteLabelItems).where(eq(whiteLabelItems.status, "live")).groupBy(whiteLabelItems.partnerId),
  ]);
  const liveOf = new Map(live.map((x) => [x.p, x.n]));
  return rows.map((r) => ({ ...r, url: linkUrl(r.link.slug), packages: liveOf.get(r.link.partnerId) ?? 0, signed: signed.has(r.link.partnerId), ...(stats.get(r.link.id) ?? { orders: 0, won: 0, valueEur: 0 }) }));
}

/** KPI for the cockpit: orders that came through suppliers' own links in the last 30 days (real ones only). */
export async function linkOrders30(db: DbOrTx, now = new Date()) {
  const [r] = await db.select({ n: sql<number>`count(*)::int` }).from(orders).where(and(isNotNull(orders.salesLinkId), eq(orders.demo, false), gt(orders.createdAt, new Date(now.getTime() - 30 * 86400000))));
  return r?.n ?? 0;
}

/* ───────────── In the supplier's chat ───────────── */

const LINK_RE = /(sales ?link|my link|selling link|link di vendita|mio link|verkaufslink|mein link|لینک فروش|لینک من)/i;
export const wantsLink = (text: string) => LINK_RE.test(text) && text.length < 160;

/** "My sales link" in the supplier's chat: the link, what is on it and what it brought, in its language. */
export async function linkTurn(db: Db, actor: Actor, partnerId: string, lang: string, text: string) {
  if (!wantsLink(text)) return null;
  const v = await linkForPartner(db, actor, partnerId);
  const c = salesLinkCopy(lang);
  if (v.link.status !== "active") return { text: fill(c.chatOff, { status: c.status[v.link.status as LinkStatus].toLowerCase(), url: v.url }), cards: [] };
  return { text: fill(c.chat, { url: v.url, n: v.shown.length, visits: v.visits, orders: v.orders, pct: v.feePct }), cards: [] };
}

export async function salesLinkOfPartner(db: DbOrTx, partnerId: string) {
  const [l] = await db.select().from(salesLinks).where(eq(salesLinks.partnerId, partnerId));
  return l ?? null;
}
