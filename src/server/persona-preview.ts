import { z } from "zod";
import type { Db } from "@/db";
import { LOCALES, type Locale } from "@/config/locales";
import { siteLabel } from "@/config/site-structure";
import { AppError } from "./errors";
import { buildHubDoc, getHubDoc, loadResearch, type HubDoc } from "./hubs";
import { checkVat, splitVat } from "./vies";

/*
 * The hero's 60-second check (Javad 2026-12-10, research "Competitor site hooks"): the visitor types the company name
 * or VAT number, picks one of three questions, and sees a first Persona with three findings that are about money,
 * before any sign-up (value first, email only to save it). Findings come from the industry site's sourced research,
 * so nothing is invented: the nearest incentive or deadline, the tender alert, and the trade's first money leak.
 * Nothing is stored here; saving goes through the normal lead capture (hook "persona-preview", double opt-in).
 */

export const FOCUS = ["deadlines", "tenders", "leak"] as const;
export type Focus = (typeof FOCUS)[number];

export const previewInput = z.object({
  query: z.string().trim().min(2).max(120),
  industry: z.string().regex(/^[a-z0-9-]+$/).max(60),
  country: z.string().length(2).transform((c) => c.toUpperCase()),
  locale: z.enum(Object.keys(LOCALES) as [Locale, ...Locale[]]),
  focus: z.enum(FOCUS).default("deadlines"),
});

export type Finding = {
  kind: Focus;
  title: string;
  text: string;
  action: string | null;
  date: string | null;
  daysLeft: number | null;
  source: { name: string; url: string } | null;
};

export type PersonaPreview = {
  company: { name: string; vat: "verified" | "not_found" | "none" };
  trade: string;
  country: string;
  focus: Focus;
  findings: Finding[];
};

// Looks like a VAT number (with or without country prefix), not a company name.
export const looksLikeVat = (q: string) => /^([A-Za-z]{2})?[\d\s.-]{8,15}$/.test(q.trim()) && q.replace(/\D/g, "").length >= 8;

const daysTo = (d: string, now: Date) => Math.ceil((new Date(`${d}T00:00:00Z`).getTime() - now.getTime()) / 86_400_000);

/** The three findings from an industry site's research, the chosen question first. */
export function findingsFrom(doc: HubDoc, focus: Focus, now = new Date()): Finding[] {
  const dated = doc.deadlines.filter((d) => d.date && daysTo(d.date, now) >= 0);
  const d = dated[0] ?? doc.deadlines.find((x) => !x.date) ?? null;
  const pain = doc.pains[0];
  const fix = doc.solutions[0];
  const src = (s?: { name: string; url: string }) => (s ? { name: s.name, url: s.url } : null);
  const all: Finding[] = [];
  if (d) all.push({ kind: "deadlines", title: d.title, text: d.what, action: d.offer, date: d.date, daysLeft: d.date ? daysTo(d.date, now) : null, source: src(d.sources[0]) });
  // No tender feed yet for every trade: the finding is the weekly alert itself, with no invented numbers.
  all.push({ kind: "tenders", title: "", text: "", action: null, date: null, daysLeft: null, source: null });
  if (pain && fix) all.push({ kind: "leak", title: fix.title, text: pain.text, action: fix.outcome, date: null, daysLeft: null, source: src(pain.sources[0]) });
  return [...all.filter((f) => f.kind === focus), ...all.filter((f) => f.kind !== focus)];
}

/** Trades the check can answer (every industry × country with research), labelled like the industry site chip. */
export function previewTrades(locale: string) {
  const lang = locale.slice(0, 2);
  const t = (l: { en: string } & Record<string, string>) => l[lang] || l.en;
  return loadResearch().map((r) => ({ industry: r.industry, country: r.country, label: siteLabel(t(r.site?.label ?? r.name), r.country, locale) }));
}

export async function previewPersona(db: Db, raw: unknown, opts: { fetchImpl?: typeof fetch; now?: Date } = {}): Promise<PersonaPreview> {
  const parsed = previewInput.safeParse(raw);
  if (!parsed.success) throw new AppError(400, "invalid", parsed.error.issues[0]?.message ?? "invalid input");
  const { query, industry, country, locale, focus } = parsed.data;
  const research = loadResearch().find((r) => r.industry === industry && r.country === country);
  if (!research) throw new AppError(404, "not_found", "no research for this industry and country");
  const approved = await getHubDoc(db, locale, industry, country).catch(() => null);
  const doc = approved?.doc ?? buildHubDoc(research, null, locale);

  let company: PersonaPreview["company"] = { name: query, vat: "none" };
  if (looksLikeVat(query) && splitVat(query, country)) {
    const r = await checkVat(query, country, opts.fetchImpl);
    company = r?.valid ? { name: r.name ?? query, vat: "verified" } : r ? { name: query, vat: "not_found" } : { name: query, vat: "none" };
  }
  return { company, trade: doc.site?.label ?? doc.name, country, focus, findings: findingsFrom(doc, focus, opts.now) };
}
