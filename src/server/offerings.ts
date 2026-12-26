import { randomBytes } from "node:crypto";
import { and, asc, desc, eq, inArray, ne } from "drizzle-orm";
import { z } from "zod";
import { ROOM_FEE_PCT } from "@/config/delivery-seeds";
import { offeringsCopy } from "@/config/offerings-copy";
import { SOLUTION_GROUPS } from "@/config/site-structure";
import type { Db, DbOrTx } from "@/db";
import { marketplaceListings, offerings, organizations, partners, partnerServices, personaFacts, whiteLabelItems } from "@/db/schema";
import type { L, Product } from "@/mock/site";
import { llm, llmEnabled } from "@/providers/llm";
import { type Actor, actorRef } from "./actor";
import { AppError, notFound } from "./errors";
import { audit, emit } from "./events";
import { sendPartnerMessage } from "./partners";
import { translatePrompt } from "./room-translate";

/*
 * Packages from a company's Persona (Javad 2026-12-17). Every company that works with us (supplier or customer) turns
 * what it offers into package cards with its own Persona: drafts from what the Persona already knows (price list,
 * offer facts), then one short question at a time in the chat (or the Face tab) until each card is complete, then the
 * company's own Confirm. Nothing strategic goes on a card: only what the company sells, to whom, the result and price.
 *
 *  - Supplier: a confirmed card becomes its price-list row (partner_services, used for matching) AND a white-label
 *    draft: name, brand, links, emails and phones removed, our share added, mapped to one of our solution groups.
 *    Our check (Cockpit › Supplier packages, 1 working day, ops-watch) publishes it on /market; an order of it goes to
 *    that supplier only (room-work package path). A supplier change sends a live item back to our check.
 *  - Customer: the confirmed cards are the analysis base (Cockpit › Supplier packages › What customers offer): which
 *    processes and industries our customers work in, where our solutions fit their own process.
 */

const day = 24 * 3600 * 1000;
export const WL_PREFIX = "wl-";
export const WL_REVIEW_HOURS = 24;
export type Side = "supplier" | "customer";
export type Field = "includes" | "outcome" | "forWhom" | "price";
export const PRICE_MODELS = ["fixed", "monthly", "hourly", "quote"] as const;
type Offering = typeof offerings.$inferSelect;
type Item = typeof whiteLabelItems.$inferSelect;

/* ───────────── Pure helpers ───────────── */

/** What a card still needs before the company can confirm it (suppliers also need price and days). */
export function missingOf(o: Pick<Offering, "includes" | "outcome" | "forWhom" | "priceModel" | "priceEur" | "deliveryDays">, side: Side, skipped: Field[] = []): Field[] {
  const out: Field[] = [];
  if (!o.includes.length) out.push("includes");
  if (!o.outcome?.trim()) out.push("outcome");
  if (!o.forWhom?.trim() && !skipped.includes("forWhom")) out.push("forWhom");
  if (side === "supplier" && (!o.deliveryDays || (o.priceModel !== "quote" && !o.priceEur))) out.push("price");
  return out;
}
/** Fields the company must fill before Confirm (for whom may stay empty). */
export const blocking = (o: Parameters<typeof missingOf>[0], side: Side) => missingOf(o, side, ["forWhom"]);

// APQC level-1 process an offer serves, from its words (any of our languages); the team corrects it in the cockpit.
const PROCESS_WORDS: [string, RegExp][] = [
  ["3.0", /\b(marketing|sales\b|sell|leads?\b|lead gen|seo\b|ads?\b|advertis|social media|campaign|campagn|newsletter|quot(e|ing)\b|offert|preventiv|vendit|vertrieb|werbung|angebot|kunden ?gewinn)|فروش|بازاریابی|تبلیغ|سئو|مشتری‌یابی/i],
  ["6.0", /\b(customer service|support|helpdesk|call cent|answering|chat ?bot|assistenza|kundenservice|kundendienst)|پشتیبانی|خدمات مشتری|پاسخ‌گو/i],
  ["8.0", /\b(it|software|web ?site|website|web|app|cloud|server|hosting|automation|automazion|automatisier|crm|erp|ai|integration|integrazion|data|dati|daten|cyber|security|sicurezza|sicherheit|network|rete)\b|نرم‌افزار|وب|سایت|اتوماسیون|هوش مصنوعی|امنیت|داده/i],
  ["9.0", /\b(accounting|bookkeep|invoice|invoic|tax|payroll|contabil|fattur|fiscal|buchhalt|steuer|lohn|finance|finanz)|حسابداری|مالیات|فاکتور|حقوق و دستمزد|مالی/i],
  ["11.0", /\b(gdpr|privacy|compliance|legal|law|audit|iso|certif|nis2|ai act|normativ|conformit|recht|datenschutz)|قانون|حقوقی|انطباق|گواهی|حریم/i],
  ["7.0", /\b(recruit|hiring|training|hr\b|human resources|staff|formazion|selezione|personal|schulung|weiterbildung)|استخدام|آموزش|منابع انسانی/i],
  ["4.0", /\b(logistic|shipping|transport|warehouse|procure|purchas|supply|acquist|magazzin|einkauf|lager|spedizion)|حمل|انبار|خرید|تأمین/i],
  ["10.0", /\b(maintenance|repair|install|plant|machine|manutenzion|impiant|wartung|anlage|reparatur)|تعمیر|نصب|نگهداری|تأسیسات/i],
  ["2.0", /\b(design|product development|prototype|engineering|progettazion|entwicklung|konstruktion)|طراحی|توسعه محصول|مهندسی/i],
  ["1.0", /\b(strategy|consulting|business plan|strateg|consulenz|beratung)|استراتژی|مشاوره|راهبرد/i],
];
export function guessProcess(text: string): string | null {
  return PROCESS_WORDS.find(([, re]) => re.test(text))?.[0] ?? null;
}

// our five solution groups by process (SOLUTION_GROUPS ids); anything else lands under "service" for the reviewer
const GROUP_OF: Record<string, string> = { "3.0": "sales", "6.0": "service", "5.0": "service", "8.0": "service", "9.0": "money", "4.0": "money", "11.0": "law", "7.0": "team", "1.0": "team" };
export const groupOf = (process: string | null) => (process && GROUP_OF[process] && SOLUTION_GROUPS.some((g) => g.id === GROUP_OF[process]) ? GROUP_OF[process] : (SOLUTION_GROUPS.find((g) => g.id === "service")?.id ?? SOLUTION_GROUPS[0].id));

/** Our sale price: the supplier's price plus our share (ROOM_FEE_PCT of the sale price), rounded up to €10. */
export const salePrice = (cost: number, feePct = ROOM_FEE_PCT) => Math.ceil(cost / (1 - feePct / 100) / 10) * 10;

const digits = (t: string) => t.replace(/[۰-۹]/g, (d) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(d))).replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d)));
/** "€600 fixed, 10 days" / "150 € al mese, 5 giorni" / "on quote, 7 days" → price model, price, days (null when unreadable). */
export function parsePrice(text: string): { priceModel: (typeof PRICE_MODELS)[number]; priceEur: number | null; deliveryDays: number } | null {
  const t = digits(text).toLowerCase();
  const days = t.match(/(\d+)\s*(?:working )?(?:days?|giorni|giorno|gg|tage?n?|werktage?|روز)/i);
  if (!days || !(Number(days[1]) >= 1)) return null;
  const quote = /on quote|quote|preventivo|su richiesta|auf anfrage|nach angebot|استعلام|توافقی/.test(t);
  const price = t.match(/(?:€|eur(?:o)?s?\s*)\s*(\d[\d.,]*)|(\d[\d.,]*)\s*(?:€|eur|euro|یورو)/i);
  if (!price && !quote) return null;
  const priceEur = price ? Math.round(Number((price[1] ?? price[2]).replace(/[.,](?=\d{3}\b)/g, "").replace(",", "."))) : null;
  if (price && !(priceEur! >= 1)) return null;
  const priceModel = !price ? "quote" : /per hour|\/\s*h\b|hourly|all.?ora|orari|stunde|stündlich|ساعتی|در ساعت/.test(t) ? "hourly" : /per month|a month|monthly|\/\s*mo|al mese|mensil|monat|ماهانه|در ماه/.test(t) ? "monthly" : "fixed";
  return { priceModel, priceEur, deliveryDays: Math.min(365, Number(days[1])) };
}

/** "a, b; c" or one per line → clean list items. */
export const splitItems = (text: string) =>
  text
    .split(/\n|;|،|,(?!\d)/)
    .map((x) => x.replace(/^\s*(?:[-•*]+|\d+[.)])\s+/, "").trim())
    .filter((x) => x.length >= 2)
    .slice(0, 12)
    .map((x) => x.slice(0, 200));

/* ───────────── White-label: no name, no brand, no contacts ───────────── */

const GENERIC = new Set(["srl", "s.r.l.", "spa", "s.p.a.", "snc", "sas", "gmbh", "ag", "kg", "ug", "ltd", "llc", "inc", "co", "and", "the", "und", "di", "de", "del", "della", "von", "studio", "group", "gruppo", "solutions", "solution", "services", "service", "servizi", "digital", "consulting", "consulenza", "italia", "italy", "germany", "deutschland", "web", "tech", "partner", "partners", "company", "agency", "agenzia", "www", "com", "net", "org", "info"]);

/** Words that would reveal the supplier: its names (whole and distinctive words) and the stems of its web and mail domains. */
export function brandTerms(names: (string | null | undefined)[], links: string[] = [], emails: string[] = []) {
  const out = new Set<string>();
  for (const n of names) {
    const name = n?.trim();
    if (!name) continue;
    if (name.length >= 3) out.add(name.toLowerCase());
    for (const w of name.toLowerCase().split(/[\s,.&/+-]+/)) if (w.length >= 4 && !GENERIC.has(w)) out.add(w);
  }
  const stem = (host: string) => host.replace(/^www\./, "").split(".").slice(0, -1).join(".");
  for (const l of links) {
    try {
      const s = stem(new URL(l.startsWith("http") ? l : `https://${l}`).hostname.toLowerCase());
      if (s.length >= 4 && !/(linkedin|github|behance|dribbble|google|facebook|instagram|youtube|medium|upwork|fiverr|notion|drive)/.test(s)) out.add(s);
    } catch {
      // not a link
    }
  }
  for (const e of emails) {
    const host = e.split("@")[1]?.toLowerCase();
    const s = host ? stem(host) : "";
    if (s.length >= 4 && !/^(gmail|googlemail|outlook|hotmail|yahoo|libero|icloud|gmx|web|proton|protonmail|live|aol|tiscali|virgilio|alice|pec)$/.test(s)) out.add(s);
  }
  return [...out].sort((a, b) => b.length - a.length);
}

const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
/** Removes names, brand words, links, emails, phones and ®/™ from a text; says what it removed. */
export function scrub(text: string, terms: string[]): { text: string; found: string[] } {
  const found: string[] = [];
  let t = text;
  const take = (re: RegExp, label: (m: string) => string) => {
    t = t.replace(re, (m) => {
      found.push(label(m));
      return " ";
    });
  };
  take(/\b[\w.+-]+@[\w-]+(\.[\w-]+)+\b/g, (m) => `email ${m}`);
  take(/\bhttps?:\/\/\S+|\bwww\.\S+|\b[\w-]+\.(?:com|it|de|net|org|eu|io|ai|co|info|biz|shop|store)\b(?:\/\S*)?/gi, (m) => `link ${m}`);
  take(/\+?\d[\d\s/.()-]{6,}\d/g, (m) => (m.replace(/\D/g, "").length >= 8 ? `phone ${m.trim()}` : m));
  t = t.replace(/ (\d[\d\s/.()-]{6,}\d) /g, " $1 ");
  for (const term of terms) take(new RegExp(`(?<![\\p{L}\\d])${esc(term)}(?![\\p{L}\\d])`, "giu"), (m) => `name ${m}`);
  take(/[®™©]/g, (m) => `mark ${m}`);
  // a "phone" that was really a short number is put back unchanged (take() returned it), so only real finds count
  const real = found.filter((f) => !/^\d/.test(f));
  // a word left hanging where a name or contact was ("support at", "a cura di") goes too
  if (real.length) t = t.replace(/\s+(at|by|from|with|see|contact|call|via|di|da|a cura di|con|presso|vedi|contatta|von|bei|mit|siehe|unter|از|با|توسط)\s*([,.;:]|$)/giu, "$2");
  const clean = t.replace(/\s+([,.;:!?)])/g, "$1").replace(/\(\s*\)/g, "").replace(/\s{2,}/g, " ").replace(/^[\s,.;:–-]+|[\s,;:–-]+$/g, "").trim();
  return { text: clean, found: [...new Set(real)] };
}

/** What still gives the supplier away in a set of texts (empty = clean). */
export const leaksIn = (texts: string[], terms: string[]) => [...new Set(texts.flatMap((x) => scrub(x, terms).found))];

/* ───────────── Reading ───────────── */

async function sideOf(db: DbOrTx, orgId: string): Promise<{ side: Side; partnerId: string | null }> {
  const [p] = await db.select({ id: partners.id }).from(partners).where(eq(partners.orgId, orgId));
  return p ? { side: "supplier", partnerId: p.id } : { side: "customer", partnerId: null };
}

export type OfferingView = Offering & { missing: Field[]; item: { status: string; note: string | null; slug: string } | null };

/** A company's package cards (not removed), each with what it still misses and, for suppliers, our listing status. */
export async function offeringsOf(db: DbOrTx, orgId: string): Promise<OfferingView[]> {
  const rows = await db.select().from(offerings).where(and(eq(offerings.orgId, orgId), ne(offerings.status, "removed"))).orderBy(asc(offerings.createdAt));
  const items = rows.length ? await db.select().from(whiteLabelItems).where(inArray(whiteLabelItems.offeringId, rows.map((r) => r.id))) : [];
  return rows.map((o) => {
    const i = items.find((x) => x.offeringId === o.id);
    return { ...o, missing: missingOf(o, o.side as Side), item: i ? { status: i.status, note: i.note, slug: i.slug } : null };
  });
}

/* ───────────── Drafts from the Persona ───────────── */

const norm = (s: string) => s.trim().toLowerCase().replace(/\s+/g, " ");

/**
 * One draft card per thing the Persona already knows the company sells: its price-list rows (suppliers) and its active
 * offer facts. A source row that already has a card (or a card with the same name) is skipped.
 */
export async function draftFromPersona(db: Db, actor: Actor, orgId: string, lang: string) {
  const { side, partnerId } = await sideOf(db, orgId);
  const [have, facts, services] = await Promise.all([
    db.select({ title: offerings.title, sourceKey: offerings.sourceKey }).from(offerings).where(eq(offerings.orgId, orgId)),
    db.select().from(personaFacts).where(and(eq(personaFacts.orgId, orgId), eq(personaFacts.kind, "offer"), eq(personaFacts.status, "active"))).orderBy(asc(personaFacts.createdAt)),
    partnerId ? db.select().from(partnerServices).where(and(eq(partnerServices.partnerId, partnerId), eq(partnerServices.active, true))).orderBy(asc(partnerServices.createdAt)) : Promise.resolve([]),
  ]);
  const keys = new Set(have.map((h) => h.sourceKey).filter(Boolean));
  const titles = new Set(have.map((h) => norm(h.title)));
  const rows: (typeof offerings.$inferInsert)[] = [];
  const add = (r: Omit<typeof offerings.$inferInsert, "orgId" | "partnerId" | "side" | "lang" | "createdBy">) => {
    if ((r.sourceKey && keys.has(r.sourceKey)) || titles.has(norm(r.title))) return;
    titles.add(norm(r.title));
    rows.push({ ...r, orgId, partnerId, side, lang, process: r.process ?? guessProcess(r.title), createdBy: actorRef(actor) });
  };
  for (const s of services) add({ title: s.title, source: "service", sourceKey: `service:${s.id}`, priceModel: s.priceModel, priceEur: s.priceEur, deliveryDays: s.deliveryDays, partnerServiceId: s.id, process: guessProcess(`${s.title} ${s.skills.join(" ")}`) });
  for (const f of facts) add({ title: f.title.slice(0, 200), outcome: null, includes: f.detail ? splitItems(f.detail) : [], source: "persona", sourceKey: `fact:${f.id}`, process: guessProcess(`${f.title} ${f.detail ?? ""}`) });
  if (!rows.length) return [];
  return db.transaction(async (tx) => {
    const made = await tx.insert(offerings).values(rows).returning();
    await audit(tx, actor, "offering.drafted", { type: "organization", id: orgId }, null, { side, n: made.length, titles: made.map((m) => m.title) });
    return made;
  });
}

export const offeringInput = z.object({
  title: z.string().trim().min(2).max(200),
  includes: z.array(z.string().trim().min(1).max(200)).max(12).default([]),
  outcome: z.string().trim().max(400).nullish(),
  forWhom: z.string().trim().max(300).nullish(),
  priceModel: z.enum(PRICE_MODELS).default("fixed"),
  priceEur: z.number().int().min(1).max(1_000_000).nullish(),
  deliveryDays: z.number().int().min(1).max(365).nullish(),
});

/** A card the company writes itself (Face tab or the chat's first answer). */
export async function addOffering(db: Db, actor: Actor, orgId: string, lang: string, raw: unknown, source = "chat") {
  const v = offeringInput.parse(raw);
  const { side, partnerId } = await sideOf(db, orgId);
  return db.transaction(async (tx) => {
    const [row] = await tx.insert(offerings).values({ ...v, orgId, partnerId, side, lang, source, process: guessProcess(`${v.title} ${v.includes.join(" ")} ${v.outcome ?? ""}`), createdBy: actorRef(actor) }).returning();
    await audit(tx, actor, "offering.added", { type: "offering", id: row.id }, null, v);
    return row;
  });
}

/** Changes the company makes to its own card; a confirmed card goes back to draft (it confirms again). */
export async function updateOffering(db: Db, actor: Actor, orgId: string, id: string, raw: unknown) {
  // only the fields sent change (the schema's defaults must not wipe the others)
  const parsed = offeringInput.partial().parse(raw);
  const sent = new Set(Object.keys((raw ?? {}) as object));
  const v = Object.fromEntries(Object.entries(parsed).filter(([k]) => sent.has(k))) as typeof parsed;
  return db.transaction(async (tx) => {
    const [old] = await tx.select().from(offerings).where(and(eq(offerings.id, id), eq(offerings.orgId, orgId), ne(offerings.status, "removed")));
    if (!old) throw notFound("offering");
    const process = v.title || v.includes || v.outcome ? guessProcess(`${v.title ?? old.title} ${(v.includes ?? old.includes).join(" ")} ${v.outcome ?? old.outcome ?? ""}`) ?? old.process : old.process;
    // a changed card is private again until the company confirms and shows it again
    const [row] = await tx.update(offerings).set({ ...v, process, status: "draft", public: false, publicAt: null, updatedAt: new Date() }).where(eq(offerings.id, id)).returning();
    await audit(tx, actor, "offering.updated", { type: "offering", id }, { status: old.status }, v);
    return row;
  });
}

/**
 * The customer shows (or hides) one confirmed package to outside AI assistants (Javad 2026-12-17): it then appears in
 * the catalogue API and MCP list_packages with the company's name. Suppliers' packages stay white-label (ours only).
 */
export async function setOfferingPublic(db: Db, actor: Actor, orgId: string, id: string, on: boolean) {
  return db.transaction(async (tx) => {
    const [o] = await tx.select().from(offerings).where(and(eq(offerings.id, id), eq(offerings.orgId, orgId)));
    if (!o) throw notFound("offering");
    if (o.side !== "customer") throw new AppError(409, "white_label", "supplier packages are offered by us, white-label");
    if (on && o.status !== "confirmed") throw new AppError(409, "not_confirmed", "confirm the package first");
    const [row] = await tx.update(offerings).set({ public: on, publicAt: on ? new Date() : null, updatedAt: new Date() }).where(eq(offerings.id, id)).returning();
    await emit(tx, actor, "offering.visibility", { type: "offering", id }, { orgId, title: o.title, public: on });
    await audit(tx, actor, "offering.visibility", { type: "offering", id }, { public: o.public }, { public: on });
    return row;
  });
}

export async function removeOffering(db: Db, actor: Actor, orgId: string, id: string) {
  await db.transaction(async (tx) => {
    const [row] = await tx.update(offerings).set({ status: "removed", updatedAt: new Date() }).where(and(eq(offerings.id, id), eq(offerings.orgId, orgId))).returning();
    if (!row) throw notFound("offering");
    // a supplier's removed package leaves our catalogue at once
    const [it] = await tx.update(whiteLabelItems).set({ status: "hidden", note: "removed by the supplier", updatedAt: new Date() }).where(and(eq(whiteLabelItems.offeringId, id), inArray(whiteLabelItems.status, ["draft", "live"]))).returning();
    if (it) await emit(tx, actor, "white_label.withdrawn", { type: "white_label_item", id: it.id }, { slug: it.slug, by: "supplier" });
    await audit(tx, actor, "offering.removed", { type: "offering", id }, { status: row.status }, null);
  });
}

/* ───────────── Confirm: the company's yes ───────────── */

async function supplierTerms(db: DbOrTx, partnerId: string) {
  const [p] = await db.select().from(partners).where(eq(partners.id, partnerId));
  if (!p) throw notFound("partner");
  const [org] = p.orgId ? await db.select({ name: organizations.name }).from(organizations).where(eq(organizations.id, p.orgId)) : [];
  const sites = p.orgId ? await db.select({ title: personaFacts.title }).from(personaFacts).where(and(eq(personaFacts.orgId, p.orgId), eq(personaFacts.status, "active"))) : [];
  const links = [...p.links, ...sites.flatMap((s) => s.title.match(/\b(?:https?:\/\/)?(?:www\.)?[\w-]+\.[a-z]{2,}\b/gi) ?? [])];
  return { partner: p, terms: brandTerms([p.name, p.billingName, org?.name], links, [p.email]) };
}

/** The white-label card for an offering: texts without the supplier, our group, our price. */
export function whiteLabelOf(o: Offering, terms: string[]) {
  const name = scrub(o.title, terms);
  const outcome = scrub(o.outcome ?? "", terms);
  const includes = o.includes.map((x) => scrub(x, terms));
  const cost = o.priceEur ?? null;
  return {
    name: { [o.lang]: name.text || o.title.replace(/\S+/g, "…") },
    outcome: outcome.text ? { [o.lang]: outcome.text } : {},
    includes: includes.filter((x) => x.text).map((x) => ({ [o.lang]: x.text })),
    leaks: [...new Set([...name.found, ...outcome.found, ...includes.flatMap((x) => x.found)])],
    group: groupOf(o.process),
    costModel: o.priceModel,
    costEur: cost,
    priceEur: cost && (o.priceModel === "fixed" || o.priceModel === "hourly") ? (o.priceModel === "fixed" ? salePrice(cost) : 0) : 0,
    monthlyEur: cost && o.priceModel === "monthly" ? salePrice(cost) : 0,
    deliveryDays: o.deliveryDays,
    process: o.process,
  };
}

/**
 * The company confirms its card. Supplier: the card becomes its price-list row and a white-label draft that waits for
 * our check (a live item goes back to the check). Customer: the card counts in the analysis.
 */
export async function confirmOffering(db: Db, actor: Actor, orgId: string, id: string) {
  const r = await db.transaction(async (tx) => {
    const [o] = await tx.select().from(offerings).where(and(eq(offerings.id, id), eq(offerings.orgId, orgId), ne(offerings.status, "removed"))).for("update");
    if (!o) throw notFound("offering");
    const side = o.side as Side;
    const miss = blocking(o, side);
    if (miss.length) throw new AppError(409, "incomplete", `missing: ${miss.join(", ")}`);
    let serviceId = o.partnerServiceId;
    let item: Item | null = null;
    if (side === "supplier" && o.partnerId) {
      // its price list (matching for missions and jobs reads it): one row per card
      const svc = { title: o.title, priceModel: o.priceModel === "quote" ? "fixed" : o.priceModel, priceEur: o.priceEur ?? 0, deliveryDays: o.deliveryDays ?? 1, active: true };
      if (serviceId) await tx.update(partnerServices).set(svc).where(and(eq(partnerServices.id, serviceId), eq(partnerServices.partnerId, o.partnerId)));
      else if (o.priceEur) serviceId = (await tx.insert(partnerServices).values({ ...svc, partnerId: o.partnerId }).returning({ id: partnerServices.id }))[0].id;
      const { partner, terms } = await supplierTerms(tx, o.partnerId);
      const wl = whiteLabelOf(o, terms);
      const [had] = await tx.select().from(whiteLabelItems).where(eq(whiteLabelItems.offeringId, o.id));
      if (had) {
        // a change after our check goes back to the check; the reviewer's own text edits are replaced by the supplier's new card
        [item] = await tx.update(whiteLabelItems).set({ ...wl, group: had.status === "live" || had.status === "hidden" ? had.group : wl.group, industries: had.industries, countries: had.countries, lang: o.lang, status: "draft", note: had.status === "live" ? "changed by the supplier: was live" : had.note, updatedAt: new Date() }).where(eq(whiteLabelItems.id, had.id)).returning();
      } else {
        [item] = await tx.insert(whiteLabelItems).values({ ...wl, offeringId: o.id, partnerId: o.partnerId, slug: `${WL_PREFIX}${randomBytes(3).toString("hex")}`, lang: o.lang, countries: partner.country ? [partner.country] : [] }).returning();
      }
      await emit(tx, actor, "white_label.drafted", { type: "white_label_item", id: item.id }, { supplier: partner.name, title: o.title, group: item.group, priceEur: item.priceEur, monthlyEur: item.monthlyEur, leaks: item.leaks.length, again: Boolean(had) });
    }
    const [row] = await tx.update(offerings).set({ status: "confirmed", confirmedAt: new Date(), partnerServiceId: serviceId, updatedAt: new Date() }).where(eq(offerings.id, o.id)).returning();
    await emit(tx, actor, "offering.confirmed", { type: "offering", id: o.id }, { orgId, side, title: o.title, process: o.process, item: item?.slug ?? null });
    await audit(tx, actor, "offering.confirmed", { type: "offering", id: o.id }, { status: o.status }, { status: "confirmed", partnerServiceId: serviceId, item: item?.id ?? null });
    return { offering: row, item };
  });
  return r;
}

/* ───────────── Guided packaging in the chat ───────────── */

export type PackCard = { type: "offerings"; data: { id: string; title: string; includes: string[]; outcome: string | null; forWhom: string | null; price: string | null; missing: Field[]; status: string }[]; side: Side };
type Turn = { text: string; cards: ({ type: "choices"; options: string[] } | PackCard)[] };

const PACK_RE = /(package|packag|pacchett|paket|بسته)/i;
export const wantsPackages = (text: string, lang: string) => text.trim() === offeringsCopy(lang).ask || (PACK_RE.test(text) && text.length < 160 && /(make|turn|create|build|my|crea|trasform|miei|nostri|erstell|meine|unsere|anleg|بساز|تبدیل|من|ما)/i.test(text));

const question = (lang: string, f: Field, title: string) => offeringsCopy(lang).q[f].replace("{t}", title);
const priceLabel = (o: Offering, lang: string) => (o.priceModel === "quote" ? offeringsCopy(lang).model.quote : o.priceEur ? `€${o.priceEur} ${offeringsCopy(lang).model[o.priceModel as (typeof PRICE_MODELS)[number]] ?? ""}${o.deliveryDays ? ` · ${o.deliveryDays}d` : ""}` : null);

export async function packCard(db: DbOrTx, orgId: string, lang: string): Promise<PackCard> {
  const list = await offeringsOf(db, orgId);
  const { side } = await sideOf(db, orgId);
  return { type: "offerings", side, data: list.map((o) => ({ id: o.id, title: o.title, includes: o.includes, outcome: o.outcome, forWhom: o.forWhom, price: priceLabel(o, lang), missing: blocking(o, side), status: o.item?.status === "draft" ? "review" : (o.item?.status ?? o.status) })) };
}

/** Which card and field the last question was about (questions always end the assistant's message). */
async function askedAbout(db: DbOrTx, orgId: string, lang: string, lastBot: string | undefined) {
  if (!lastBot) return null;
  const c = offeringsCopy(lang);
  if (lastBot.trim().endsWith(c.first)) return { first: true as const };
  const drafts = await db.select().from(offerings).where(and(eq(offerings.orgId, orgId), eq(offerings.status, "draft")));
  for (const o of drafts) for (const f of ["includes", "outcome", "forWhom", "price"] as Field[]) if (lastBot.trim().endsWith(question(lang, f, o.title))) return { first: false as const, offering: o, field: f };
  return null;
}

/** The next question still open (skipped "for whom" is remembered per conversation by the skip itself: forWhom = "–"). */
async function nextQuestion(db: DbOrTx, orgId: string, lang: string, side: Side, lead: string): Promise<Turn> {
  const c = offeringsCopy(lang);
  const drafts = await db.select().from(offerings).where(and(eq(offerings.orgId, orgId), eq(offerings.status, "draft"))).orderBy(asc(offerings.createdAt));
  for (const o of drafts) {
    const f = missingOf(o, side)[0];
    if (f) return { text: `${lead ? `${lead}\n\n` : ""}${question(lang, f, o.title)}`, cards: f === "forWhom" ? [{ type: "choices", options: [c.skip] }] : [] };
  }
  return { text: `${lead ? `${lead}\n\n` : ""}${side === "supplier" ? c.done.supplier : c.done.customer}`, cards: [await packCard(db, orgId, lang)] };
}

/**
 * One turn of "Turn my services into packages". Null when the message is not part of it. Answers are the company's own
 * words, saved on its draft card; nothing leaves the draft without the company's Confirm on the card.
 */
export async function packTurn(db: Db, actor: Actor, orgId: string, lang: string, text: string, lastBot: string | undefined): Promise<Turn | null> {
  const c = offeringsCopy(lang);
  const { side } = await sideOf(db, orgId);
  const asked = await askedAbout(db, orgId, lang, lastBot);
  const answer = text.trim().slice(0, 1200);
  if (!asked) {
    if (!wantsPackages(text, lang)) return null;
    const made = await draftFromPersona(db, actor, orgId, lang);
    const open = (await db.select({ id: offerings.id }).from(offerings).where(and(eq(offerings.orgId, orgId), eq(offerings.status, "draft")))).length;
    if (!open && !made.length) {
      const any = (await offeringsOf(db, orgId)).length;
      return any ? { text: side === "supplier" ? c.done.supplier : c.done.customer, cards: [await packCard(db, orgId, lang)] } : { text: c.first, cards: [] };
    }
    return nextQuestion(db, orgId, lang, side, made.length ? c.intro.replace("{n}", String(made.length)) : "");
  }
  if (asked.first) {
    // "Website redesign, €600, 10 days": the first card from one sentence
    const p = parsePrice(answer);
    const title = answer.split(/[,;،:]|\s[–-]\s/)[0].trim().slice(0, 200);
    if (title.length < 2) return { text: c.first, cards: [] };
    await addOffering(db, actor, orgId, lang, { title, ...(p ? { priceModel: p.priceModel, priceEur: p.priceEur, deliveryDays: p.deliveryDays } : {}) });
    return nextQuestion(db, orgId, lang, side, "");
  }
  const { offering: o, field } = asked;
  const set: Partial<typeof offerings.$inferInsert> = {};
  if (field === "includes") set.includes = splitItems(answer);
  else if (field === "outcome") set.outcome = answer.slice(0, 400);
  else if (field === "forWhom") set.forWhom = answer === c.skip ? "–" : answer.slice(0, 300);
  else {
    const p = parsePrice(answer);
    if (!p) return { text: `${c.priceAgain}\n\n${question(lang, "price", o.title)}`, cards: [] };
    Object.assign(set, p);
  }
  if (field === "includes" && !set.includes?.length) return { text: question(lang, field, o.title), cards: [] };
  await db.transaction(async (tx) => {
    await tx.update(offerings).set({ ...set, process: field === "price" ? o.process : (guessProcess(`${o.title} ${(set.includes ?? o.includes).join(" ")} ${set.outcome ?? o.outcome ?? ""}`) ?? o.process), updatedAt: new Date() }).where(eq(offerings.id, o.id));
    await audit(tx, actor, "offering.answered", { type: "offering", id: o.id }, null, { field });
  });
  return nextQuestion(db, orgId, lang, side, "");
}

/* ───────────── Our check (Cockpit › Supplier packages) ───────────── */

export async function whiteLabelBoard(db: Db) {
  const rows = await db
    .select({ item: whiteLabelItems, offering: offerings, supplier: partners.name, supplierCountry: partners.country })
    .from(whiteLabelItems)
    .innerJoin(offerings, eq(offerings.id, whiteLabelItems.offeringId))
    .innerJoin(partners, eq(partners.id, whiteLabelItems.partnerId))
    .orderBy(desc(whiteLabelItems.updatedAt));
  return { review: rows.filter((r) => r.item.status === "draft"), live: rows.filter((r) => r.item.status === "live"), other: rows.filter((r) => r.item.status === "hidden" || r.item.status === "rejected") };
}

export const decisionInput = z.object({
  decision: z.enum(["live", "rejected", "hidden"]),
  note: z.string().trim().max(600).nullish(),
  name: z.string().trim().min(2).max(200).optional(),
  outcome: z.string().trim().max(400).optional(),
  includes: z.array(z.string().trim().min(1).max(200)).max(12).optional(),
  group: z.string().optional(),
  icon: z.string().trim().max(8).optional(),
  priceEur: z.number().int().min(0).max(1_000_000).optional(),
  monthlyEur: z.number().int().min(0).max(1_000_000).optional(),
  deliveryDays: z.number().int().min(1).max(365).optional(),
  industries: z.array(z.string().max(60)).max(40).optional(),
  countries: z.array(z.string().length(2)).max(40).optional(),
});

/**
 * Publish, reject or pause a white-label item, with the reviewer's edits (texts in the supplier's language, group,
 * price, where it is offered). Publishing needs a clean brand check, a price and delivery days. The supplier is told.
 */
export async function decideWhiteLabel(db: Db, actor: Actor, id: string, raw: unknown, opts: { translate?: boolean } = {}) {
  const v = decisionInput.parse(raw);
  const out = await db.transaction(async (tx) => {
    const [it] = await tx.select().from(whiteLabelItems).where(eq(whiteLabelItems.id, id)).for("update");
    if (!it) throw notFound("white-label item");
    const { partner, terms } = await supplierTerms(tx, it.partnerId);
    const lang = it.lang;
    const name = v.name !== undefined ? { [lang]: v.name } : it.name;
    const outcome = v.outcome !== undefined ? (v.outcome ? { [lang]: v.outcome } : {}) : it.outcome;
    const includes = v.includes !== undefined ? v.includes.map((x) => ({ [lang]: x })) : it.includes;
    const texts = [...Object.values(name), ...Object.values(outcome), ...includes.flatMap((x) => Object.values(x))];
    const leaks = leaksIn(texts, terms);
    const next = {
      name, outcome, includes, leaks,
      group: v.group && SOLUTION_GROUPS.some((g) => g.id === v.group) ? v.group : it.group,
      icon: v.icon || it.icon,
      priceEur: v.priceEur ?? it.priceEur,
      monthlyEur: v.monthlyEur ?? it.monthlyEur,
      deliveryDays: v.deliveryDays ?? it.deliveryDays,
      industries: v.industries ?? it.industries,
      countries: v.countries?.map((x) => x.toUpperCase()) ?? it.countries,
    };
    if (v.decision === "live") {
      if (leaks.length) throw new AppError(409, "brand_leak", `still shows the supplier: ${leaks.join(", ")}`);
      if (!next.priceEur && !next.monthlyEur) throw new AppError(409, "no_price", "set our price before publishing");
      if (!next.deliveryDays) throw new AppError(409, "no_days", "set the delivery days before publishing");
      if (!Object.keys(next.outcome).length) throw new AppError(409, "no_outcome", "write the result for the customer");
    }
    const [row] = await tx.update(whiteLabelItems).set({ ...next, status: v.decision, note: v.note ?? (v.decision === "live" ? null : it.note), decidedAt: new Date(), decidedBy: actorRef(actor), updatedAt: new Date() }).where(eq(whiteLabelItems.id, id)).returning();
    await emit(tx, actor, v.decision === "live" ? "white_label.published" : "white_label.withdrawn", { type: "white_label_item", id }, { slug: row.slug, supplier: partner.name, group: row.group, priceEur: row.priceEur, monthlyEur: row.monthlyEur, decision: v.decision, note: v.note ?? null });
    await audit(tx, actor, "white_label.decided", { type: "white_label_item", id }, { status: it.status }, { status: v.decision, edits: Object.keys(v).filter((k) => k !== "decision") });
    const [o] = await tx.select({ title: offerings.title }).from(offerings).where(eq(offerings.id, it.offeringId));
    return { row, partner, title: o?.title ?? "" };
  });
  // the supplier hears it in its portal messages, in its language
  const c = offeringsCopy(out.partner.locale);
  const word = v.decision === "live" ? c.status.live : v.decision === "rejected" ? c.status.rejected : c.status.hidden;
  await sendPartnerMessage(db, actor, out.partner.id, "us", `📦 «${out.title}»: ${word}${v.note ? ` · ${c.section.note}: ${v.note}` : ""}`).catch(() => null);
  if (v.decision === "live" && opts.translate !== false) await translateItem(db, out.row.id).catch(() => null);
  return out.row;
}

const SITE_LANGS = ["en", "it", "de", "fa"];

/** Fills the site languages an item lacks (public text, no personal data); a translation that changed a figure is dropped. */
export async function translateItem(db: Db, id: string) {
  if (!llmEnabled()) return 0;
  const [it] = await db.select().from(whiteLabelItems).where(eq(whiteLabelItems.id, id));
  if (!it) return 0;
  const model = llm();
  const tr = async (text: string, to: string) => {
    const r = await model.complete({ system: translatePrompt(it.lang, to), messages: [{ role: "user", content: text }], maxTokens: 600, tier: "light", timeoutMs: 45_000 });
    const out = r.text.trim();
    const figs = (s: string) => (s.match(/\d+/g) ?? []).sort().join(" ");
    return out && figs(out) === figs(text) ? out : null;
  };
  let n = 0;
  const name = { ...it.name };
  const outcome = { ...it.outcome };
  const includes = it.includes.map((x) => ({ ...x }));
  for (const to of SITE_LANGS.filter((l) => l !== it.lang && !it.name[l])) {
    const a = await tr(it.name[it.lang], to);
    if (!a) continue;
    name[to] = a;
    if (it.outcome[it.lang]) outcome[to] = (await tr(it.outcome[it.lang], to)) ?? it.outcome[it.lang];
    for (const x of includes) if (x[it.lang]) x[to] = (await tr(x[it.lang], to)) ?? x[it.lang];
    n++;
  }
  if (n) await db.update(whiteLabelItems).set({ name, outcome, includes, updatedAt: new Date() }).where(eq(whiteLabelItems.id, id));
  return n;
}

/** Drafts waiting for our check longer than the promise (ops-watch). */
export async function whiteLabelStuck(db: DbOrTx, now = new Date()) {
  const rows = await db.select({ id: whiteLabelItems.id, slug: whiteLabelItems.slug, name: whiteLabelItems.name, lang: whiteLabelItems.lang, at: whiteLabelItems.updatedAt }).from(whiteLabelItems).where(eq(whiteLabelItems.status, "draft"));
  return rows.filter((r) => now.getTime() - r.at.getTime() > WL_REVIEW_HOURS * 3600 * 1000).map((r) => ({ ...r, title: r.name[r.lang] ?? Object.values(r.name)[0] ?? r.slug }));
}

/* ───────────── On the site ───────────── */

const asL = (r: Record<string, string>, fallback = ""): L => {
  const first = Object.values(r)[0] ?? fallback;
  return { fa: r.fa ?? r.en ?? first, en: r.en ?? first, it: r.it ?? r.en ?? first, de: r.de ?? r.en ?? first };
};
const PER: Record<string, L> = { monthly: { fa: "ماهانه", en: "per month", it: "al mese", de: "pro Monat" }, once: { fa: "یک‌باره", en: "one-off", it: "una tantum", de: "einmalig" } };
const SETUP = (d: number): L => ({ fa: `${d} روز کاری`, en: `${d} working days`, it: `${d} giorni lavorativi`, de: `${d} Werktage` });
const KIND: Record<string, L> = Object.fromEntries(SOLUTION_GROUPS.map((g) => [g.id, g.name]));

/** A live item in the same shape as the catalogue products the site already shows (market list and product page). */
export function asProduct(it: Item, liveIndustries: string[]): Product & { whiteLabel: true; group: string; monthlyEur: number; priceEur: number } {
  const monthly = it.monthlyEur > 0;
  return {
    slug: it.slug,
    icon: it.icon,
    industries: it.industries.length ? it.industries : liveIndustries,
    countries: it.countries.length ? it.countries : undefined,
    process: it.process ? `APQC ${it.process}` : "",
    kind: KIND[it.group] ?? asL({ en: it.group }),
    name: asL(it.name),
    outcome: asL(it.outcome),
    how: it.includes.map((x) => asL(x)),
    setup: SETUP(it.deliveryDays ?? 10),
    plans: [{ name: "Standard", price: monthly ? it.monthlyEur : it.priceEur, per: monthly ? PER.monthly : PER.once, features: it.includes.slice(0, 4).map((x) => asL(x)) }],
    rating: 0,
    reviews: 0,
    delivery: "native",
    protocol: "",
    faq: [],
    whiteLabel: true,
    group: it.group,
    monthlyEur: it.monthlyEur,
    priceEur: it.priceEur,
  };
}

export async function liveWhiteLabel(db: DbOrTx) {
  return db.select().from(whiteLabelItems).where(eq(whiteLabelItems.status, "live")).orderBy(asc(whiteLabelItems.createdAt));
}

export async function liveItem(db: DbOrTx, slug: string) {
  if (!slug.startsWith(WL_PREFIX)) return null;
  const [it] = await db.select().from(whiteLabelItems).where(and(eq(whiteLabelItems.slug, slug), eq(whiteLabelItems.status, "live")));
  return it ?? null;
}

/** What an order of a live item carries: our price, days, the scope in plain words and the one supplier who does it. */
export function orderTerms(it: Item) {
  const name = it.name.en ?? it.name[it.lang] ?? it.slug;
  const scope = [name, ...it.includes.map((x) => `- ${x.en ?? x[it.lang] ?? ""}`)].join("\n").slice(0, 2000);
  return { priceEur: it.priceEur, monthlyEur: it.monthlyEur, days: it.deliveryDays ?? 14, scope, partnerId: it.partnerId, itemSlug: it.slug, title: name };
}

/* ───────────── Agent-readable package cards (Javad 2026-12-17) ───────────── */

/**
 * One package card in the shape buyer agents read (catalogue API, llms.txt, MCP list_packages): schema.org Service
 * words, prices in EUR, what is included, the result, where it is offered and how to order. We are the provider and
 * accountable for the result; the supplier behind it is never named. The same shape will carry companies' own
 * packages once a company chooses to make them public (agent-to-agent discovery).
 */
export function packageCard(it: Item, base: string, provider: string) {
  return {
    "@type": "Service",
    id: it.slug,
    kind: "package",
    name: it.name,
    result: it.outcome,
    includes: it.includes,
    category: { group: it.group, apqc: it.process },
    offer: { currency: "EUR", setupEur: it.priceEur, monthlyEur: it.monthlyEur, deliveryDays: it.deliveryDays },
    areaServed: { industries: it.industries.length ? it.industries : "all live industries", countries: it.countries.length ? it.countries : "all" },
    provider: { name: provider, accountable: true },
    url: `${base}/en-gb/market/${it.slug}`,
    order: { method: "POST", url: `${base}/api/v1/orders`, body: { packageSlug: it.slug, company: "…", email: "…", country: "IT", termsAccepted: true }, note: "a person confirms every order; contract and first payment before work starts" },
  };
}

/** A customer's own package it chose to show to AI assistants: the company is the provider; requests go through us. */
export function companyPackageCard(o: Offering, org: { name: string; country: string | null; industry: string | null }, listing: string | null, base: string, platform: string) {
  return {
    "@type": "Service",
    id: `cp-${o.id}`,
    kind: "company_package",
    name: { [o.lang]: o.title },
    result: o.outcome ? { [o.lang]: o.outcome } : {},
    includes: o.includes.map((x) => ({ [o.lang]: x })),
    forWhom: o.forWhom && o.forWhom !== "–" ? o.forWhom : null,
    category: { apqc: o.process },
    offer: { currency: "EUR", model: o.priceModel, priceEur: o.priceEur, deliveryDays: o.deliveryDays },
    areaServed: { countries: org.country ? [org.country] : "ask" },
    provider: { name: org.name, country: org.country, industry: org.industry, accountable: true },
    contact: listing
      ? { tool: "request_offer", persona: listing, note: `${platform} passes the request on within 1 working day; the company answers and approves any price itself` }
      : { via: platform, url: `${base}/en-gb/marketplace`, note: `ask ${platform}; we pass the request on within 1 working day` },
  };
}

/** Live packages a buyer agent can filter by industry, country and words: ours (white-label) and companies' own public ones. */
export async function findPackages(db: DbOrTx, base: string, provider: string, q: { industry?: string; country?: string; text?: string } = {}) {
  const words = (q.text ?? "").toLowerCase().split(/\s+/).filter((w) => w.length > 2);
  const cc = q.country?.toUpperCase();
  const hit = (x: unknown) => !words.length || words.some((w) => JSON.stringify(x).toLowerCase().includes(w));
  const ours = (await liveWhiteLabel(db))
    .filter((it) => (!q.industry || !it.industries.length || it.industries.includes(q.industry)) && (!cc || !it.countries.length || it.countries.includes(cc)))
    .filter((it) => hit([it.name, it.outcome, it.includes]))
    .map((it) => packageCard(it, base, provider));
  const rows = await db
    .select({ o: offerings, name: organizations.name, country: organizations.country, industry: organizations.industry, demo: organizations.demo, listing: marketplaceListings.slug })
    .from(offerings)
    .innerJoin(organizations, eq(organizations.id, offerings.orgId))
    .leftJoin(marketplaceListings, and(eq(marketplaceListings.orgId, offerings.orgId), eq(marketplaceListings.status, "live")))
    .where(and(eq(offerings.side, "customer"), eq(offerings.status, "confirmed"), eq(offerings.public, true)))
    .orderBy(desc(offerings.publicAt));
  const theirs = rows
    .filter((r) => !r.demo && (!q.industry || r.industry === q.industry) && (!cc || r.country === cc) && hit([r.o.title, r.o.outcome, r.o.includes, r.o.forWhom]))
    .slice(0, 100)
    .map((r) => companyPackageCard(r.o, r, r.listing, base, provider));
  return [...ours, ...theirs];
}

/* ───────────── What customers offer (analysis) ───────────── */

/** Confirmed customer packages by process, industry and country: where our customers work and where we can improve them. */
export async function customerOfferingsMap(db: Db) {
  const rows = await db
    .select({ o: offerings, company: organizations.name, industry: organizations.industry, country: organizations.country, demo: organizations.demo })
    .from(offerings)
    .innerJoin(organizations, eq(organizations.id, offerings.orgId))
    .where(and(eq(offerings.side, "customer"), eq(offerings.status, "confirmed")))
    .orderBy(desc(offerings.confirmedAt));
  const real = rows.filter((r) => !r.demo);
  const count = (key: (r: (typeof rows)[number]) => string) => Object.entries(real.reduce<Record<string, number>>((m, r) => ((m[key(r)] = (m[key(r)] ?? 0) + 1), m), {})).sort((a, b) => b[1] - a[1]);
  return {
    total: real.length,
    companies: new Set(real.map((r) => r.o.orgId)).size,
    byProcess: count((r) => r.o.process ?? "?"),
    byIndustry: count((r) => r.industry ?? "?"),
    byCountry: count((r) => r.country ?? "?"),
    rows: rows.slice(0, 200).map((r) => ({ id: r.o.id, company: r.company, industry: r.industry, country: r.country, demo: r.demo, title: r.o.title, process: r.o.process, includes: r.o.includes, outcome: r.o.outcome, forWhom: r.o.forWhom, group: groupOf(r.o.process) })),
  };
}

export const offeringsAge = (d: Date, now = new Date()) => Math.floor((now.getTime() - d.getTime()) / day);
