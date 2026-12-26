import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { and, count, eq, gte, sql } from "drizzle-orm";
import { z } from "zod";
import type { Db } from "@/db";
import { agentRuns, contacts, prospects } from "@/db/schema";
import { BUYER_PREVIEW } from "@/config/buyer-preview";
import { heroCopy } from "@/config/hero-copy";
import { LOCALES, isLocale } from "@/config/locales";
import { type CompanySearch, companySearchesFromEnv, NOT_A_COMPANY_SITE, type Place } from "@/providers/company-search";
import { extractJson, type Llm, llm, llmEnabled } from "@/providers/llm";
import type { Actor } from "./actor";
import { agentStatus, runAgent } from "./agents";
import { bookingUrl } from "./booking";
import { scoreBuyer } from "./buyer-finder";
import { moveStage } from "./crm";
import { AppError } from "./errors";
import { audit, emit } from "./events";
import { insertLead } from "./leads";

/*
 * Free buyer preview in the home page hero (Javad 2026-12-26, "Customer-finding hero"): a visitor gives their website,
 * who buys from them and where; we show a few real companies that may buy, each with the reason and the source.
 * Same sources and scoring as the buyer finder (src/server/buyer-finder.ts), but anonymous, small and capped:
 *
 *   website + buyer type + place ─► caps (per visitor per day, whole site per day, agent switch/budget in the cockpit)
 *   ─► cheap sources only (map + public tenders; no AI) with a time budget ─► score, drop directories/closed/itself
 *   ─► top few, signed so the save step can trust them ─► visitor leaves an email with consent
 *   ─► lead (hook buyer-preview) + CRM company (interested) + event buyer_preview.saved ─► email with the list and a
 *      private booking link at once (notify.ts) + Telegram heads-up to Javad (dispatch.ts).
 *
 * When no source can run or the caps are used, the visitor can still leave an email: the lead carries found = 0 and
 * ops-watch reminds our team to send the list by hand (Cockpit › Buyer finder) within a working day.
 */

export const previewInput = z.object({
  locale: z.string().max(10),
  site: z.string().trim().min(3).max(200),
  who: z.string().trim().min(2).max(120),
  where: z.string().trim().min(2).max(120),
});

export type PreviewBuyer = { name: string; city?: string; category?: string; website?: string; source?: string; reason: string; link?: string; tender?: boolean };
export type PreviewResult = { status: "ok" | "none" | "busy"; site: string; country: string; region: string; buyers: PreviewBuyer[]; sig: string };

/** "https://www.Rossi-Metal.it/contatti" → "rossi-metal.it"; null when it is not a website. */
export function siteHost(raw: string): string | null {
  const t = raw.trim().toLowerCase();
  if (/\s/.test(t) || t.includes("@")) return null;
  try {
    const host = new URL(/^https?:\/\//.test(t) ? t : `https://${t}`).hostname.replace(/^www\./, "");
    return /^[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}$/.test(host) && !NOT_A_COMPANY_SITE.test(`.${host}`) ? host : null;
  } catch {
    return null;
  }
}

const fold = (s: string) => s.normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
const NAME_LANGS = ["en", "de", "it", "fr", "es", "nl", "pl", "fa"];
let countryIndex: Map<string, string> | null = null;
/** region codes that are not one country (unions, private-use, old codes) */
const NOT_COUNTRIES = new Set("EU EZ UN QO XA XB ZZ".split(" "));

/** Every region code the runtime knows, named in our languages (built from Intl, no country list in code). */
function countries() {
  if (countryIndex) return countryIndex;
  const idx = new Map<string, string>();
  const names = NAME_LANGS.map((l) => new Intl.DisplayNames([l], { type: "region", fallback: "none" }));
  for (let a = 65; a <= 90; a++)
    for (let b = 65; b <= 90; b++) {
      const raw = String.fromCharCode(a, b);
      if (NOT_COUNTRIES.has(raw)) continue;
      // old codes resolve to today's country (DD → DE, FX → FR)
      let code = raw;
      try {
        code = new Intl.Locale(`und-${raw}`).maximize().region ?? raw;
      } catch {
        continue;
      }
      for (const dn of names) {
        const n = dn.of(code);
        if (n && n !== raw && !idx.has(fold(n))) idx.set(fold(n), code);
      }
    }
  // short forms people type
  for (const [k, v] of [["uk", "GB"], ["england", "GB"], ["usa", "US"], ["deutschland", "DE"], ["italia", "IT"]] as const) idx.set(k, v);
  countryIndex = idx;
  return idx;
}

/** "Bavaria, Germany" → { country: "DE", region: "Bavaria" }; a lone code ("DE") works too. */
export function parseWhere(text: string): { country: string; region: string } | null {
  const parts = text.split(/[,;/]/).map((p) => p.trim()).filter(Boolean);
  const idx = countries();
  for (let i = parts.length - 1; i >= 0; i--) {
    const f = fold(parts[i]);
    const code = idx.get(f) ?? (/^[a-z]{2}$/.test(f) && [...idx.values()].includes(f.toUpperCase()) ? f.toUpperCase() : undefined);
    if (code) return { country: code, region: parts.filter((_, j) => j !== i).join(", ") };
  }
  return null;
}

const secret = () => process.env.BETTER_AUTH_SECRET ?? "dev-secret";
/** Same text for the same list whatever the key order or missing fields (the list goes to the browser and back). */
const canon = (v: unknown): unknown => (Array.isArray(v) ? v.map(canon) : v && typeof v === "object" ? Object.fromEntries(Object.entries(v).filter(([, x]) => x !== undefined && x !== null).sort(([a], [b]) => a.localeCompare(b)).map(([k, x]) => [k, canon(x)])) : v);
const sign = (body: unknown) => createHmac("sha256", secret()).update(`buyer-preview:${JSON.stringify(canon(body))}`).digest("base64url").slice(0, 32);
export function verifyPreview(body: unknown, sig: string) {
  const want = Buffer.from(sign(body));
  const got = Buffer.from(sig);
  return want.length === got.length && timingSafeEqual(want, got);
}

export const whoKey = (ip: string | null, visitor: string | null) => createHash("sha256").update(visitor ? `v:${visitor}` : `ip:${ip ?? "?"}`).digest("hex").slice(0, 16);

async function underCaps(db: Db, who: string, now: Date) {
  const day = new Date(now.getTime() - 864e5);
  const runs = and(eq(agentRuns.agent, "buyer-preview"), eq(agentRuns.action, "preview"), gte(agentRuns.createdAt, day));
  const [mine] = await db.select({ n: count() }).from(agentRuns).where(and(runs, sql`${agentRuns.meta}->>'who' = ${who}`));
  if (mine.n >= BUYER_PREVIEW.perVisitorDay) return false;
  const [all] = await db.select({ n: count() }).from(agentRuns).where(runs);
  return all.n < BUYER_PREVIEW.perDay;
}

/** Turns found places into the few we show, best first, each with one reason a person can check. */
export function rankPreview(found: { place: Place; term: string; type: string }[], own: string, region: string, max: number = BUYER_PREVIEW.show, lang = "en"): PreviewBuyer[] {
  const seen = new Set<string>();
  const out: (PreviewBuyer & { score: number })[] = [];
  for (const { place, term, type } of found) {
    if (place.closed || !place.name) continue;
    const host = place.website ? siteHost(place.website) : null;
    if (place.website && !host) continue; // a directory or social page, not the company
    if (host && (host === own || host.endsWith(`.${own}`))) continue;
    const key = host ?? fold(place.name);
    if (seen.has(key)) continue;
    seen.add(key);
    const { score, reasons } = scoreBuyer(place, { type, term, region }, { regions: region ? [region] : [] });
    const r = reasons[0];
    out.push({ name: place.name, city: place.city ?? place.region, category: place.category, website: place.website, source: place.source, reason: r ? reasonText(r.code, r.v ?? {}, lang, r.text) : "", link: r?.source ?? place.mapsUrl ?? place.sourceUrl, ...(r?.code === "tender" ? { tender: true } : {}), score });
  }
  return out.sort((a, b) => b.score - a.score).slice(0, max).map(({ score: _s, ...b }) => b);
}

const REASONS: Record<string, Record<string, string>> = {
  en: { tender: 'Bought through a public tender: "{title}"', category: 'Listed as "{category}"', name: 'Its name is close to "{type}"', web: 'Found on the web for "{term}"', search: 'Found when searching "{term}"' },
  it: { tender: 'Ha comprato con una gara pubblica: "{title}"', category: 'Registrata come "{category}"', name: 'Il nome è vicino a "{type}"', web: 'Trovata sul web per "{term}"', search: 'Trovata cercando "{term}"' },
  de: { tender: 'Hat über eine öffentliche Ausschreibung gekauft: "{title}"', category: 'Eingetragen als "{category}"', name: 'Der Name passt zu "{type}"', web: 'Im Web gefunden für "{term}"', search: 'Gefunden bei der Suche nach "{term}"' },
  fa: { tender: "از طریق مناقصه عمومی خرید کرده: «{title}»", category: "ثبت‌شده با عنوان «{category}»", name: "نامش به «{type}» نزدیک است", web: "در وب برای «{term}» پیدا شد", search: "در جستجوی «{term}» پیدا شد" },
};
function reasonText(code: string, v: Record<string, unknown>, lang: string, fallback: string) {
  const t = (REASONS[lang] ?? REASONS.en)[code];
  return t ? t.replace(/\{(\w+)\}/g, (_, k) => String(v[k] ?? "")) : fallback;
}

export type PreviewDeps = { finders?: CompanySearch[]; budgetMs?: number; model?: Llm | null };

/** The language people search in, in that country (DE → de, IT → it), from the runtime's own locale data. */
export function countryLang(cc: string) {
  try {
    return new Intl.Locale(`und-${cc}`).maximize().language;
  } catch {
    return "en";
  }
}

const termsAnswer = z.object({ local: z.array(z.string().min(2).max(60)).max(3).default([]), words: z.array(z.string().min(3).max(40)).max(16).default([]) });

/**
 * "Who buys from you" in the country's own language (map names and categories are written in it), plus short words
 * that mark a fitting company in both languages. Without a model: the visitor's own words only.
 */
export async function localTerms(who: string, cc: string, model: Llm | null) {
  const own = who.split(/,|;| and | und | e | و /).map((t) => t.trim()).filter((t) => t.length >= 2);
  const plain = { terms: own.slice(0, BUYER_PREVIEW.maxTerms), words: wordsOf(own.join(" ")) };
  const lang = countryLang(cc);
  if (!model) return plain;
  try {
    const r = await model.complete({
      tier: "light", maxTokens: 300, timeoutMs: BUYER_PREVIEW.aiMs,
      messages: [{ role: "user", content: `A company looks for buyers of this kind: "${who.slice(0, 120)}". Country code ${cc}, language code ${lang}.
Give the Google Maps search terms a local person would type for this kind of company, in language "${lang}" (1 or 2 terms, short, common words), and up to 12 short word stems (in "${lang}" and in English) that appear in the names or categories of such companies.
Answer JSON only: {"local":["..."],"words":["..."]}` }],
    });
    const a = termsAnswer.parse(extractJson(r.text));
    const local = a.local.filter((t) => fold(t) !== fold(own[0] ?? ""));
    return { terms: [...local.slice(0, BUYER_PREVIEW.maxTerms), ...own].slice(0, BUYER_PREVIEW.maxTerms + 1), words: [...new Set([...plain.words, ...a.words.flatMap(wordsOf)])] };
  } catch {
    return plain;
  }
}

const wordsOf = (t: string) => fold(t).split(" ").filter((w) => w.length >= 4).map((w) => w.slice(0, Math.max(4, w.length - 2)));

const keepAnswer = z.object({ keep: z.array(z.number().int().min(1).max(50)).max(50) });

/**
 * Only companies that plausibly are the kind of buyer asked for: fewer good ones beat five weak ones (2026-12-26 live
 * test: a computer maker and a laser shop came up for "packaging machine builders"). The model judges names and
 * categories; without a model (or if it fails) a company stays only when its category or name carries one of the words,
 * or it bought through a public tender.
 */
export async function keepRelevant(found: PreviewBuyer[], who: string, words: string[], model: Llm | null): Promise<PreviewBuyer[]> {
  if (!found.length) return found;
  if (model) {
    try {
      const list = found.map((b, i) => `${i + 1}. ${b.name}${b.category ? ` (${b.category})` : ""}${b.city ? `, ${b.city}` : ""}`).join("\n");
      const r = await model.complete({
        tier: "light", maxTokens: 200, timeoutMs: BUYER_PREVIEW.aiMs,
        messages: [{ role: "user", content: `Kind of company wanted: "${who.slice(0, 120)}".
Which of these companies are plausibly this kind of company (judge by name and category; drop unrelated trades)?
${list}
Answer JSON only: {"keep":[numbers]}` }],
      });
      const keep = new Set(keepAnswer.parse(extractJson(r.text)).keep);
      return found.filter((_b, i) => keep.has(i + 1));
    } catch {
      /* fall through to the word check */
    }
  }
  return found.filter((b) => b.tender || words.some((w) => fold(`${b.name} ${b.category ?? ""}`).includes(w)));
}

export async function previewBuyers(db: Db, raw: unknown, ctx: { ip: string | null; visitor: string | null; now?: Date }, deps: PreviewDeps = {}): Promise<PreviewResult> {
  const p = previewInput.safeParse(raw);
  if (!p.success) throw new AppError(400, "invalid", p.error.issues[0]?.message ?? "invalid input");
  const site = siteHost(p.data.site);
  if (!site) throw new AppError(400, "bad_site", "enter your company website");
  const place = parseWhere(p.data.where);
  if (!place) throw new AppError(400, "bad_where", "name a country");
  const locale = isLocale(p.data.locale) ? p.data.locale : "en-gb";
  const lang = LOCALES[locale].lang;
  const now = ctx.now ?? new Date();
  const who = whoKey(ctx.ip, ctx.visitor);
  const base = { site, country: place.country, region: place.region };
  const result = (status: PreviewResult["status"], buyers: PreviewBuyer[]): PreviewResult => ({ status, ...base, buyers, sig: sign({ ...base, status, buyers }) });

  // cheap sources only: the map and public tenders (the AI web search stays with the paid buyer finder)
  const finders = (deps.finders ?? companySearchesFromEnv()).filter((f) => BUYER_PREVIEW.sources.includes(f.source ?? "maps"));
  if (!finders.length || !(await agentStatus(db, "buyer-preview", now)).allowed || !(await underCaps(db, who, now))) return result("busy", []);

  const budget = deps.budgetMs ?? BUYER_PREVIEW.budgetMs;
  const model = deps.model !== undefined ? deps.model : llmEnabled() ? llm() : null;
  const buyers = await runAgent(db, "buyer-preview", "preview", async () => {
    const { terms, words } = await localTerms(p.data.who, place.country, model);
    const jobs = finders.flatMap((f) => terms.map(async (term) => {
      const rows = await Promise.race([
        f.search({ term, region: f.source === "tender" ? "" : place.region, country: place.country, max: BUYER_PREVIEW.perSearch }),
        new Promise<Place[]>((resolve) => setTimeout(() => resolve([]), budget)),
      ]).catch(() => [] as Place[]);
      return rows.map((row) => ({ place: { ...row, source: row.source ?? f.source ?? "maps" }, term, type: term }));
    }));
    const ranked = rankPreview((await Promise.all(jobs)).flat(), site, place.region, BUYER_PREVIEW.judge, lang);
    return (await keepRelevant(ranked, p.data.who, words, model)).slice(0, BUYER_PREVIEW.show).map(({ tender: _t, ...b }) => b);
  }, { who, site, country: place.country, sources: finders.map((f) => f.source) }).catch(() => null);
  if (buyers === null) return result("busy", []);
  return result(buyers.length ? "ok" : "none", buyers);
}

export const saveInput = z.object({
  locale: z.string().max(10),
  email: z.email().max(200),
  consent: z.literal(true),
  consentText: z.string().min(10).max(1000),
  who: z.string().trim().max(120).default(""),
  preview: z.object({
    status: z.enum(["ok", "none", "busy"]),
    site: z.string().max(200),
    country: z.string().length(2),
    region: z.string().max(120),
    buyers: z.array(z.object({ name: z.string().max(200), city: z.string().max(120).optional(), category: z.string().max(200).optional(), website: z.string().max(300).optional(), source: z.string().max(20).optional(), reason: z.string().max(400), link: z.string().max(600).optional() })).max(10),
    sig: z.string().max(64),
  }),
  website: z.string().max(0).optional(), // honeypot
});

/** The visitor wants the list: lead + CRM company in one transaction, then the list and a booking link go out by email. */
export async function saveBuyerPreview(db: Db, actor: Actor, raw: unknown) {
  const p = saveInput.safeParse(raw);
  if (!p.success) throw new AppError(400, "invalid", p.error.issues[0]?.message ?? "invalid input");
  const { preview, who } = p.data;
  const { sig, ...body } = preview;
  if (!verifyPreview(body, sig)) throw new AppError(400, "bad_preview", "search again, please");
  const locale = isLocale(p.data.locale) ? p.data.locale : "en-gb";
  const now = new Date();
  return db.transaction(async (tx) => {
    const lead = await insertLead(tx, actor, {
      email: p.data.email, industry: BUYER_PREVIEW.leadIndustry, country: preview.country, locale, hook: BUYER_PREVIEW.hook,
      answers: { site: preview.site, who: who.slice(0, 120), where: [preview.region, preview.country].filter(Boolean).join(", "), found: preview.buyers.length },
      tags: ["customer-finding"], consent: true, consentText: p.data.consentText,
    });
    const key = `lead:${lead.id}`;
    let [pr] = await tx.select().from(prospects).where(eq(prospects.key, key));
    if (!pr) {
      [pr] = await tx.insert(prospects).values({ name: preview.site, key, website: preview.site, industry: BUYER_PREVIEW.leadIndustry, country: preview.country, source: BUYER_PREVIEW.hook, leadId: lead.id, signals: { buyerPreview: { who, where: preview.region, buyers: preview.buyers } } }).returning();
      await tx.insert(contacts).values({ prospectId: pr.id, email: p.data.email.trim().toLowerCase(), emailConsent: true, source: "lead" });
      await emit(tx, actor, "prospect.added", { type: "prospect", id: pr.id }, { industry: BUYER_PREVIEW.leadIndustry, country: preview.country, source: BUYER_PREVIEW.hook });
      await moveStage(tx, actor, pr.id, "interested", now, "buyer preview: asked for the list");
    }
    const facts = { leadId: lead.id, prospectId: pr.id, country: preview.country, found: preview.buyers.length, site: preview.site };
    await emit(tx, actor, "buyer_preview.saved", { type: "lead", id: lead.id }, facts);
    await audit(tx, actor, "buyer_preview.saved", { type: "lead", id: lead.id }, null, facts);
    return { ok: true, found: preview.buyers.length, bookUrl: bookingUrl(locale, pr.id, "call-request") };
  });
}

/** The list as plain text for the email (names, place, reason, website). */
export function listText(buyers: PreviewBuyer[], locale: string) {
  const c = heroCopy(locale).box;
  return buyers.map((b, i) => `${i + 1}. ${b.name}${b.city ? ` (${b.city})` : ""}\n   ${c.reason}: ${b.reason}${b.website ? `\n   ${c.website}: ${b.website}` : ""}`).join("\n\n");
}
