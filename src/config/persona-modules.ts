/*
 * The company persona ("company brain", doc 00 §10, Javad 2026-12-05): one living company brain per organization,
 * and every service we sell is a MODULE that reads and writes it. Service-agnostic on purpose: the front service is
 * still open, so nothing here says which module comes first — cost cut is one example module among several.
 *
 *  AREAS   = sections of the free "Your company brain" (data, always visible, never priced).
 *  MODULES = services that work on the file. Each one opens for sale only when it has paying customers
 *            (or Javad opens it in Cockpit › Company brains); until then customers see it as "coming, tell us".
 *  GATES   = company gates G1/G2/G3 (doc 00 §10): when the next layer of the brain is worth building.
 *
 * Provider-agnostic: a module names the provider KINDS it needs (src/providers/registry.ts), never a vendor, and the
 * catalogue products that deliver it; who delivers a subscription is recorded on it and swapped with switchSupplier.
 * A new service = one row in MODULES (+ its product slugs). Nothing else changes.
 */

import type { ProviderKind } from "@/providers/registry";

export type T4 = { en: string; it: string; de: string; fa: string };
export const tr = (v: T4, lang: string) => (v as Record<string, string>)[lang] ?? v.en;

/* ───────────── Areas of the company brain ───────────── */

export type AreaId = "profile" | "people" | "processes" | "money" | "contracts" | "suppliers" | "tools" | "goals" | "deals";

export type AreaDef = {
  id: AreaId;
  icon: string;
  /** APQC PCF category the area maps to: the common language between personas */
  apqc: string;
  /** fact kinds that live here */
  kinds: string[];
  /** counts towards "how complete is your file" */
  core: boolean;
  name: T4;
  empty: T4;
};

export const AREAS: AreaDef[] = [
  { id: "profile", icon: "🏢", apqc: "1.0 Vision & strategy", kinds: ["offer", "customer_type", "pain", "fact", "identity"], core: true,
    name: { en: "Company profile", it: "Profilo aziendale", de: "Firmenprofil", fa: "مشخصات شرکت" },
    empty: { en: "What you offer, to whom, and where it hurts.", it: "Cosa offrite, a chi e dove fa male.", de: "Was Sie anbieten, wem, und wo es weh tut.", fa: "چه می‌فروشید، به چه کسی، و کجا درد دارد." } },
  { id: "people", icon: "👥", apqc: "7.0 Human capital", kinds: ["role"], core: true,
    name: { en: "People & roles", it: "Persone e ruoli", de: "Menschen & Rollen", fa: "افراد و نقش‌ها" },
    empty: { en: "Who does what, and who decides.", it: "Chi fa cosa e chi decide.", de: "Wer macht was, und wer entscheidet.", fa: "چه کسی چه کاری می‌کند و چه کسی تصمیم می‌گیرد." } },
  { id: "processes", icon: "🔄", apqc: "13.0 Business capabilities", kinds: ["process"], core: false,
    name: { en: "How work runs", it: "Come gira il lavoro", de: "Wie die Arbeit läuft", fa: "کار چطور پیش می‌رود" },
    empty: { en: "Your main routines: from request to invoice.", it: "Le vostre routine: dalla richiesta alla fattura.", de: "Ihre Abläufe: von der Anfrage bis zur Rechnung.", fa: "روال‌های اصلی شما: از درخواست تا فاکتور." } },
  { id: "money", icon: "💶", apqc: "9.0 Financial resources", kinds: ["cost", "revenue"], core: true,
    name: { en: "Recurring costs", it: "Costi ricorrenti", de: "Laufende Kosten", fa: "هزینه‌های تکراری" },
    empty: { en: "What you pay every month or year.", it: "Cosa pagate ogni mese o anno.", de: "Was Sie monatlich oder jährlich zahlen.", fa: "هر ماه یا هر سال چه می‌پردازید." } },
  { id: "contracts", icon: "📝", apqc: "11.0 Risk & compliance", kinds: ["contract", "document"], core: true,
    name: { en: "Contracts & renewals", it: "Contratti e rinnovi", de: "Verträge & Verlängerungen", fa: "قراردادها و تمدیدها" },
    empty: { en: "Your contracts, with the date to give notice. We remind you in time.", it: "I vostri contratti, con la data di disdetta. Vi avvisiamo in tempo.", de: "Ihre Verträge mit Kündigungsfrist. Wir erinnern Sie rechtzeitig.", fa: "قراردادهایتان با مهلت اعلام فسخ. به‌موقع یادآوری می‌کنیم." } },
  { id: "suppliers", icon: "🚚", apqc: "4.0 Supply chain", kinds: ["supplier"], core: true,
    name: { en: "Suppliers", it: "Fornitori", de: "Lieferanten", fa: "تأمین‌کننده‌ها" },
    empty: { en: "Who you buy from.", it: "Da chi comprate.", de: "Bei wem Sie einkaufen.", fa: "از چه کسانی می‌خرید." } },
  { id: "tools", icon: "🧰", apqc: "8.0 Information technology", kinds: ["tool"], core: false,
    name: { en: "Tools & software", it: "Strumenti e software", de: "Werkzeuge & Software", fa: "ابزار و نرم‌افزار" },
    empty: { en: "The software and tools your team uses.", it: "I software e gli strumenti che usa il team.", de: "Software und Werkzeuge, die Ihr Team nutzt.", fa: "نرم‌افزارها و ابزارهایی که تیمتان استفاده می‌کند." } },
  { id: "goals", icon: "🎯", apqc: "1.0 Vision & strategy", kinds: ["goal", "decision"], core: true,
    name: { en: "Goals & decisions", it: "Obiettivi e decisioni", de: "Ziele & Entscheidungen", fa: "هدف‌ها و تصمیم‌ها" },
    empty: { en: "Where you want to be, and what was decided.", it: "Dove volete arrivare e cosa è stato deciso.", de: "Wohin Sie wollen und was entschieden wurde.", fa: "می‌خواهید به کجا برسید و چه تصمیمی گرفته شد." } },
  { id: "deals", icon: "🤝", apqc: "12.0 External relationships", kinds: ["deal", "need", "platform"], core: false,
    name: { en: "Deals with other companies", it: "Accordi con altre aziende", de: "Geschäfte mit anderen Firmen", fa: "معامله با شرکت‌های دیگر" },
    empty: { en: "Later: offers your Persona receives and makes.", it: "In seguito: offerte ricevute e fatte dalla vostra Persona.", de: "Später: Angebote, die Ihre Persona erhält und macht.", fa: "بعداً: پیشنهادهایی که پرسونای شرکت شما می‌گیرد و می‌دهد." } },
];

export const area = (id: string) => AREAS.find((a) => a.id === id);
export const areaName = (id: string, lang: string) => { const a = area(id); return a ? tr(a.name, lang) : id; };
export const areaOfKind = (kind: string): AreaId | undefined => AREAS.find((a) => a.kinds.includes(kind))?.id;

/* ───────────── Service modules ───────────── */

export type Gate = "G1" | "G2" | "G3";

/** Company gates (doc 00 §10). G1: 3 paying customers in 90 days. G2: 20 paying and 20% use a 2nd module. G3: 100 personas and a first deal between personas. */
export const GATES: { id: Gate; label: string; paying: number; secondModulePct?: number; personas?: number; deals?: number; days?: number }[] = [
  { id: "G1", label: "3 paying customers in 90 days", paying: 3, days: 90 },
  { id: "G2", label: "20 paying, 20% use a 2nd module", paying: 20, secondModulePct: 20 },
  { id: "G3", label: "100 company brains + first deal between them", paying: 0, personas: 100, deals: 1 },
];

export type ModuleId = "cost-cut" | "sales" | "service" | "compliance" | "funding" | "tech-updates" | "team" | "reports" | "deals";

export type PersonaModule = {
  id: ModuleId;
  icon: string;
  /** the company gate from which this module is worth building out (G1 = can be a front service now) */
  gate: Gate;
  /** catalogue product slugs that deliver it (subscriptions.product) */
  products: string[];
  reads: AreaId[];
  writes: AreaId[];
  /** provider kinds it needs (never a vendor name) */
  uses?: ProviderKind[];
  /** EU AI Act high-risk use (employment): suggestions only, a person decides, no scoring of workers */
  highRisk?: boolean;
  name: T4;
  result: T4;
};

export const MODULES_P: PersonaModule[] = [
  { id: "cost-cut", icon: "✂️", gate: "G1", products: ["buy-sell"], reads: ["money", "suppliers", "contracts"], writes: ["money", "suppliers"], uses: ["llm"],
    name: { en: "Lower recurring costs", it: "Meno costi ricorrenti", de: "Weniger laufende Kosten", fa: "کاهش هزینه‌های تکراری" },
    result: { en: "We find cheaper suppliers and plans; you pay a share of what you save.", it: "Troviamo fornitori e piani più convenienti; pagate una quota di ciò che risparmiate.", de: "Wir finden günstigere Lieferanten und Tarife; Sie zahlen einen Anteil der Ersparnis.", fa: "تأمین‌کننده و طرح ارزان‌تر پیدا می‌کنیم؛ سهمی از صرفه‌جویی را می‌پردازید." } },
  { id: "sales", icon: "🧮", gate: "G1", products: ["quote-agent", "followup-agent", "drawing-quote"], reads: ["profile", "goals"], writes: ["goals"], uses: ["llm", "email"],
    name: { en: "Win more quotes", it: "Più preventivi vinti", de: "Mehr Angebote gewinnen", fa: "پیش‌فاکتورهای برنده‌ی بیشتر" },
    result: { en: "Quotes out the same day and followed up until there is an answer.", it: "Preventivi lo stesso giorno, seguiti fino alla risposta.", de: "Angebote am selben Tag, nachgefasst bis zur Antwort.", fa: "پیش‌فاکتور همان روز، با پیگیری تا گرفتن جواب." } },
  { id: "service", icon: "📞", gate: "G1", products: ["phone-agent", "field-reports"], reads: ["profile", "people"], writes: ["processes"], uses: ["voice", "llm"],
    name: { en: "Never miss a customer", it: "Nessun cliente perso", de: "Kein Kunde geht verloren", fa: "هیچ مشتری‌ای از دست نرود" },
    result: { en: "Every call and request answered and logged, also on site.", it: "Ogni chiamata e richiesta risposta e registrata, anche in cantiere.", de: "Jeder Anruf und jede Anfrage beantwortet und erfasst, auch auf der Baustelle.", fa: "هر تماس و درخواست جواب داده و ثبت می‌شود، حتی سر کار." } },
  { id: "compliance", icon: "🛡️", gate: "G1", products: ["compliance-pack"], reads: ["contracts", "tools", "suppliers"], writes: ["contracts"], uses: ["llm"],
    name: { en: "Stay compliant", it: "Sempre in regola", de: "Immer regelkonform", fa: "همیشه مطابق قانون" },
    result: { en: "Rules that apply to you, deadlines, and the papers ready on time.", it: "Le regole che vi riguardano, le scadenze e i documenti pronti in tempo.", de: "Die Regeln, die für Sie gelten, Fristen und Unterlagen rechtzeitig fertig.", fa: "قوانینی که شامل شما می‌شود، مهلت‌ها و مدارک آماده سر وقت." } },
  { id: "funding", icon: "📑", gate: "G1", products: ["incentive-docs"], reads: ["money", "profile"], writes: ["money"], uses: ["llm"],
    name: { en: "Grants & incentives", it: "Bonus e incentivi", de: "Förderungen", fa: "یارانه و مشوق‌ها" },
    result: { en: "The incentives you qualify for, with the paperwork done.", it: "Gli incentivi a cui avete diritto, con le pratiche fatte.", de: "Die Förderungen, die Ihnen zustehen, mit erledigtem Papierkram.", fa: "مشوق‌هایی که شامل‌تان می‌شود، با کارهای اداری انجام‌شده." } },
  { id: "tech-updates", icon: "📡", gate: "G1", products: ["tech-updates"], reads: ["tools", "profile"], writes: ["tools"], uses: ["news_feed", "llm"],
    name: { en: "Tech updates for your trade", it: "Novità tecnologiche per il settore", de: "Technik-Neuheiten für Ihre Branche", fa: "تازه‌های فناوری صنف شما" },
    result: { en: "What is new that saves you time, checked and explained.", it: "Le novità che fanno risparmiare tempo, verificate e spiegate.", de: "Neues, das Zeit spart, geprüft und erklärt.", fa: "تازه‌هایی که وقت‌تان را صرفه‌جویی می‌کند، بررسی و توضیح داده‌شده." } },
  { id: "team", icon: "🧭", gate: "G2", products: ["team-manager"], reads: ["people", "processes", "goals"], writes: ["processes"], uses: ["llm"], highRisk: true,
    name: { en: "Team & tasks", it: "Team e attività", de: "Team & Aufgaben", fa: "تیم و کارها" },
    result: { en: "Suggestions of who could do what this week; your managers decide.", it: "Proposte su chi può fare cosa questa settimana; decidono i vostri responsabili.", de: "Vorschläge, wer diese Woche was übernehmen könnte; Ihre Führungskräfte entscheiden.", fa: "پیشنهاد اینکه این هفته چه کسی چه کاری کند؛ مدیران شما تصمیم می‌گیرند." } },
  { id: "reports", icon: "📊", gate: "G2", products: ["company-report"], reads: ["profile", "money", "contracts", "goals", "people"], writes: ["goals"], uses: ["llm", "email"],
    name: { en: "Monthly company report", it: "Report mensile dell'azienda", de: "Monatlicher Firmenbericht", fa: "گزارش ماهانه‌ی شرکت" },
    result: { en: "One page a month: numbers, risks and the decisions waiting for you.", it: "Una pagina al mese: numeri, rischi e le decisioni che vi aspettano.", de: "Eine Seite im Monat: Zahlen, Risiken und Entscheidungen, die auf Sie warten.", fa: "ماهی یک صفحه: عددها، ریسک‌ها و تصمیم‌هایی که منتظر شماست." } },
  { id: "deals", icon: "🤝", gate: "G3", products: ["company-deals"], reads: ["suppliers", "money", "profile"], writes: ["deals"], uses: ["llm"],
    name: { en: "Buy and sell with other companies", it: "Comprare e vendere con altre aziende", de: "Mit anderen Firmen handeln", fa: "خرید و فروش با شرکت‌های دیگر" },
    result: { en: "Your Persona asks for and compares offers from other companies, within limits you set.", it: "La vostra Persona chiede e confronta offerte di altre aziende, nei limiti che fissate.", de: "Ihre Persona holt Angebote anderer Firmen ein und vergleicht sie, in Ihren Grenzen.", fa: "پرسونای شرکت شما در حدی که تعیین می‌کنید از شرکت‌های دیگر پیشنهاد می‌گیرد و مقایسه می‌کند." } },
];

export const personaModule = (id: string) => MODULES_P.find((m) => m.id === id);
export const moduleOfProduct = (product: string) => MODULES_P.find((m) => m.products.includes(product));
/** switch id in the `switches` table: on = open for sale, off = hidden; no row = open once it has a paying customer */
export const moduleSwitch = (id: string) => `persona-module:${id}`;
