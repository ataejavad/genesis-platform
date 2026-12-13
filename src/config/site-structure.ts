/*
 * Public site structure (Javad 2026-12-10, thread "Define one core message and customer journey"):
 * one mother site + one site per industry × country (/hub/<industry>/<cc>), all from ONE brand template (doc 00 §9.8):
 * same logo, colours, fonts, layout and voice; only the content changes. Menu (Javad 2026-12-13): two service groups,
 * Solutions (5 outcome groups, single results) and AI transformation (the path L0 free check-up … L5 Persona, paid), plus Your industry · Insights. No prices on the site for now (Javad: price follows the
 * solutions a customer picks). Words name results, never tools (sell results, not tools).
 */
import type { L } from "@/mock/site";
import { PATH } from "./path";

type T = L & { it: string; de: string };

/* ───────────── Five solution groups (the 9 Persona areas, simplified for customers) ───────────── */

/** A live service with its own page (not a catalogue product), e.g. "Buy smarter" → /buy-sell. Mother site only. */
export type GroupLink = { path: string; icon: string; name: T };

export type SolutionGroup = { id: string; name: T; promise: T; products: string[]; links?: GroupLink[]; coming: T[] };

export const SOLUTION_GROUPS: SolutionGroup[] = [
  {
    id: "sales",
    name: { en: "Customers & sales", it: "Clienti e vendite", de: "Kunden & Vertrieb", fa: "مشتری و فروش" },
    promise: { en: "More quotes out, more of them won.", it: "Più preventivi inviati, più commesse vinte.", de: "Mehr Angebote raus, mehr Aufträge gewonnen.", fa: "پیش‌فاکتور بیشتر، سفارش بیشتر." },
    products: ["quote-agent", "drawing-quote", "followup-agent"],
    coming: [],
  },
  {
    id: "service",
    name: { en: "Customer service", it: "Servizio ai clienti", de: "Kundenservice", fa: "خدمت به مشتری" },
    promise: { en: "Every customer answered, every job documented.", it: "Ogni cliente ha risposta, ogni intervento è documentato.", de: "Jeder Kunde bekommt Antwort, jeder Einsatz ist dokumentiert.", fa: "هر مشتری جواب می‌گیرد، هر کار ثبت می‌شود." },
    products: ["phone-agent", "field-reports"],
    coming: [],
  },
  {
    id: "money",
    name: { en: "Money & costs", it: "Soldi e costi", de: "Geld & Kosten", fa: "پول و هزینه" },
    promise: { en: "Lower running costs, every incentive claimed.", it: "Costi fissi più bassi, ogni incentivo ottenuto.", de: "Niedrigere laufende Kosten, jede Förderung genutzt.", fa: "هزینه‌ی ثابت کمتر، هر مشوق گرفته می‌شود." },
    products: ["incentive-docs"],
    // one cost service only: "Buy smarter" (live, early access) replaces the old "Recurring costs cut · coming" line (2026-12-13)
    links: [{ path: "buy-sell", icon: "buy-sell", name: { en: "Lower fixed costs", it: "Costi fissi più bassi", de: "Niedrigere Fixkosten", fa: "هزینه‌ی ثابت کمتر" } }],
    coming: [],
  },
  {
    id: "law",
    name: { en: "Law & risk", it: "Leggi e rischi", de: "Recht & Risiko", fa: "قانون و ریسک" },
    promise: { en: "Documents ready, new rules explained before they bite.", it: "Documenti pronti, nuove regole spiegate in tempo.", de: "Unterlagen bereit, neue Regeln rechtzeitig erklärt.", fa: "مدارک آماده، قانون تازه به‌موقع توضیح داده می‌شود." },
    products: ["compliance-pack"],
    coming: [{ en: "New rules, explained for you", it: "Nuove regole, spiegate per voi", de: "Neue Regeln, für Sie erklärt", fa: "قانون‌های تازه، توضیح‌داده‌شده برای شما" }],
  },
  {
    id: "team",
    name: { en: "Team & management", it: "Squadra e gestione", de: "Team & Führung", fa: "تیم و مدیریت" },
    promise: { en: "Work planned, the owner sees one page a month.", it: "Lavoro pianificato, il titolare legge una pagina al mese.", de: "Arbeit geplant, der Chef liest eine Seite im Monat.", fa: "کارها برنامه‌ریزی‌شده، مدیر ماهی یک صفحه می‌خواند." },
    products: [],
    coming: [
      { en: "Work planned for the team", it: "Lavoro pianificato per la squadra", de: "Arbeit fürs Team geplant", fa: "برنامه‌ریزی کار تیم" },
      { en: "One-page monthly report", it: "Report mensile in una pagina", de: "Monatsbericht auf einer Seite", fa: "گزارش ماهانه در یک صفحه" },
    ],
  },
];

/* ───────────── Levels = the one AI transformation path (src/config/path.ts) ───────────── */

export type Level = { id: string; level: string; name: T; /** narrow staircase label */ short?: T; desc: T; free?: boolean; later?: boolean; recommended?: boolean };

// L0 free check-up … L5 Persona (paid). One framework for the whole site (Javad 2026-12-13).
export const LEVELS: Level[] = PATH.map(({ id, level, name, short, desc, free, recommended }) => ({ id, level, name, short, desc, free, recommended }));

/* ───────────── Industry package: the first offer of every industry × country site ───────────── */

/** Up to four solutions that matter most for this trade in this country (order = catalogue order). */
export const packageSize = 4;

/* ───────────── Industry × country sites (same template; only content changes) ───────────── */

/*
 * Industry × country sites are rows (tables industries + industry_sites, Cockpit › Markets & hubs; Javad 2026-12-11),
 * never a list in code. A row goes live when its first research page is approved; the hub factory fills the rest.
 * `label` is the trade name in the chip ("Impianti" → "Impianti · Italia"), never a sub-brand (doc 00 §9.8).
 */

/** One industry site as the visitor sees it, already in their language. */
export type SiteRow = { industry: string; country: string; label: string; headline: string; live: boolean; /** short pains from the preview facts, in the visitor's language */ pains?: string[] };

export const siteHref = (locale: string, s: Pick<SiteRow, "industry" | "country">) => `/${locale}/hub/${s.industry}/${s.country.toLowerCase()}`;
export const siteLabel = (trade: string, country: string, locale: string) =>
  `${trade} · ${new Intl.DisplayNames([locale.slice(0, 2)], { type: "region" }).of(country.toUpperCase()) ?? country}`;
