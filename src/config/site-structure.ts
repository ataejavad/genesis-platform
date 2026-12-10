/*
 * Public site structure (Javad 2026-12-10, thread "Define one core message and customer journey"):
 * one mother site + one site per industry × country (/hub/<industry>/<cc>), all from ONE brand template (doc 00 §9.8):
 * same logo, colours, fonts, layout and voice; only the content changes. Menu: Your industry · Solutions (5 outcome
 * groups) · Persona · Packages (autonomy levels) · Insights. No prices on the site for now (Javad: price follows the
 * solutions a customer picks). Words name results, never tools (sell results, not tools).
 */
import type { L } from "@/mock/site";

type T = L & { it: string; de: string };

/* ───────────── Five solution groups (the 9 Persona areas, simplified for customers) ───────────── */

export type SolutionGroup = { id: string; name: T; promise: T; products: string[]; coming: T[] };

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
    coming: [{ en: "Recurring costs cut", it: "Costi ricorrenti ridotti", de: "Laufende Kosten gesenkt", fa: "کاهش هزینه‌های تکراری" }],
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

/* ───────────── Packages = autonomy levels of the Persona ───────────── */

export type Level = { id: string; level: string; name: T; desc: T; free?: boolean; later?: boolean };

export const LEVELS: Level[] = [
  { id: "persona", level: "L1", free: true, name: { en: "Persona", it: "Persona", de: "Persona", fa: "پرسونا" },
    desc: { en: "Free, for good. The digital twin of your company: costs, contracts, deadlines, people.", it: "Gratis, per sempre. Il gemello digitale della vostra azienda: costi, contratti, scadenze, persone.", de: "Kostenlos, dauerhaft. Der digitale Zwilling Ihres Unternehmens: Kosten, Verträge, Fristen, Menschen.", fa: "رایگان، برای همیشه. همزاد دیجیتال شرکت شما: هزینه‌ها، قراردادها، مهلت‌ها، افراد." } },
  { id: "start", level: "L2", name: { en: "Start", it: "Start", de: "Start", fa: "شروع" },
    desc: { en: "One area runs by itself. You approve; we report the result every month.", it: "Un'area va avanti da sola. Voi approvate, noi vi mostriamo il risultato ogni mese.", de: "Ein Bereich läuft von selbst. Sie geben frei, wir berichten jeden Monat das Ergebnis.", fa: "یک بخش خودش کار می‌کند. شما تأیید می‌کنید، ما هر ماه نتیجه را گزارش می‌دهیم." } },
  { id: "grow", level: "L3", name: { en: "Grow", it: "Crescita", de: "Wachstum", fa: "رشد" },
    desc: { en: "Several areas working together. Your Persona suggests, a manager decides.", it: "Più aree che lavorano insieme. La Persona propone, un responsabile decide.", de: "Mehrere Bereiche arbeiten zusammen. Die Persona schlägt vor, eine Führungskraft entscheidet.", fa: "چند بخش با هم کار می‌کنند. پرسونا پیشنهاد می‌دهد، مدیر تصمیم می‌گیرد." } },
  { id: "autopilot", level: "L4", name: { en: "Autopilot", it: "Pilota automatico", de: "Autopilot", fa: "خلبان خودکار" },
    desc: { en: "Daily running handled. You see exceptions and decisions only, with one fixed contact.", it: "La gestione quotidiana è fatta. Vedete solo eccezioni e decisioni, con un referente fisso.", de: "Der Alltag läuft. Sie sehen nur Ausnahmen und Entscheidungen, mit einem festen Ansprechpartner.", fa: "کار روزانه می‌چرخد. شما فقط استثناها و تصمیم‌ها را می‌بینید، با یک مسئول ثابت." } },
  { id: "network", level: "L5", later: true, name: { en: "Network", it: "Rete", de: "Netzwerk", fa: "شبکه" },
    desc: { en: "Later: your Persona asks for and compares offers from other companies, within limits you set.", it: "In seguito: la Persona chiede e confronta offerte di altre aziende, nei limiti che fissate.", de: "Später: Ihre Persona holt Angebote anderer Firmen ein und vergleicht sie, in Ihren Grenzen.", fa: "بعداً: پرسونا در حدی که تعیین می‌کنید از شرکت‌های دیگر پیشنهاد می‌گیرد و مقایسه می‌کند." } },
];

/* ───────────── Industry package: the first offer of every industry × country site ───────────── */

/** Up to four solutions that matter most for this trade in this country (order = catalogue order). */
export const packageSize = 4;

/* ───────────── Industry × country sites (same template; only content changes) ───────────── */

export type IndustrySite = { industry: string; country: string; label: T; headline: T; live: boolean };

/** One row = one industry site. `label` is the chip next to the logo ("Impianti · Italia"), never a sub-brand. */
export const INDUSTRY_SITES: IndustrySite[] = [
  {
    industry: "installers", country: "IT", live: true,
    label: { en: "Installers · Italy", it: "Impianti · Italia", de: "Installateure · Italien", fa: "تأسیسات · ایتالیا" },
    headline: { en: "Less paperwork, more jobs on site.", it: "Meno pratiche, più cantieri.", de: "Weniger Papierkram, mehr Baustellen.", fa: "کاغذبازی کمتر، کار بیشتر سر پروژه." },
  },
  {
    industry: "metal", country: "IT", live: true,
    label: { en: "Metalwork · Italy", it: "Metalmeccanica · Italia", de: "Metallbau · Italien", fa: "فلزکاری · ایتالیا" },
    headline: { en: "Quotes in hours, documents always ready.", it: "Preventivi in ore, documenti sempre pronti.", de: "Angebote in Stunden, Unterlagen immer bereit.", fa: "پیش‌فاکتور در چند ساعت، مدارک همیشه آماده." },
  },
  {
    industry: "glass", country: "DE", live: false,
    label: { en: "Glass & windows · Germany", it: "Vetro e serramenti · Germania", de: "Glas & Fenster · Deutschland", fa: "شیشه و پنجره · آلمان" },
    headline: { en: "Every quote out the same day.", it: "Ogni preventivo inviato in giornata.", de: "Jedes Angebot am selben Tag raus.", fa: "هر پیش‌فاکتور همان روز ارسال می‌شود." },
  },
];

export const siteHref = (locale: string, s: Pick<IndustrySite, "industry" | "country">) => `/${locale}/hub/${s.industry}/${s.country.toLowerCase()}`;
export const findSite = (industry: string, country: string) => INDUSTRY_SITES.find((s) => s.industry === industry && s.country === country.toUpperCase());

/** Which of the five groups a product belongs to (null = not shown in the groups). */
export const groupOf = (slug: string) => SOLUTION_GROUPS.find((g) => g.products.includes(slug))?.id ?? null;
