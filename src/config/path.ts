/*
 * The AI transformation path (Javad 2026-12-13, thread "Build two service groups and one path"): ONE framework for the
 * whole site. It replaces the old 5-step ladder, the "Packages" levels and the separate transformation stages.
 *
 *   Group A  Solutions (src/config/site-structure.ts SOLUTION_GROUPS): single results bought on their own.
 *   Group B  This path, L0–L5: how much of the company runs on its own. L0 = free check-up, L3 = recommended,
 *            L5 = Persona (paid, never free).
 *
 * Level names describe the state the company reaches (market benchmark, 2026-12-26 proposal; Javad has not confirmed yet).
 * A level is defined by HOW MUCH of the company's work is automated and connected, measured on 12 core processes
 * (APQC Process Classification Framework, cross-industry categories). Each process scores
 *   0 by hand · 1 with software, typed by hand · 2 prepared automatically, a person approves · 3 runs on its own,
 * and the automation score is points ÷ 36. The 12 processes are the generic template; an industry's own words for them
 * come from data (data/checkup/<industry>.json → processes), never from code.
 */
import type { L } from "@/mock/site";

type T = L & { it: string; de: string };

/* ───────────── The 12 core processes ───────────── */

/** Solution group of src/config/site-structure.ts that improves this process. */
export type AreaId = "sales" | "service" | "money" | "law" | "team";

export type CoreProcess = { id: string; apqc: string; area: AreaId; name: T };

export const CORE_PROCESSES: CoreProcess[] = [
  { id: "find", apqc: "3.0", area: "sales", name: { en: "Finding new customers", it: "Trovare nuovi clienti", de: "Neue Kunden finden", fa: "پیدا کردن مشتری تازه" } },
  { id: "quote", apqc: "3.0", area: "sales", name: { en: "Quotes and offers", it: "Preventivi e offerte", de: "Angebote", fa: "پیش‌فاکتور و پیشنهاد قیمت" } },
  { id: "order", apqc: "3.0", area: "sales", name: { en: "Follow-up and orders", it: "Follow-up e ordini", de: "Nachfassen und Aufträge", fa: "پیگیری و سفارش" } },
  { id: "answer", apqc: "6.0", area: "service", name: { en: "Answering calls and messages", it: "Rispondere a chiamate e messaggi", de: "Anrufe und Nachrichten beantworten", fa: "پاسخ به تماس‌ها و پیام‌ها" } },
  { id: "plan", apqc: "5.0", area: "team", name: { en: "Planning jobs and the team", it: "Pianificare lavori e squadra", de: "Aufträge und Team planen", fa: "برنامه‌ریزی کارها و تیم" } },
  { id: "deliver", apqc: "5.0", area: "service", name: { en: "Job reports and documentation", it: "Rapporti di lavoro e documentazione", de: "Arbeitsberichte und Dokumentation", fa: "گزارش کار و مستندسازی" } },
  { id: "buy", apqc: "4.0", area: "money", name: { en: "Purchasing and suppliers", it: "Acquisti e fornitori", de: "Einkauf und Lieferanten", fa: "خرید و تأمین‌کنندگان" } },
  { id: "invoice", apqc: "9.0", area: "money", name: { en: "Invoicing and getting paid", it: "Fatturare e incassare", de: "Rechnungen und Zahlungseingang", fa: "صدور فاکتور و وصول پول" } },
  { id: "costs", apqc: "9.0", area: "money", name: { en: "Costs and incentives", it: "Costi e incentivi", de: "Kosten und Förderungen", fa: "هزینه‌ها و مشوق‌ها" } },
  { id: "comply", apqc: "11.0", area: "law", name: { en: "Certificates, rules and deadlines", it: "Certificazioni, norme e scadenze", de: "Nachweise, Vorschriften und Fristen", fa: "گواهی‌ها، مقررات و مهلت‌ها" } },
  { id: "people", apqc: "7.0", area: "team", name: { en: "People, skills and hiring", it: "Persone, competenze e assunzioni", de: "Mitarbeitende, Kompetenzen, Einstellungen", fa: "افراد، مهارت‌ها و استخدام" } },
  { id: "decide", apqc: "1.0", area: "team", name: { en: "Figures and decisions", it: "Numeri e decisioni", de: "Kennzahlen und Entscheidungen", fa: "اعداد و تصمیم‌ها" } },
];

/** Depth of automation of one process, 0–3. */
export const DEPTH: T[] = [
  { en: "By hand", it: "A mano", de: "Von Hand", fa: "دستی" },
  { en: "With software, typed by hand", it: "Con un software, ma a mano", de: "Mit Software, aber von Hand", fa: "با نرم‌افزار، ولی دستی" },
  { en: "Prepared automatically, a person approves", it: "Preparato in automatico, una persona approva", de: "Automatisch vorbereitet, ein Mensch gibt frei", fa: "خودکار آماده می‌شود، یک نفر تأیید می‌کند" },
  { en: "Runs on its own", it: "Va avanti da solo", de: "Läuft von selbst", fa: "خودش اجرا می‌شود" },
];

/* ───────────── The six levels ───────────── */

export type PathLevel = {
  id: "checkup" | "one" | "start" | "grow" | "autopilot" | "persona";
  level: "L0" | "L1" | "L2" | "L3" | "L4" | "L5";
  /** share of the 12 core processes at depth 2 or more, as shown (the bar uses `bar`) */
  share: string;
  bar: number;
  /** fewest processes at depth ≥ 2 that reach this level (L5 also needs a live Persona) */
  min: number;
  free?: boolean;
  recommended?: boolean;
  name: T;
  short: T;
  /** one line for cards, the chat and the staircase */
  desc: T;
  processes: T;
  depth: T;
  connected: T;
  owner: T;
  example: T;
  result: T;
  /** the execution roadmap (Javad 2026-12-13): what we do at this level, how long it usually takes, when it is done */
  work: T;
  duration: T;
  exit: T;
};

export const PATH: PathLevel[] = [
  {
    id: "checkup", level: "L0", share: "0%", bar: 0, min: 0, free: true,
    name: { en: "Known", it: "Conosciuta", de: "Erfasst", fa: "شناخته‌شده" },
    short: { en: "Known", it: "Conosciuta", de: "Erfasst", fa: "شناخته‌شده" },
    desc: { en: "Where your company loses time and money, your automation score today and what to fix first, plus a free file of your company.", it: "Dove l'azienda perde tempo e denaro, il vostro punteggio di automazione oggi e cosa sistemare per primo, più un fascicolo gratuito dell'azienda.", de: "Wo Ihr Unternehmen Zeit und Geld verliert, Ihr heutiger Automatisierungsgrad und was zuerst zu tun ist, dazu eine kostenlose Firmenakte.", fa: "شرکت شما کجا وقت و پول از دست می‌دهد، امتیاز اتوماسیون امروز شما و اولین کارهایی که باید انجام شود، به‌علاوه‌ی پرونده‌ی رایگان شرکت." },
    processes: { en: "All 12 core processes mapped and scored", it: "Tutti i 12 processi chiave mappati e valutati", de: "Alle 12 Kernprozesse erfasst und bewertet", fa: "هر ۱۲ فرایند اصلی نقشه‌برداری و نمره‌دهی می‌شوند" },
    depth: { en: "Measured, nothing changed yet", it: "Misurato, ancora nulla cambiato", de: "Gemessen, noch nichts verändert", fa: "سنجیده می‌شود، هنوز چیزی تغییر نکرده" },
    connected: { en: "Information scattered; your company file is created", it: "Informazioni sparse; nasce il fascicolo dell'azienda", de: "Informationen verstreut; Ihre Firmenakte entsteht", fa: "اطلاعات پراکنده است؛ پرونده‌ی شرکت ساخته می‌شود" },
    owner: { en: "Does everything", it: "Fa tutto", de: "Macht alles selbst", fa: "همه‌چیز را خودش انجام می‌دهد" },
    example: { en: "The check-up shows that a quote takes three days", it: "Il check-up mostra che un preventivo richiede tre giorni", de: "Der Check zeigt: ein Angebot dauert drei Tage", fa: "چک‌آپ نشان می‌دهد آماده‌شدن هر پیش‌فاکتور سه روز طول می‌کشد" },
    result: { en: "Automation score today and the first three fixes", it: "Punteggio di automazione di oggi e le prime tre azioni", de: "Heutiger Automatisierungsgrad und die ersten drei Schritte", fa: "امتیاز اتوماسیون امروز و سه اقدام اول" },
    work: { en: "We map the 12 core processes and where your information lives", it: "Mappiamo i 12 processi chiave e dove stanno le vostre informazioni", de: "Wir erfassen die 12 Kernprozesse und wo Ihre Informationen liegen", fa: "۱۲ فرایند اصلی و جای نگهداری اطلاعات شما را نقشه‌برداری می‌کنیم" },
    duration: { en: "1–2 weeks", it: "1–2 settimane", de: "1–2 Wochen", fa: "۱ تا ۲ هفته" },
    exit: { en: "Your score today and three priorities", it: "Il punteggio di oggi e tre priorità", de: "Ihr heutiger Wert und drei Prioritäten", fa: "امتیاز امروز و سه اولویت" },
  },
  {
    id: "one", level: "L1", share: "~10%", bar: 10, min: 1,
    name: { en: "First result", it: "Primo risultato", de: "Erstes Ergebnis", fa: "نخستین نتیجه" },
    short: { en: "First result", it: "Primo risultato", de: "Erstes Ergebnis", fa: "نخستین نتیجه" },
    desc: { en: "One result solved and kept solved, for example quotes out within the hour. Fixed monthly fee.", it: "Un risultato raggiunto e mantenuto, per esempio preventivi inviati entro un'ora. Canone mensile fisso.", de: "Ein Ergebnis erreicht und gehalten, zum Beispiel Angebote innerhalb einer Stunde. Feste Monatsgebühr.", fa: "یک نتیجه حل می‌شود و حل‌شده می‌ماند، مثلاً پیش‌فاکتور ظرف یک ساعت. هزینه‌ی ماهانه‌ی ثابت." },
    processes: { en: "1 of 12", it: "1 su 12", de: "1 von 12", fa: "۱ از ۱۲" },
    depth: { en: "Prepared automatically, you approve", it: "Preparato in automatico, voi approvate", de: "Automatisch vorbereitet, Sie geben frei", fa: "خودکار آماده می‌شود، شما تأیید می‌کنید" },
    connected: { en: "One solution, on its own", it: "Una soluzione, a sé stante", de: "Eine Lösung, für sich", fa: "یک راهکار، جدا از بقیه" },
    owner: { en: "Runs the company as before", it: "Guida l'azienda come prima", de: "Führt das Unternehmen wie bisher", fa: "شرکت را مثل قبل اداره می‌کند" },
    example: { en: "Quotes go out within the hour", it: "I preventivi partono entro un'ora", de: "Angebote gehen innerhalb einer Stunde raus", fa: "پیش‌فاکتور ظرف یک ساعت ارسال می‌شود" },
    result: { en: "One number, e.g. time to quote", it: "Un numero, per esempio il tempo per un preventivo", de: "Eine Zahl, z. B. Zeit bis zum Angebot", fa: "یک عدد، مثلاً زمان آماده‌شدن پیش‌فاکتور" },
    work: { en: "Quick win: we fix the most painful process first", it: "Risultato rapido: sistemiamo per primo il processo che pesa di più", de: "Schneller Erfolg: wir lösen zuerst den Prozess, der am meisten schmerzt", fa: "نتیجه‌ی سریع: اول دردناک‌ترین فرایند را درست می‌کنیم" },
    duration: { en: "2–4 weeks", it: "2–4 settimane", de: "2–4 Wochen", fa: "۲ تا ۴ هفته" },
    exit: { en: "One number measurably better", it: "Un numero migliorato in modo misurabile", de: "Eine Zahl messbar besser", fa: "یک عدد به‌طور قابل‌اندازه‌گیری بهتر شده" },
  },
  {
    id: "start", level: "L2", share: "~25%", bar: 25, min: 3,
    name: { en: "One whole area", it: "Un'area intera", de: "Ein ganzer Bereich", fa: "یک حوزه‌ی کامل" },
    short: { en: "One whole area", it: "Un'area intera", de: "Ein ganzer Bereich", fa: "یک حوزه‌ی کامل" },
    desc: { en: "One whole area runs from start to finish. You approve; we report the result every month.", it: "Un'area intera funziona dall'inizio alla fine. Voi approvate, noi vi mostriamo il risultato ogni mese.", de: "Ein ganzer Bereich läuft von Anfang bis Ende. Sie geben frei, wir berichten jeden Monat das Ergebnis.", fa: "یک حوزه‌ی کامل از اول تا آخر کار می‌کند. شما تأیید می‌کنید و ما هر ماه نتیجه را گزارش می‌دهیم." },
    processes: { en: "3 of 12: one whole area", it: "3 su 12: un'area intera", de: "3 von 12: ein ganzer Bereich", fa: "۳ از ۱۲: یک حوزه‌ی کامل" },
    depth: { en: "Prepared automatically; routine steps run on their own", it: "Preparato in automatico; i passaggi di routine vanno da soli", de: "Automatisch vorbereitet; Routineschritte laufen von selbst", fa: "خودکار آماده می‌شود؛ مراحل تکراری خودشان اجرا می‌شوند" },
    connected: { en: "All your data in one place; the steps of that area are connected", it: "Tutti i dati in un unico posto; i passaggi di quell'area sono collegati", de: "Alle Daten an einem Ort; die Schritte dieses Bereichs sind verbunden", fa: "همه‌ی داده‌ها در یک جا؛ مراحل آن حوزه به هم وصل‌اند" },
    owner: { en: "Approves", it: "Approva", de: "Gibt frei", fa: "تأیید می‌کند" },
    example: { en: "Call → enquiry → quote → follow-up, end to end", it: "Chiamata → richiesta → preventivo → follow-up, dall'inizio alla fine", de: "Anruf → Anfrage → Angebot → Nachfassen, durchgängig", fa: "تماس ← درخواست ← پیش‌فاکتور ← پیگیری، از اول تا آخر" },
    result: { en: "Share of quotes that become orders", it: "Quota di preventivi che diventano ordini", de: "Anteil der Angebote, die zu Aufträgen werden", fa: "درصد پیش‌فاکتورهایی که سفارش می‌شوند" },
    work: { en: "All your data in one place (customers, contracts, prices, jobs), then one whole area linked on top of it", it: "Tutti i vostri dati in un unico posto (clienti, contratti, prezzi, lavori), poi un'area intera collegata sopra", de: "Alle Ihre Daten an einem Ort (Kunden, Verträge, Preise, Aufträge), darauf ein ganzer Bereich verbunden", fa: "همه‌ی داده‌های شما در یک جا (مشتری، قرارداد، قیمت، کار)، و روی آن یک حوزه‌ی کامل به هم وصل می‌شود" },
    duration: { en: "2–3 months", it: "2–3 mesi", de: "2–3 Monate", fa: "۲ تا ۳ ماه" },
    exit: { en: "~25% automated; that area works from one source, not from spreadsheets, with no hand-offs by hand", it: "~25% automatizzato; quell'area lavora da un'unica fonte, non da fogli Excel, senza passaggi a mano", de: "~25 % automatisiert; der Bereich arbeitet aus einer Quelle statt aus Tabellen, ohne Übergaben von Hand", fa: "حدود ۲۵٪ خودکار؛ آن حوزه از یک منبع واحد کار می‌کند نه از اکسل، بدون دست‌به‌دست‌کردن دستی" },
  },
  {
    id: "grow", level: "L3", share: "~50%", bar: 50, min: 6, recommended: true,
    name: { en: "Whole company in view", it: "Tutta l'azienda sotto controllo", de: "Ganzes Unternehmen im Blick", fa: "کل شرکت زیر نظر" },
    short: { en: "Whole company in view", it: "Tutta l'azienda sotto controllo", de: "Ganzes Unternehmen im Blick", fa: "کل شرکت زیر نظر" },
    desc: { en: "Several areas work together on one picture of your company, with a 12-month transformation map and new technology checked for you.", it: "Più aree lavorano insieme su un unico quadro dell'azienda, con una mappa di trasformazione a 12 mesi e le nuove tecnologie valutate per voi.", de: "Mehrere Bereiche arbeiten zusammen mit einem Bild Ihres Unternehmens, mit einer 12-Monats-Transformationskarte und geprüften neuen Technologien.", fa: "چند حوزه روی یک تصویر واحد از شرکت با هم کار می‌کنند، با نقشه‌ی تحول ۱۲ماهه و بررسی فناوری‌های تازه برای شما." },
    processes: { en: "6 of 12, across areas", it: "6 su 12, in più aree", de: "6 von 12, über Bereiche hinweg", fa: "۶ از ۱۲، در چند حوزه" },
    depth: { en: "Routine work runs on its own", it: "Il lavoro di routine va da solo", de: "Routinearbeit läuft von selbst", fa: "کارهای تکراری خودشان اجرا می‌شوند" },
    connected: { en: "Areas share one layer of company data", it: "Le aree condividono un unico livello di dati", de: "Bereiche teilen eine gemeinsame Datenebene", fa: "حوزه‌ها روی یک لایه‌ی داده‌ی مشترک کار می‌کنند" },
    owner: { en: "Decides", it: "Decide", de: "Entscheidet", fa: "تصمیم می‌گیرد" },
    example: { en: "Signed quote → job planned → material ordered → invoice at completion", it: "Preventivo firmato → lavoro pianificato → materiale ordinato → fattura a fine lavori", de: "Unterschriebenes Angebot → Auftrag geplant → Material bestellt → Rechnung bei Abschluss", fa: "پیش‌فاکتور امضاشده ← زمان‌بندی کار ← سفارش مصالح ← فاکتور پایان کار" },
    result: { en: "Days from quote to cash, and profit", it: "Giorni dal preventivo all'incasso, e utile", de: "Tage vom Angebot bis zum Zahlungseingang, und Gewinn", fa: "روزهای «از پیش‌فاکتور تا دریافت پول»، و سود" },
    work: { en: "We link the departments: sales → scheduling → purchasing → invoicing, with approvals by risk", it: "Colleghiamo i reparti: vendite → pianificazione → acquisti → fatturazione, con approvazioni in base al rischio", de: "Wir verbinden die Abteilungen: Vertrieb → Planung → Einkauf → Rechnung, mit Freigaben nach Risiko", fa: "بخش‌ها را به هم وصل می‌کنیم: فروش ← زمان‌بندی ← خرید ← فاکتور، با تأیید بر اساس ریسک" },
    duration: { en: "3–6 months", it: "3–6 mesi", de: "3–6 Monate", fa: "۳ تا ۶ ماه" },
    exit: { en: "~50% automated across departments", it: "~50% automatizzato tra i reparti", de: "~50 % über Abteilungen hinweg automatisiert", fa: "حدود ۵۰٪ خودکار در چند بخش" },
  },
  {
    id: "autopilot", level: "L4", share: "~80%", bar: 80, min: 10,
    name: { en: "Runs itself", it: "Va da sola", de: "Läuft von selbst", fa: "خودگردان" },
    short: { en: "Runs itself", it: "Va da sola", de: "Läuft von selbst", fa: "خودگردان" },
    desc: { en: "Daily running handled across the company. You see exceptions and decisions only, with one fixed contact.", it: "La gestione quotidiana di tutta l'azienda è fatta. Vedete solo eccezioni e decisioni, con un referente fisso.", de: "Der Alltag im ganzen Unternehmen läuft. Sie sehen nur Ausnahmen und Entscheidungen, mit einem festen Ansprechpartner.", fa: "کار روزانه‌ی کل شرکت می‌چرخد. شما فقط استثناها و تصمیم‌ها را می‌بینید، با یک مسئول ثابت." },
    processes: { en: "10 or more of 12", it: "10 o più su 12", de: "10 oder mehr von 12", fa: "۱۰ یا بیشتر از ۱۲" },
    depth: { en: "Runs on its own; only exceptions reach a person", it: "Va da solo; solo le eccezioni arrivano a una persona", de: "Läuft von selbst; nur Ausnahmen gehen an einen Menschen", fa: "خودش اجرا می‌شود؛ فقط استثناها به یک نفر می‌رسد" },
    connected: { en: "The whole company on one layer of data", it: "Tutta l'azienda su un unico livello di dati", de: "Das ganze Unternehmen auf einer Datenebene", fa: "کل شرکت روی یک لایه‌ی داده" },
    owner: { en: "Sees exceptions only", it: "Vede solo le eccezioni", de: "Sieht nur Ausnahmen", fa: "فقط استثناها را می‌بیند" },
    example: { en: "Team schedule, maintenance contracts, collections and certificate deadlines run by themselves", it: "Turni della squadra, contratti di manutenzione, incassi e scadenze delle certificazioni vanno da soli", de: "Teamplanung, Wartungsverträge, Inkasso und Nachweisfristen laufen von selbst", fa: "برنامه‌ی تیم، قراردادهای نگهداری، وصول مطالبات و مهلت گواهی‌ها خودکار" },
    result: { en: "Owner hours freed each week; share of work done without a person", it: "Ore del titolare liberate ogni settimana; quota di lavoro svolto senza una persona", de: "Freigewordene Stunden des Inhabers pro Woche; Anteil der Arbeit ohne Menschen", fa: "ساعت آزادشده‌ی مدیر در هفته؛ سهم کارهایی که بدون دخالت انسان انجام می‌شود" },
    work: { en: "We extend it to the rest of the company and improve it every quarter", it: "Lo estendiamo al resto dell'azienda e lo miglioriamo ogni trimestre", de: "Wir erweitern es auf das ganze Unternehmen und verbessern es jedes Quartal", fa: "آن را به بقیه‌ی شرکت گسترش می‌دهیم و هر فصل بهترش می‌کنیم" },
    duration: { en: "6–12 months", it: "6–12 mesi", de: "6–12 Monate", fa: "۶ تا ۱۲ ماه" },
    exit: { en: "~80% automated; the owner sees exceptions only", it: "~80% automatizzato; il titolare vede solo le eccezioni", de: "~80 % automatisiert; der Inhaber sieht nur Ausnahmen", fa: "حدود ۸۰٪ خودکار؛ مدیر فقط استثناها را می‌بیند" },
  },
  {
    id: "persona", level: "L5", share: "80%+", bar: 100, min: 10,
    name: { en: "Represents itself", it: "Si rappresenta da sola", de: "Vertritt sich selbst", fa: "نماینده‌ی خود در بیرون" },
    short: { en: "Represents itself", it: "Si rappresenta da sola", de: "Vertritt sich selbst", fa: "نماینده‌ی خود در بیرون" },
    desc: { en: "The digital twin of your company, built on the areas already running. It represents your company outside, answers buyers and their AI assistants, and brings every request to you. Fixed monthly fee.", it: "Il gemello digitale della vostra azienda, costruito sulle aree già avviate. Rappresenta l'azienda all'esterno, risponde agli acquirenti e ai loro assistenti AI e vi porta ogni richiesta. Canone mensile fisso.", de: "Der digitale Zwilling Ihres Unternehmens, aufgebaut auf den Bereichen, die schon laufen. Er vertritt Ihr Unternehmen nach außen, antwortet Einkäufern und ihren KI-Assistenten und bringt Ihnen jede Anfrage. Feste Monatsgebühr.", fa: "همزاد دیجیتال شرکت شما، ساخته‌شده روی بخش‌هایی که از قبل راه افتاده‌اند. نماینده‌ی شرکت در بیرون است، به خریداران و دستیارهای هوش مصنوعی‌شان جواب می‌دهد و هر درخواست را به شما می‌رساند. هزینه‌ی ماهانه‌ی ثابت." },
    processes: { en: "10 or more of 12, plus work with other companies", it: "10 o più su 12, più il lavoro con altre aziende", de: "10 oder mehr von 12, plus Arbeit mit anderen Unternehmen", fa: "۱۰ یا بیشتر از ۱۲، به‌علاوه‌ی کار با شرکت‌های دیگر" },
    depth: { en: "Runs on its own, within limits you set", it: "Va da solo, nei limiti che fissate", de: "Läuft von selbst, in den Grenzen, die Sie setzen", fa: "خودش اجرا می‌شود، در حدودی که شما تعیین می‌کنید" },
    connected: { en: "Connected to other companies and their AI assistants", it: "Collegata ad altre aziende e ai loro assistenti AI", de: "Verbunden mit anderen Unternehmen und ihren KI-Assistenten", fa: "وصل به شرکت‌های دیگر و دستیارهای هوش مصنوعی آن‌ها" },
    owner: { en: "Sets the limits", it: "Fissa i limiti", de: "Setzt die Grenzen", fa: "حدود را تعیین می‌کند" },
    example: { en: "Answers buyers and their AI assistants and brings every request to you", it: "Risponde agli acquirenti e ai loro assistenti AI e vi porta ogni richiesta", de: "Antwortet Einkäufern und ihren KI-Assistenten und bringt Ihnen jede Anfrage", fa: "به خریداران و دستیارهای هوش مصنوعی‌شان جواب می‌دهد و هر درخواست را به شما می‌رساند" },
    result: { en: "Revenue and savings the Persona brings in", it: "Ricavi e risparmi portati dalla Persona", de: "Umsatz und Einsparungen durch die Persona", fa: "درآمد و صرفه‌جویی‌ای که پرسونا می‌آورد" },
    work: { en: "Your Persona deals with buyers, tenders and suppliers within the limits you set", it: "La Persona tratta con acquirenti, gare e fornitori nei limiti che fissate", de: "Ihre Persona arbeitet mit Einkäufern, Ausschreibungen und Lieferanten in Ihren Grenzen", fa: "پرسونای شما در حدودی که تعیین می‌کنید با خریداران، مناقصه‌ها و تأمین‌کنندگان کار می‌کند" },
    duration: { en: "Ongoing", it: "Continuativo", de: "Laufend", fa: "دائمی" },
    exit: { en: "Measured by the revenue or savings it brings in", it: "Misurato sui ricavi o risparmi che porta", de: "Gemessen am Umsatz oder an den Einsparungen, die sie bringt", fa: "با درآمد یا صرفه‌جویی‌ای که می‌آورد سنجیده می‌شود" },
  },
];

/** Three rules that hold on every level. */
export const PATH_RULES: T[] = [
  { en: "Result before expansion: the next level only after the last one has paid off", it: "Prima il risultato, poi l'estensione: il livello successivo solo quando il precedente ha reso", de: "Erst das Ergebnis, dann der Ausbau: die nächste Stufe erst, wenn sich die letzte gelohnt hat", fa: "اول نتیجه، بعد گسترش: پله‌ی بعد فقط وقتی که پله‌ی قبل نتیجه داده باشد" },
  { en: "A person approves every action that cannot be undone (EU AI Act)", it: "Una persona approva ogni azione irreversibile (AI Act europeo)", de: "Ein Mensch gibt jede nicht umkehrbare Handlung frei (EU-KI-Verordnung)", fa: "هر کار برگشت‌ناپذیر را یک انسان تأیید می‌کند (قانون AI اتحادیه‌ی اروپا)" },
  { en: "Every month: your automation score in one page, and new technology checked for you", it: "Ogni mese: il punteggio di automazione in una pagina e le nuove tecnologie valutate per voi", de: "Jeden Monat: Ihr Automatisierungsgrad auf einer Seite und neue Technologien für Sie geprüft", fa: "هر ماه: امتیاز اتوماسیون شما در یک صفحه، و بررسی فناوری‌های تازه برای شما" },
];

/* ───────────── Scoring (pure; used by the check-up, the portal and the chat) ───────────── */

export type ProcessScore = { id: string; depth: number };

/** Points ÷ 36 as a whole percent. */
export const automationScore = (scores: ProcessScore[]) =>
  Math.round((scores.reduce((s, p) => s + Math.max(0, Math.min(3, p.depth)), 0) / (CORE_PROCESSES.length * 3)) * 100);

/** Highest level the company has reached from its process depths. L5 needs a live Persona, so a score stops at L4. */
export function levelFor(scores: ProcessScore[], persona = false): PathLevel {
  const done = scores.filter((p) => p.depth >= 2).length;
  const reached = PATH.filter((l) => l.id !== "persona" && done >= l.min).at(-1) ?? PATH[0];
  return persona && reached.id === "autopilot" ? PATH.at(-1)! : reached;
}

/** The next level and how many more processes it needs. */
export function nextLevel(scores: ProcessScore[]) {
  const now = levelFor(scores);
  const next = PATH[PATH.indexOf(now) + 1];
  const done = scores.filter((p) => p.depth >= 2).length;
  return next ? { level: next, more: Math.max(0, next.min - done) } : null;
}

/* ───────────── Labels of the path table (4 languages) ───────────── */

export type PathCopy = {
  title: string; sub: string; share: string; processes: string; depth: string; connected: string; owner: string; work: string;
  duration: string; exit: string; example: string; result: string; recommended: string; free: string; more: string; rules: string; how: string; cta: string;
  scoreTitle: string; scoreSub: string; scoreLevel: string; scoreNext: string; scoreNextOnly: string; scoreTop: string; scoreBasis: string;
};

const en: PathCopy = {
  title: "The AI transformation path: six levels, measured in automated work",
  sub: "Each level says how much of your company's work runs on its own and how connected it is. You move up only when the last level has paid off.",
  share: "Work automated", processes: "Core processes", depth: "How it runs", connected: "Data and systems", owner: "Your role", work: "What we do",
  duration: "Typical duration", exit: "Done when", example: "Example", result: "What we measure", recommended: "Recommended", free: "Free", more: "How it works at this level",
  rules: "Three rules on every level",
  how: "How we measure: the 12 core processes of your trade (APQC standard), each scored 0 by hand · 1 with software, typed by hand · 2 prepared automatically, a person approves · 3 runs on its own. Automation score = points ÷ 36.",
  cta: "Find your level: free check-up",
  scoreTitle: "Your automation score", scoreSub: "Share of your company's work that already runs on its own, from your answers.",
  scoreLevel: "Your level today", scoreNext: "Next: {level}, {n} more processes", scoreNextOnly: "Next: {level}", scoreTop: "Processes to start with", scoreBasis: "Estimate from your answers; the full map measures each of the 12 processes.",
};
const it: PathCopy = {
  title: "Il percorso di trasformazione AI: sei livelli, misurati sul lavoro automatizzato",
  sub: "Ogni livello dice quanta parte del lavoro dell'azienda va avanti da sola e quanto è collegata. Salite di livello solo quando il precedente ha reso.",
  share: "Lavoro automatizzato", processes: "Processi chiave", depth: "Come funziona", connected: "Dati e sistemi", owner: "Il vostro ruolo", work: "Cosa facciamo",
  duration: "Durata tipica", exit: "Concluso quando", example: "Esempio", result: "Cosa misuriamo", recommended: "Consigliato", free: "Gratis", more: "Come funziona a questo livello",
  rules: "Tre regole a ogni livello",
  how: "Come misuriamo: i 12 processi chiave del vostro settore (standard APQC), ognuno con un punteggio: 0 a mano · 1 con un software, ma a mano · 2 preparato in automatico, una persona approva · 3 va da solo. Punteggio di automazione = punti ÷ 36.",
  cta: "Scoprite il vostro livello: check-up gratuito",
  scoreTitle: "Il vostro punteggio di automazione", scoreSub: "Quota del lavoro dell'azienda che va già avanti da sola, secondo le vostre risposte.",
  scoreLevel: "Il vostro livello oggi", scoreNext: "Prossimo: {level}, altri {n} processi", scoreNextOnly: "Prossimo: {level}", scoreTop: "Processi da cui partire", scoreBasis: "Stima dalle vostre risposte; la mappa completa misura ciascuno dei 12 processi.",
};
const de: PathCopy = {
  title: "Der Weg der KI-Transformation: sechs Stufen, gemessen an automatisierter Arbeit",
  sub: "Jede Stufe sagt, wie viel der Arbeit Ihres Unternehmens von selbst läuft und wie verbunden sie ist. Die nächste Stufe kommt erst, wenn sich die letzte gelohnt hat.",
  share: "Automatisierte Arbeit", processes: "Kernprozesse", depth: "Wie es läuft", connected: "Daten und Systeme", owner: "Ihre Rolle", work: "Was wir tun",
  duration: "Übliche Dauer", exit: "Abgeschlossen, wenn", example: "Beispiel", result: "Was wir messen", recommended: "Empfohlen", free: "Gratis", more: "So funktioniert diese Stufe",
  rules: "Drei Regeln auf jeder Stufe",
  how: "So messen wir: die 12 Kernprozesse Ihrer Branche (APQC-Standard), jeder mit 0 von Hand · 1 mit Software, aber von Hand · 2 automatisch vorbereitet, ein Mensch gibt frei · 3 läuft von selbst. Automatisierungsgrad = Punkte ÷ 36.",
  cta: "Ihre Stufe finden: Gratis-Check",
  scoreTitle: "Ihr Automatisierungsgrad", scoreSub: "Anteil der Arbeit Ihres Unternehmens, der schon von selbst läuft, nach Ihren Antworten.",
  scoreLevel: "Ihre Stufe heute", scoreNext: "Nächste: {level}, noch {n} Prozesse", scoreNextOnly: "Nächste: {level}", scoreTop: "Prozesse für den Anfang", scoreBasis: "Schätzung aus Ihren Antworten; die vollständige Karte misst jeden der 12 Prozesse.",
};
const fa: PathCopy = {
  title: "مسیر تحول AI: شش سطح، سنجیده با سهم کارِ خودکارشده",
  sub: "هر سطح نشان می‌دهد چه مقدار از کار شرکت شما خودش اجرا می‌شود و چقدر به هم وصل است. به سطح بعد فقط وقتی می‌روید که سطح قبل نتیجه داده باشد.",
  share: "سهم کار خودکار", processes: "فرایندهای اصلی", depth: "چطور اجرا می‌شود", connected: "داده و سیستم‌ها", owner: "نقش شما", work: "کاری که ما می‌کنیم",
  duration: "مدت معمول", exit: "پایان این سطح", example: "مثال", result: "چه چیزی را می‌سنجیم", recommended: "پیشنهاد ما", free: "رایگان", more: "جزئیات این سطح",
  rules: "سه قانون در همه‌ی سطح‌ها",
  how: "روش سنجش: ۱۲ فرایند اصلی صنف شما (استاندارد APQC)، هر کدام با نمره‌ی ۰ دستی · ۱ با نرم‌افزار ولی دستی · ۲ خودکار آماده می‌شود و یک نفر تأیید می‌کند · ۳ خودش اجرا می‌شود. امتیاز اتوماسیون = مجموع نمره‌ها ÷ ۳۶.",
  cta: "سطح خود را پیدا کنید: چک‌آپ رایگان",
  scoreTitle: "امتیاز اتوماسیون شما", scoreSub: "سهمی از کار شرکت شما که همین حالا خودش اجرا می‌شود، بر اساس پاسخ‌های شما.",
  scoreLevel: "سطح امروز شما", scoreNext: "بعدی: {level}، {n} فرایند دیگر", scoreNextOnly: "بعدی: {level}", scoreTop: "فرایندهایی برای شروع", scoreBasis: "تخمین بر اساس پاسخ‌های شما؛ نقشه‌ی کامل هر ۱۲ فرایند را جداگانه می‌سنجد.",
};

const PATH_COPY: Record<string, PathCopy> = { en, it, de, fa };
/** Labels for a locale like "it-it" (falls back to English). */
export const pathCopy = (locale: string): PathCopy => PATH_COPY[locale.slice(0, 2)] ?? en;
