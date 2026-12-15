import { lookup } from "node:dns/promises";
import { isIP } from "node:net";
import { and, desc, eq, inArray, lt } from "drizzle-orm";
import { z } from "zod";
import { readerEnabled, readForPersona, type ReadFact } from "@/agents/persona-reader";
import { areaOfKind } from "@/config/persona-modules";
import type { Db, DbOrTx } from "@/db";
import { organizations, personaFacts, personaIntakes, personas } from "@/db/schema";
import { putFile } from "@/providers/storage";
import type { Actor } from "./actor";
import { actorRef } from "./actor";
import { agentStatus, runAgent } from "./agents";
import { AppError, notFound } from "./errors";
import { audit, emit } from "./events";
import { bump, ensurePersona } from "./persona";
import { createRequest } from "./portal";

/*
 * Feeding the Persona (2026-12-12, Javad: "the Persona must be a service we deliver now, not later").
 * The customer gives its website, a file or a few lines of text in one box on the Persona page:
 *  1. we read it: the Persona reader (AI) when allowed, otherwise the built-in reader below, so it never stops;
 *  2. what we read becomes SUGGESTED facts: nothing is active until the customer keeps it (and decides what is public);
 *  3. files we cannot read here (PDF, Office, images) are stored and our team turns them into facts within one working
 *     day (request kind "file", watched like every customer request).
 * Website fetches are SSRF-safe: http(s) only, public addresses only (checked on every redirect), size and time capped.
 */

export const MAX_FILE_BYTES = 8 * 1024 * 1024;
export const MAX_SUGGESTIONS = 25;
/** Suggestions the customer has not looked at for this long are mentioned in the chat and the cockpit. */
export const SUGGESTION_DAYS = 7;
const TEXT_TYPES = /^(text\/|application\/(json|csv|xml|xhtml\+xml))/;
const TEXT_EXT = /\.(txt|csv|md|json|html?|xml|tsv)$/i;

export const intakeInput = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("website"), url: z.string().trim().min(4).max(300) }),
  z.object({ kind: z.literal("text"), text: z.string().trim().min(20).max(20000) }),
  z.object({ kind: z.literal("file"), name: z.string().trim().min(1).max(200), type: z.string().max(120).default(""), bytes: z.instanceof(Uint8Array) }),
]);
export type IntakeInput = z.input<typeof intakeInput>;

/* ───────────── Safe website reading ───────────── */

/** Private, loopback, link-local and other non-public ranges (IPv4 + IPv6). */
export function isPublicAddress(ip: string) {
  const v = isIP(ip);
  if (v === 4) {
    const [a, b] = ip.split(".").map(Number);
    if (a === 10 || a === 127 || a === 0 || a >= 224) return false;
    if (a === 169 && b === 254) return false;
    if (a === 172 && b >= 16 && b <= 31) return false;
    if (a === 192 && b === 168) return false;
    if (a === 100 && b >= 64 && b <= 127) return false;
    return true;
  }
  if (v === 6) {
    const x = ip.toLowerCase();
    if (x === "::" || x === "::1") return false;
    if (x.startsWith("::ffff:")) return isPublicAddress(x.slice(7));
    return !/^(fc|fd|fe8|fe9|fea|feb|ff)/.test(x);
  }
  return false;
}

export function normalizeUrl(raw: string) {
  const s = raw.trim();
  let u: URL;
  try {
    u = new URL(/^https?:\/\//i.test(s) ? s : `https://${s}`);
  } catch {
    throw new AppError(400, "invalid", "not a website address");
  }
  if (!["http:", "https:"].includes(u.protocol) || u.username || u.password || (u.port && !["80", "443"].includes(u.port))) throw new AppError(400, "invalid", "not a website address");
  if (!u.hostname.includes(".") || /^(localhost|.*\.local|.*\.internal)$/i.test(u.hostname)) throw new AppError(400, "invalid", "not a public website");
  u.hash = "";
  return u;
}

type Resolver = (host: string) => Promise<string[]>;
const dnsResolve: Resolver = async (host) => (await lookup(host, { all: true })).map((a) => a.address);

export async function assertPublic(u: URL, resolve: Resolver = dnsResolve) {
  const host = u.hostname.replace(/^\[|\]$/g, "");
  const ips = isIP(host) ? [host] : await resolve(host).catch(() => []);
  if (!ips.length || !ips.every(isPublicAddress)) throw new AppError(400, "invalid", "not a public website");
}

/** One page, following at most 3 redirects, each checked again; at most 1.5 MB, 10 s. */
export async function fetchPage(url: URL, opts: { fetchImpl?: typeof fetch; resolve?: Resolver } = {}) {
  const f = opts.fetchImpl ?? fetch;
  const resolve = opts.resolve ?? dnsResolve;
  let u = url;
  for (let hop = 0; hop < 4; hop++) {
    await assertPublic(u, resolve);
    const res = await f(u.toString(), { redirect: "manual", signal: AbortSignal.timeout(10_000), headers: { "user-agent": "Mozilla/5.0 (compatible; PersonaReader/1.0)", accept: "text/html,text/plain" } });
    if (res.status >= 300 && res.status < 400 && res.headers.get("location")) {
      u = normalizeUrl(new URL(res.headers.get("location")!, u).toString());
      continue;
    }
    if (!res.ok) throw new AppError(422, "unreadable", `the website answered ${res.status}`);
    const type = res.headers.get("content-type") ?? "";
    if (type && !/html|text\/plain/.test(type)) throw new AppError(422, "unreadable", "not a web page");
    const buf = new Uint8Array(await res.arrayBuffer()).slice(0, 1_500_000);
    return { url: u, html: new TextDecoder("utf-8", { fatal: false }).decode(buf) };
  }
  throw new AppError(422, "unreadable", "too many redirects");
}

const decode = (s: string) => s.replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)));
const squash = (s: string) => decode(s.replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ").trim();

/** Title, description, headings, plain text and same-site links of an HTML page. */
export function readHtml(html: string, base?: URL) {
  const body = html.replace(/<(script|style|noscript|svg|template)[\s\S]*?<\/\1>/gi, " ").replace(/<!--[\s\S]*?-->/g, " ");
  const meta = (name: string) => squash(body.match(new RegExp(`<meta[^>]+(?:name|property)=["']${name}["'][^>]*content=["']([^"']*)["']`, "i"))?.[1] ?? body.match(new RegExp(`<meta[^>]+content=["']([^"']*)["'][^>]*(?:name|property)=["']${name}["']`, "i"))?.[1] ?? "");
  const title = squash(body.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] ?? "");
  const description = meta("description") || meta("og:description");
  const headings = [...body.matchAll(/<h([1-3])[^>]*>([\s\S]*?)<\/h\1>/gi)].map((m) => ({ level: Number(m[1]), text: squash(m[2]) })).filter((h) => h.text.length >= 3 && h.text.length <= 120);
  const main = body.replace(/<(nav|footer|header)[\s\S]*?<\/\1>/gi, " ");
  const text = squash(main.replace(/<\/(p|li|h\d|div|br|tr)>/gi, "\n")).slice(0, 20000);
  const links = base
    ? [...body.matchAll(/<a[^>]+href=["']([^"'#]+)["'][^>]*>([\s\S]*?)<\/a>/gi)]
        .map((m) => {
          try {
            return { url: new URL(decode(m[1]), base), text: squash(m[2]).toLowerCase() };
          } catch {
            return null;
          }
        })
        .filter((l): l is { url: URL; text: string } => Boolean(l && l.url.hostname === base.hostname && /^https?:$/.test(l.url.protocol)))
    : [];
  return { title, description, headings, text, links };
}

// pages that say what a company does, in our four languages
const ABOUT = /(about|chi-siamo|chi_siamo|azienda|company|unternehmen|ueber-uns|uber-uns|über-uns|servizi|services|leistungen|prodotti|products|produkte|درباره|خدمات|محصولات)/i;

/** Home page + up to two "about / services / products" pages of the same site, as one text for the reader. */
export async function readWebsite(raw: string, opts: { fetchImpl?: typeof fetch; resolve?: Resolver } = {}) {
  const home = await fetchPage(normalizeUrl(raw), opts);
  const first = readHtml(home.html, home.url);
  const extra = [...new Map(first.links.filter((l) => ABOUT.test(l.url.pathname) || ABOUT.test(l.text)).map((l) => [l.url.pathname, l.url])).values()].slice(0, 2);
  const more = [];
  for (const u of extra) {
    const p = await fetchPage(u, opts).catch(() => null);
    if (p) more.push(readHtml(p.html));
  }
  const text = [first.title, first.description, ...first.headings.map((h) => h.text), first.text, ...more.flatMap((m) => [m.title, ...m.headings.map((h) => h.text), m.text])].filter(Boolean).join("\n").slice(0, 20000);
  return { url: home.url.toString(), host: home.url.hostname, title: first.title, description: first.description, headings: [...first.headings, ...more.flatMap((m) => m.headings)], text };
}

/* ───────────── Built-in reader (no AI) ───────────── */

const GENERIC = /^(home|homepage|contact|contacts|contatti|kontakt|impressum|privacy|cookie|news|blog|login|menu|search|cerca|suche|team|chi siamo|about( us)?|über uns|ueber uns|azienda|unternehmen|benvenut|welcome|willkommen|seguici|follow us|newsletter|faq|careers|lavora con noi|jobs|karriere|تماس|درباره ما|خانه)\b/i;

const RULES: { kind: string; test: RegExp }[] = [
  { kind: "contract", test: /\b(contratto|contract|vertrag|abbonamento|subscription|abo|disdetta|kündigung|notice|scadenza|rinnovo|renewal)\b|قرارداد/i },
  { kind: "supplier", test: /\b(fornitore|supplier|lieferant|grossista|wholesaler)\b|تأمین/i },
  { kind: "tool", test: /\b(software|gestionale|crm|erp|app|cloud|microsoft|google|excel|teamsystem|zucchetti|datev|sap|office)\b|نرم.?افزار/i },
  { kind: "goal", test: /\b(obiettivo|goal|ziel|target|vogliamo|we want|wir wollen)\b|هدف/i },
  { kind: "need", test: /\b(cerchiamo|we are looking|wir suchen|looking for|ricerca di|gesucht)\b|دنبال/i },
  { kind: "cost", test: /(€|\beur\b|\beuro\b|\bcosto\b|\bcost\b|\bkosten\b|canone|\bfee\b|هزینه)/i },
];

const amountOf = (s: string) => {
  const m = s.match(/(?:€|eur|euro)\s?(\d{1,3}(?:[.\s]\d{3})*(?:,\d{1,2})?|\d+(?:[.,]\d{1,2})?)|(\d{1,3}(?:[.\s]\d{3})*(?:,\d{1,2})?|\d+(?:[.,]\d{1,2})?)\s?(?:€|eur|euro)/i);
  const n = m ? (m[1] ?? m[2]) : null;
  if (!n) return null;
  const v = Number(n.replace(/[.\s](?=\d{3}\b)/g, "").replace(",", "."));
  return Number.isFinite(v) ? Math.round(v) : null;
};

const dateOf = (s: string) => {
  const iso = s.match(/\b(20\d{2})-(\d{2})-(\d{2})\b/);
  const eu = s.match(/\b(\d{1,2})[./](\d{1,2})[./](20\d{2})\b/);
  const d = iso ? new Date(`${iso[1]}-${iso[2]}-${iso[3]}T12:00:00Z`) : eu ? new Date(Date.UTC(Number(eu[3]), Number(eu[2]) - 1, Number(eu[1]), 12)) : null;
  return d && !Number.isNaN(d.getTime()) ? d : null;
};

/** Lines of a document → suggested facts by keyword (contract, supplier, tool, cost …); the rest becomes profile facts. */
export function ruleFactsFromText(text: string): ReadFact[] {
  const out: ReadFact[] = [];
  for (const raw of text.split(/\r?\n|;(?=\s)/)) {
    const line = raw.replace(/\s+/g, " ").replace(/^[-*•\d.)\s]+/, "").trim();
    if (line.length < 8 || line.length > 300 || /@/.test(line) || (line.match(/\+?\d[\d\s.-]{7,}\d/g) ?? []).some((m) => m.replace(/\D/g, "").length >= 9)) continue; // no contact details of persons
    const kind = RULES.find((r) => r.test.test(line))?.kind ?? "fact";
    const amountEur = kind === "cost" || kind === "contract" ? amountOf(line) : null;
    out.push({ kind, title: line.slice(0, 300), detail: null, amountEur, dueAt: kind === "contract" ? dateOf(line) : null, public: false });
    if (out.length >= MAX_SUGGESTIONS) break;
  }
  return out;
}

/** Website → summary from its description, offers from its section headings (all public: it is their own site). */
export function ruleFactsFromSite(site: { title: string; description: string; headings: { level: number; text: string }[] }): { summary: string | null; facts: ReadFact[] } {
  const offers = [...new Set(site.headings.filter((h) => h.level >= 2 && !GENERIC.test(h.text) && h.text.split(" ").length <= 10).map((h) => h.text))].slice(0, 8);
  const facts: ReadFact[] = offers.map((t) => ({ kind: "offer", title: t, detail: null, amountEur: null, dueAt: null, public: true }));
  const summary = site.description || null;
  return { summary: summary ? summary.slice(0, 600) : null, facts };
}

/* ───────────── Intake ───────────── */

const key = (k: string, t: string) => `${k}\u0000${t.toLowerCase().trim()}`;

async function insertSuggestions(tx: DbOrTx, actor: Actor, orgId: string, personaId: string, intakeId: string, facts: ReadFact[], basis: string) {
  const had = await tx.select({ kind: personaFacts.kind, title: personaFacts.title }).from(personaFacts).where(eq(personaFacts.personaId, personaId));
  const seen = new Set(had.map((f) => key(f.kind, f.title)));
  const fresh = facts.filter((f) => {
    const k = key(f.kind, f.title);
    if (seen.has(k) || !areaOfKind(f.kind)) return false;
    seen.add(k);
    return true;
  });
  if (!fresh.length) return 0;
  await tx.insert(personaFacts).values(
    fresh.slice(0, MAX_SUGGESTIONS).map((f) => ({ orgId, personaId, area: areaOfKind(f.kind)!, kind: f.kind, title: f.title, detail: f.detail, amountEur: f.amountEur, dueAt: f.dueAt, data: {}, source: `intake:${intakeId}`, basis, status: "suggested", visibility: f.public ? "public" : "private", createdBy: actorRef(actor) })),
  );
  return Math.min(fresh.length, MAX_SUGGESTIONS);
}

export type IntakeResult = { id: string; status: "done" | "team" | "failed"; suggested: number; readBy: "ai" | "rules" | "team"; summary: string | null; error?: string };

/** The customer gave its Persona something to learn from. Returns how many facts wait for the customer. */
export async function ingest(db: Db, actor: Actor, orgId: string, userId: string | null, raw: IntakeInput, opts: { fetchImpl?: typeof fetch; resolve?: Resolver; lang?: string } = {}): Promise<IntakeResult> {
  const p = intakeInput.safeParse(raw);
  if (!p.success) throw new AppError(400, "invalid", p.error.issues[0]?.message ?? "invalid input");
  const v = p.data;
  const [org] = await db.select().from(organizations).where(eq(organizations.id, orgId));
  if (!org) throw notFound("organization");
  const lang = (opts.lang ?? org.locale ?? "en").slice(0, 2);
  const persona = await db.transaction((tx) => ensurePersona(tx, actor, orgId));

  // 1. what to read
  let label: string;
  let text = "";
  let site: Awaited<ReturnType<typeof readWebsite>> | null = null;
  let fileKey: string | null = null;
  let error: string | undefined;
  if (v.kind === "website") {
    label = normalizeUrl(v.url).toString();
    site = await readWebsite(v.url, opts).catch((err) => {
      error = err instanceof Error ? err.message : "unreadable";
      return null;
    });
    if (site) {
      label = site.url;
      text = site.text;
    }
  } else if (v.kind === "text") {
    label = v.text.slice(0, 60).replace(/\s+/g, " ") + (v.text.length > 60 ? "…" : "");
    text = v.text;
  } else {
    if (v.bytes.byteLength > MAX_FILE_BYTES) throw new AppError(413, "too_large", "file over 8 MB");
    label = v.name;
    fileKey = await putFile(v.bytes);
    if (TEXT_TYPES.test(v.type) || TEXT_EXT.test(v.name)) {
      const t = new TextDecoder("utf-8", { fatal: false }).decode(v.bytes);
      text = /\.html?$/i.test(v.name) || /html/.test(v.type) ? readHtml(t).text : t;
    }
  }

  // 2. who reads it
  let read: { summary: string | null; facts: ReadFact[] } | null = null;
  let readBy: IntakeResult["readBy"] = "rules";
  if (text.trim()) {
    const personal = v.kind !== "website";
    if (readerEnabled(personal) && (await agentStatus(db, "persona-reader")).allowed) {
      read = await runAgent(db, "persona-reader", v.kind, () => readForPersona({ company: org.name, lang, source: personal ? "document" : "website", text }), { orgId }).catch(() => null);
      if (read) readBy = "ai";
    }
    if (!read) read = site ? ruleFactsFromSite(site) : { summary: null, facts: ruleFactsFromText(text) };
  }
  const toTeam = !text.trim() && v.kind === "file";

  // 3. store: suggestions for the customer, or a request for our team
  return db.transaction(async (tx) => {
    const status: IntakeResult["status"] = toTeam ? "team" : read ? "done" : "failed";
    const [row] = await tx.insert(personaIntakes).values({ orgId, personaId: persona.id, kind: v.kind, label: label.slice(0, 300), fileKey, status, readBy: toTeam ? "team" : readBy, error: error?.slice(0, 200) ?? null, createdBy: actorRef(actor) }).returning();
    let suggested = 0;
    let summary: string | null = null;
    if (read) {
      suggested = await insertSuggestions(tx, actor, orgId, persona.id, row.id, read.facts, v.kind === "website" ? "public" : "contract");
      summary = read.summary;
      // the website's own words become the Persona's summary when it has none yet (the customer can change it)
      if (summary && !Object.keys(persona.summary ?? {}).length) await tx.update(personas).set({ summary: { [lang]: summary } }).where(eq(personas.id, persona.id));
      await tx.update(personaIntakes).set({ suggested }).where(eq(personaIntakes.id, row.id));
    }
    if (toTeam) {
      const req = await createRequest(tx as unknown as Db, actor, orgId, userId, "file", `Persona: please read the file "${label}" and add its facts (intake ${row.id}).`);
      await tx.update(personaIntakes).set({ requestId: req.id }).where(eq(personaIntakes.id, row.id));
    }
    const facts = { orgId, kind: v.kind, status, readBy: toTeam ? "team" : readBy, suggested };
    await emit(tx, actor, "persona.intake_read", { type: "persona_intake", id: row.id }, facts);
    await audit(tx, actor, "persona.intake_read", { type: "persona_intake", id: row.id }, null, { ...facts, label: v.kind === "text" ? "(text)" : label });
    return { id: row.id, status, suggested, readBy: toTeam ? "team" : readBy, summary, ...(error && !read ? { error } : {}) };
  });
}

/* ───────────── The customer decides ───────────── */

export type SuggestionDecision = "keep" | "drop";

/** Keep (→ active, version +1) or drop (→ rejected) one suggested fact; `visibility` may be changed at the same time. */
export async function decideSuggestion(db: Db, actor: Actor, orgId: string, factId: string, decision: SuggestionDecision, visibility?: "public" | "private") {
  return db.transaction(async (tx) => {
    const [f] = await tx
      .update(personaFacts)
      .set({ status: decision === "keep" ? "active" : "rejected", ...(visibility ? { visibility } : {}) })
      .where(and(eq(personaFacts.id, factId), eq(personaFacts.orgId, orgId), eq(personaFacts.status, "suggested")))
      .returning();
    if (!f) throw notFound("suggestion");
    const version = decision === "keep" ? await bump(tx, f.personaId) : null;
    const facts = { orgId, factId, decision, area: f.area, kind: f.kind, visibility: f.visibility, version };
    await emit(tx, actor, "persona.suggestion_decided", { type: "persona_fact", id: factId }, facts);
    await audit(tx, actor, "persona.suggestion_decided", { type: "persona_fact", id: factId }, { status: "suggested" }, { status: f.status, visibility: f.visibility });
    return f;
  });
}

/** Keep every open suggestion at once ("all correct"). */
export async function keepAllSuggestions(db: Db, actor: Actor, orgId: string) {
  const open = await db.select({ id: personaFacts.id }).from(personaFacts).where(and(eq(personaFacts.orgId, orgId), eq(personaFacts.status, "suggested")));
  for (const f of open) await decideSuggestion(db, actor, orgId, f.id, "keep");
  return open.length;
}

/** What the Persona may say to anyone (public) or only inside the company (private). Only active facts. */
export async function setFactVisibility(db: Db, actor: Actor, orgId: string, factId: string, visibility: "owner" | "company" | "private" | "public") {
  return db.transaction(async (tx) => {
    const [before] = await tx.select().from(personaFacts).where(and(eq(personaFacts.id, factId), eq(personaFacts.orgId, orgId), inArray(personaFacts.status, ["active", "suggested"])));
    if (!before) throw notFound("fact");
    if (before.visibility === visibility) return before;
    const [f] = await tx.update(personaFacts).set({ visibility }).where(eq(personaFacts.id, factId)).returning();
    const version = await bump(tx, f.personaId);
    await emit(tx, actor, "persona.updated", { type: "persona", id: f.personaId }, { orgId, op: "visibility", factId, visibility, version });
    await audit(tx, actor, "persona.visibility_changed", { type: "persona_fact", id: factId }, { visibility: before.visibility }, { visibility });
    return f;
  });
}

/* ───────────── Reads for pages and watchers ───────────── */

export async function suggestionsOf(db: DbOrTx, orgId: string) {
  return db.select().from(personaFacts).where(and(eq(personaFacts.orgId, orgId), eq(personaFacts.status, "suggested"))).orderBy(personaFacts.area, desc(personaFacts.createdAt)).limit(60);
}

export async function intakesOf(db: DbOrTx, orgId: string, limit = 10) {
  return db.select().from(personaIntakes).where(eq(personaIntakes.orgId, orgId)).orderBy(desc(personaIntakes.createdAt)).limit(limit);
}

/** Cockpit › Company brains: the latest intakes of all customers (files for the team first). */
export async function intakeBoard(db: Db) {
  return db
    .select({ i: personaIntakes, company: organizations.name })
    .from(personaIntakes)
    .innerJoin(organizations, eq(organizations.id, personaIntakes.orgId))
    .orderBy(desc(personaIntakes.createdAt))
    .limit(50);
}

/** Suggestions nobody looked at for SUGGESTION_DAYS (customer side: a nudge in the chat; our side: the cockpit list). */
export async function staleIntakeSuggestions(db: DbOrTx, now = new Date()) {
  return db
    .select({ orgId: personaFacts.orgId, id: personaFacts.id })
    .from(personaFacts)
    .where(and(eq(personaFacts.status, "suggested"), lt(personaFacts.createdAt, new Date(now.getTime() - SUGGESTION_DAYS * 864e5))));
}
