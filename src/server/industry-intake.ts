import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { and, eq } from "drizzle-orm";
import type { Db } from "@/db";
import { events, industrySites } from "@/db/schema";
import { type IntakeGuess, intakeEnabled, readIndustrySentence } from "@/agents/industry-intake";
import { LOCALES, type Locale } from "@/config/locales";
import type { SiteStatus } from "@/lib/catalog";
import type { Actor } from "./actor";
import { classifyText, invalidateCatalog, listIndustriesRaw, saveIndustry, saveSite, setSiteStatus } from "./catalog";
import { audit, emit } from "./events";

/*
 * Start an industry from one sentence (Javad 2026-12-27). "نانوایی، ایتالیا" → industry row (new or the existing one
 * it means) + industry × country site row, research asked for now; the hub factory does the rest (research with the
 * culture profile → translations → pages → trade pack), and nothing is public before Javad approves.
 * Checks: NACE codes against the taxonomy table (saveIndustry), the country against ISO names, an existing site is
 * never added twice (it is only asked for research again). Undo pauses what the sentence created.
 * Requests can also wait as data in data/industry-requests/*.json ([{ "id", "text" }]); the production deploy starts
 * each id once.
 */

export type IntakeResult = { industry: string; country: string; name: string; nace: string[]; locales: string[]; newIndustry: boolean; newSite: boolean; summary: string };
type Read = typeof readIndustrySentence;

const ISO = (() => {
  // every ISO 3166 code Intl knows, from the A-Z grid (no country list in code)
  const dn = new Intl.DisplayNames(["en"], { type: "region", fallback: "none" });
  const out: string[] = [];
  for (let a = 65; a <= 90; a++) for (let b = 65; b <= 90; b++) {
    const c = String.fromCharCode(a, b);
    try {
      // aliases of a current code (DD → DE) are left out
      if (dn.of(c) && Intl.getCanonicalLocales(`und-${c}`)[0] === `und-${c}`) out.push(c);
    } catch {}
  }
  return out;
})();
const norm = (s: string) => s.toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/[\u200c\u200f]/g, "");

/** Country named in the sentence, in any of our languages (Intl names), or null. */
export function countryIn(text: string): string | null {
  const t = ` ${norm(text)} `;
  for (const l of [...new Set(Object.values(LOCALES).map((x) => x.lang))]) {
    const dn = new Intl.DisplayNames([l], { type: "region", fallback: "none" });
    for (const c of ISO) {
      const n = dn.of(c);
      if (n && n.length > 3 && t.includes(norm(n))) return c;
    }
  }
  return null;
}

/** Site languages: English (x-default) plus our languages spoken in that country. */
export const siteLocales = (country: string): Locale[] => [...new Set(["en-gb" as Locale, ...(Object.keys(LOCALES) as Locale[]).filter((l) => LOCALES[l].country === country)])];

export async function startIndustry(db: Db, actor: Actor, text: string, deps: { read?: Read; now?: Date; request?: string } = {}): Promise<IntakeResult> {
  const now = deps.now ?? new Date();
  const sentence = text.trim();
  if (sentence.length < 3) throw new Error("write the trade and the country, e.g. “bakeries, Italy”");
  const known = await listIndustriesRaw(db);
  let guess: IntakeGuess | null = null;
  if (deps.read || intakeEnabled()) guess = await (deps.read ?? readIndustrySentence)(sentence, known.map((k) => ({ slug: k.slug, name: k.name.en ?? k.slug, nace: k.nace })));
  // the country: the model's answer only when it is a real ISO code, else the names in the sentence
  const country = guess && ISO.includes(guess.country) ? guess.country : countryIn(sentence);
  if (!country) throw new Error("which country? write it in the sentence, e.g. “bakeries, Italy”");
  // the industry: one we have (the model said so, or our keywords match), else the model's new row
  let slug = guess?.existing && known.some((k) => k.slug === guess!.existing) ? guess.existing : null;
  if (!slug) slug = (await classifyText(db, sentence).catch(() => null))?.industry ?? null;
  // a row someone already added by hand: same slug (bakery / bakeries) or the same NACE classes
  if (!slug && guess?.slug) {
    const stem = (x: string) => x.replace(/(ies|es|s)$/, "");
    const same = known.find((k) => stem(k.slug) === stem(guess!.slug)) ?? known.find((k) => guess!.nace.length > 0 && k.nace.length === guess!.nace.length && guess!.nace.every((c) => k.nace.includes(c)));
    if (same) slug = same.slug;
  }
  let newIndustry = false;
  if (!slug) {
    if (!guess?.slug || !guess.nace.length || !guess.name.en) throw new Error(guess ? "the trade could not be understood: name it more plainly" : "a new trade needs the AI model to read it; no model is connected (use the form below)");
    // saveIndustry checks every NACE code against NACE Rev. 2.1 and refuses typos
    await saveIndustry(db, actor, { slug: guess.slug, nace: guess.nace, name: Object.fromEntries(Object.entries(guess.name).filter(([, v]) => typeof v === "string" && v.trim())), keywords: safeRegex(guess.keywords), status: "planned" });
    slug = guess.slug;
    newIndustry = true;
  }
  const ind = (await listIndustriesRaw(db)).find((k) => k.slug === slug)!;
  const [site] = await db.select().from(industrySites).where(and(eq(industrySites.industry, slug), eq(industrySites.country, country)));
  const locales = site?.locales ?? siteLocales(country);
  if (!site) {
    const headline = guess?.headline?.en ? guess.headline : { en: `${ind.name.en ?? slug}: industry page in preparation` };
    await saveSite(db, actor, { industry: slug, country, label: ind.name, headline: Object.fromEntries(Object.entries(headline).filter(([, v]) => typeof v === "string" && v.trim()).map(([k, v]) => [k, String(v).slice(0, 200)])), locales });
  } else if (site.status === "paused") {
    await setSiteStatus(db, actor, slug, country, "planned");
  }
  // research now (the factory picks rows asked for by hand first)
  const status: SiteStatus = site?.status === "live" ? "live" : site && site.status !== "paused" ? (site.status as SiteStatus) : "researching";
  await setSiteStatus(db, actor, slug, country, status, { nextResearchAt: now, lastError: null });
  invalidateCatalog();
  const result: IntakeResult = { industry: slug, country, name: ind.name.en ?? slug, nace: ind.nace, locales, newIndustry, newSite: !site, summary: "" };
  result.summary = `${result.name} (${result.nace.join(", ")}) · ${country} · ${locales.join(", ")}${site ? " · already there: research asked again" : ""}`;
  await db.transaction(async (tx) => {
    await emit(tx, actor, "industry.started", { type: "industry_site", id: `${slug}-${country}` }, { text: sentence.slice(0, 300), ...result, request: deps.request ?? null });
    await audit(tx, actor, "industry.started", { type: "industry_site", id: `${slug}-${country}` }, null, { text: sentence.slice(0, 300), newIndustry, newSite: !site });
  });
  return result;
}

function safeRegex(s: string) {
  try {
    new RegExp(s, "i");
    return s.slice(0, 400);
  } catch {
    return "";
  }
}

/** Undo a start: pauses the site row, and the industry when the sentence created it (rows stay, nothing is deleted). */
export async function undoIndustryStart(db: Db, actor: Actor, industry: string, country: string) {
  await setSiteStatus(db, actor, industry, country, "paused", { nextResearchAt: null });
  const ind = (await listIndustriesRaw(db)).find((k) => k.slug === industry);
  const sites = (await db.select().from(industrySites).where(eq(industrySites.industry, industry))).filter((s) => s.status !== "paused");
  if (ind && !sites.length && ind.status !== "live") await saveIndustry(db, actor, { ...ind, keywords: ind.keywords?.all ?? "", status: "paused" });
  invalidateCatalog();
}

/** Requests waiting as data (data/industry-requests/*.json): each id is started once, on the production deploy. */
export async function startRequestedIndustries(db: Db, actor: Actor, root = "data/industry-requests", read?: Read) {
  if (!existsSync(root)) return { started: [] as string[], failed: [] as string[] };
  const done = new Set((await db.select({ payload: events.payload }).from(events).where(eq(events.type, "industry.started"))).map((e) => String(e.payload.request ?? "")).filter(Boolean));
  const out = { started: [] as string[], failed: [] as string[] };
  for (const f of readdirSync(root).filter((x) => x.endsWith(".json"))) {
    const list = JSON.parse(readFileSync(path.join(root, f), "utf8")) as { id: string; text: string }[];
    for (const r of list.filter((x) => x.id && x.text && !done.has(x.id))) {
      try {
        out.started.push((await startIndustry(db, actor, r.text, { read, request: r.id })).summary);
      } catch (err) {
        out.failed.push(`${r.id}: ${err instanceof Error ? err.message : "failed"}`);
      }
    }
  }
  return out;
}

/** The founder's chat: "/industry <sentence>" (or "صنف <sentence>") starts one; "/undo <industry> <CC>" pauses it. Null = not a command. */
export async function adminIndustryCommand(db: Db, by: string, raw: string): Promise<string | null> {
  const text = raw.trim();
  const actor: Actor = { type: "user", id: `telegram:${by}` };
  const undo = text.match(/^\/undo\s+([a-z0-9-]+)\s+([a-z]{2})$/i);
  if (undo) {
    await undoIndustryStart(db, actor, undo[1].toLowerCase(), undo[2].toUpperCase());
    return `Paused: ${undo[1].toLowerCase()} · ${undo[2].toUpperCase()}`;
  }
  const m = text.match(/^(?:\/industry|\/new|صنف(?:\s*جدید)?:?)\s+(.+)$/is);
  if (!m) return null;
  const r = await startIndustry(db, actor, m[1]);
  return `✅ ${r.summary}\nResearch starts with the next hub factory run; drafts come to you for approval.\nUndo: /undo ${r.industry} ${r.country}`;
}
