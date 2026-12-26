/*
 * Home page and service presentation, redesign of 2026-12-26 (thread "Critique site and service architecture").
 * One promise, one path in three stages (Grow → Run → Independent), one way in (the free company check),
 * Persona as the thread through every stage and the marketplace as the network beside it. Levels 0–5 stay the ruler.
 * English is the master text; Italian, German and Persian are rewritten for the reader, not translated word by word.
 * Voice: confident, precise, business language; no chat phrasing, no tool names in headlines (sell results, not tools).
 */
import { isLocale, LOCALES } from "./locales";

/** A service on the path. `to` is a site path after the locale ("" = home), or "#anchor" on the home page. */
export type PathService = { name: string; to: string; start?: boolean; soon?: boolean };
export type Stage = { id: "grow" | "run" | "independent"; n: string; name: string; q: string; outcome: string; levels: string; services: PathService[] };
export type Door = { kicker: string; title: string; text: string; points: string[]; cta: string; to: string };

export type HomeCopy = {
  hero: { kicker: string; title: [string, string]; lead: string };
  path: {
    eyebrow: string;
    title: string;
    sub: string;
    entry: { k: string; t: string; d: string; cta: string };
    stages: Stage[];
    startHere: string;
    soon: string;
    spine: { k: string; t: string; d: string };
    network: { k: string; t: string; d: string; cta: string };
    ruler: { t: string; cta: string };
    all: string;
  };
  doors: { eyebrow: string; title: string; sub: string; a: Door; b: Door };
  how: { eyebrow: string; title: string; items: { t: string; d: string }[] };
  hubs: { eyebrow: string; title: string; sub: string };
  band: { title: string; sub: string; cta: string };
  nav: { services: string; about: string; check: string; all: string };
  page: { title: string; sub: string; solutions: string; solutionsSub: string; ruler: string; rulerSub: string };
};

const en: HomeCopy = {
  hero: {
    kicker: "Growth partner for B2B companies",
    title: ["New customers today.", "A company that runs on its own tomorrow."],
    lead: "We find the buyers and suppliers your business needs. Then we automate the work behind every deal, one area at a time, paid for results.",
  },
  path: {
    eyebrow: "One path, three stages",
    title: "Every service moves your company one step further.",
    sub: "Start where the need is greatest. Each step builds on the last, and everything we learn about your company stays in one place: your Persona.",
    entry: { k: "Start", t: "Free company check", d: "A clear picture of where your company stands, and the first opportunity worth acting on. Two minutes.", cta: "Check my company" },
    stages: [
      {
        id: "grow", n: "01", name: "Grow", q: "Where does the next customer come from?", outcome: "New customers, suppliers and contracts.", levels: "Levels 1–2",
        services: [
          { name: "Customer finding", to: "#customer-finding", start: true },
          { name: "Quote follow-up", to: "market/followup-agent" },
          { name: "Marketplace and public tenders", to: "marketplace" },
          { name: "Quotes from technical drawings", to: "market/drawing-quote" },
        ],
      },
      {
        id: "run", n: "02", name: "Run", q: "Who handles the routine work?", outcome: "Daily operations that run reliably, without extra staff.", levels: "Levels 3–4",
        services: [
          { name: "Customer service", to: "market/phone-agent" },
          { name: "Finance and incentives", to: "market/incentive-docs" },
          { name: "Compliance and documents", to: "market/compliance-pack" },
          { name: "Dedicated solutions", to: "transformation#custom" },
          { name: "Technology scouting", to: "technology-scouting" },
        ],
      },
      {
        id: "independent", n: "03", name: "Independent", q: "Does the company run without me?", outcome: "A company that operates, decides within your limits and trades on its own.", levels: "Level 5",
        services: [
          { name: "Your company's Persona", to: "persona" },
          { name: "Monthly management report", to: "persona", soon: true },
          { name: "Persona-to-Persona trading", to: "persona/marketplace", soon: true },
        ],
      },
    ],
    startHere: "Start here",
    soon: "Coming",
    spine: { k: "The thread", t: "Persona", d: "Built from the first step. Every service adds to it, so each next step starts faster and fits better." },
    network: { k: "Alongside", t: "Network", d: "The marketplace, verified companies and AI agents connect you with buyers and suppliers at every stage.", cta: "Open the marketplace" },
    ruler: { t: "Progress is measured from level 0 to 5: the share of your company's work that runs on its own.", cta: "See the levels" },
    all: "All services",
  },
  doors: {
    eyebrow: "Two ways to start",
    title: "Begin with growth, or transform the whole company.",
    sub: "Both follow the same path. The difference is how much of it you take on at once.",
    a: {
      kicker: "Most companies start here",
      title: "Customer finding",
      text: "We recover revenue from quotes that went unanswered and customers who stopped ordering. Then we identify new buyers and arrange meetings in your calendar.",
      points: ["Open quotes and dormant customers followed up", "New buyers identified, each with reason and source", "Meetings only with buyers who said yes"],
      cta: "Find my buyers",
      to: "#find-buyers",
    },
    b: {
      kicker: "For the whole company",
      title: "AI transformation",
      text: "A complete programme across all three stages. It starts with a diagnosis of your processes and a roadmap, then we implement area by area against agreed results.",
      points: ["Diagnosis and roadmap", "Implementation, one area at a time", "Monthly report on results"],
      cta: "See the programme",
      to: "transformation",
    },
  },
  how: {
    eyebrow: "How we work",
    title: "One partner, accountable for the result.",
    items: [
      { t: "One accountable partner", d: "A single contact in your language, from the first conversation to results." },
      { t: "Paid for results", d: "Fixed monthly fees tied to agreed outcomes. No hourly billing." },
      { t: "Independent of vendors", d: "We select and integrate the best provider for each task, and replace it when a better one appears." },
      { t: "Your data, under EU law", d: "Data stays in the EU. Nothing is sent on your behalf without your approval." },
    ],
  },
  hubs: { eyebrow: "Your industry", title: "Built for your industry and country.", sub: "Deadlines, incentives, tenders and solutions for your trade, in one place." },
  band: { title: "Start with a clear picture of your company.", sub: "Free, in two minutes, with no obligation.", cta: "Check my company" },
  nav: { services: "Services", about: "About us", check: "Free company check", all: "All services" },
  page: {
    title: "Our services",
    sub: "One path in three stages. Start at any stage; each service builds on the one before.",
    solutions: "Ready solutions",
    solutionsSub: "Each solution can be ordered on its own. If your problem is not listed, we build a dedicated solution.",
    ruler: "How we measure progress",
    rulerSub: "Six levels, from the free check to your own Persona. Each level is a share of your company's work that runs on its own.",
  },
};

const it: HomeCopy = {
  hero: {
    kicker: "Partner di crescita per aziende B2B",
    title: ["Nuovi clienti oggi.", "Un'azienda che funziona da sola domani."],
    lead: "Troviamo gli acquirenti e i fornitori di cui la vostra azienda ha bisogno. Poi automatizziamo il lavoro dietro ogni commessa, un'area alla volta, con compenso legato ai risultati.",
  },
  path: {
    eyebrow: "Un percorso, tre fasi",
    title: "Ogni servizio porta la vostra azienda un passo avanti.",
    sub: "Partite da dove il bisogno è maggiore. Ogni passo si basa sul precedente e tutto ciò che sappiamo della vostra azienda resta in un unico luogo: la vostra Persona.",
    entry: { k: "Inizio", t: "Check gratuito dell'azienda", d: "Un quadro chiaro di dove si trova la vostra azienda e la prima opportunità su cui agire. Due minuti.", cta: "Verifica la mia azienda" },
    stages: [
      {
        id: "grow", n: "01", name: "Crescere", q: "Da dove arriva il prossimo cliente?", outcome: "Nuovi clienti, fornitori e contratti.", levels: "Livelli 1–2",
        services: [
          { name: "Ricerca clienti", to: "#customer-finding", start: true },
          { name: "Follow-up dei preventivi", to: "market/followup-agent" },
          { name: "Marketplace e gare pubbliche", to: "marketplace" },
          { name: "Preventivi da disegni tecnici", to: "market/drawing-quote" },
        ],
      },
      {
        id: "run", n: "02", name: "Gestire", q: "Chi si occupa del lavoro di routine?", outcome: "Operatività quotidiana affidabile, senza personale aggiuntivo.", levels: "Livelli 3–4",
        services: [
          { name: "Servizio clienti", to: "market/phone-agent" },
          { name: "Finanza e incentivi", to: "market/incentive-docs" },
          { name: "Conformità e documenti", to: "market/compliance-pack" },
          { name: "Soluzioni dedicate", to: "transformation#custom" },
          { name: "Technology scouting", to: "technology-scouting" },
        ],
      },
      {
        id: "independent", n: "03", name: "Autonomia", q: "L'azienda funziona anche senza di me?", outcome: "Un'azienda che opera, decide entro i vostri limiti e negozia da sola.", levels: "Livello 5",
        services: [
          { name: "La Persona della vostra azienda", to: "persona" },
          { name: "Report direzionale mensile", to: "persona", soon: true },
          { name: "Trattative tra Persona", to: "persona/marketplace", soon: true },
        ],
      },
    ],
    startHere: "Iniziate qui",
    soon: "In arrivo",
    spine: { k: "Il filo conduttore", t: "Persona", d: "Nasce dal primo passo. Ogni servizio la arricchisce, così ogni passo successivo parte prima e si adatta meglio." },
    network: { k: "In parallelo", t: "Rete", d: "Il marketplace, le aziende verificate e gli agenti AI vi collegano ad acquirenti e fornitori in ogni fase.", cta: "Apri il marketplace" },
    ruler: { t: "I progressi si misurano dal livello 0 al 5: la quota di lavoro aziendale che procede da sola.", cta: "Vedi i livelli" },
    all: "Tutti i servizi",
  },
  doors: {
    eyebrow: "Due modi per iniziare",
    title: "Partite dalla crescita, o trasformate l'intera azienda.",
    sub: "Entrambi seguono lo stesso percorso. Cambia quanto ne affrontate in una volta.",
    a: {
      kicker: "Quasi tutte le aziende iniziano qui",
      title: "Ricerca clienti",
      text: "Recuperiamo il fatturato dei preventivi rimasti senza risposta e dei clienti che hanno smesso di ordinare. Poi individuiamo nuovi acquirenti e fissiamo gli incontri nella vostra agenda.",
      points: ["Preventivi aperti e clienti inattivi ricontattati", "Nuovi acquirenti, ciascuno con motivo e fonte", "Incontri solo con chi ha detto sì"],
      cta: "Trova i miei acquirenti",
      to: "#find-buyers",
    },
    b: {
      kicker: "Per tutta l'azienda",
      title: "Trasformazione AI",
      text: "Un programma completo nelle tre fasi. Inizia con una diagnosi dei processi e una roadmap, poi realizziamo area per area su risultati concordati.",
      points: ["Diagnosi e roadmap", "Realizzazione, un'area alla volta", "Report mensile sui risultati"],
      cta: "Scopri il programma",
      to: "transformation",
    },
  },
  how: {
    eyebrow: "Come lavoriamo",
    title: "Un solo partner, responsabile del risultato.",
    items: [
      { t: "Un partner responsabile", d: "Un unico referente nella vostra lingua, dalla prima conversazione ai risultati." },
      { t: "Compenso sui risultati", d: "Canone mensile fisso legato a obiettivi concordati. Nessuna fatturazione a ore." },
      { t: "Indipendenti dai fornitori", d: "Scegliamo e integriamo il miglior fornitore per ogni compito e lo sostituiamo quando ne arriva uno migliore." },
      { t: "Dati sotto la legge UE", d: "I dati restano nell'UE. Nulla viene inviato a vostro nome senza la vostra approvazione." },
    ],
  },
  hubs: { eyebrow: "Il vostro settore", title: "Pensato per il vostro settore e il vostro paese.", sub: "Scadenze, incentivi, gare e soluzioni per il vostro mestiere, in un unico luogo." },
  band: { title: "Iniziate con un quadro chiaro della vostra azienda.", sub: "Gratuito, in due minuti, senza impegno.", cta: "Verifica la mia azienda" },
  nav: { services: "Servizi", about: "Chi siamo", check: "Check gratuito", all: "Tutti i servizi" },
  page: {
    title: "I nostri servizi",
    sub: "Un percorso in tre fasi. Si può iniziare da qualsiasi fase; ogni servizio si basa sul precedente.",
    solutions: "Soluzioni pronte",
    solutionsSub: "Ogni soluzione si può ordinare da sola. Se il vostro problema non è in elenco, realizziamo una soluzione dedicata.",
    ruler: "Come misuriamo i progressi",
    rulerSub: "Sei livelli, dal check gratuito alla vostra Persona. Ogni livello è una quota del lavoro aziendale che procede da sola.",
  },
};

const de: HomeCopy = {
  hero: {
    kicker: "Wachstumspartner für B2B-Unternehmen",
    title: ["Neue Kunden heute.", "Ein Unternehmen, das morgen von selbst läuft."],
    lead: "Wir finden die Käufer und Lieferanten, die Ihr Unternehmen braucht. Dann automatisieren wir die Arbeit hinter jedem Auftrag, Bereich für Bereich, vergütet nach Ergebnis.",
  },
  path: {
    eyebrow: "Ein Weg, drei Stufen",
    title: "Jede Leistung bringt Ihr Unternehmen einen Schritt weiter.",
    sub: "Beginnen Sie dort, wo der Bedarf am größten ist. Jeder Schritt baut auf dem vorigen auf, und alles, was wir über Ihr Unternehmen wissen, bleibt an einem Ort: Ihrer Persona.",
    entry: { k: "Start", t: "Kostenloser Unternehmens-Check", d: "Ein klares Bild, wo Ihr Unternehmen steht, und die erste Chance, die sich lohnt. Zwei Minuten.", cta: "Mein Unternehmen prüfen" },
    stages: [
      {
        id: "grow", n: "01", name: "Wachsen", q: "Woher kommt der nächste Kunde?", outcome: "Neue Kunden, Lieferanten und Aufträge.", levels: "Stufe 1–2",
        services: [
          { name: "Kundengewinnung", to: "#customer-finding", start: true },
          { name: "Angebotsnachverfolgung", to: "market/followup-agent" },
          { name: "Marktplatz und öffentliche Ausschreibungen", to: "marketplace" },
          { name: "Angebote aus technischen Zeichnungen", to: "market/drawing-quote" },
        ],
      },
      {
        id: "run", n: "02", name: "Betreiben", q: "Wer erledigt die Routinearbeit?", outcome: "Ein Tagesgeschäft, das verlässlich läuft, ohne zusätzliches Personal.", levels: "Stufe 3–4",
        services: [
          { name: "Kundenservice", to: "market/phone-agent" },
          { name: "Finanzen und Förderungen", to: "market/incentive-docs" },
          { name: "Compliance und Unterlagen", to: "market/compliance-pack" },
          { name: "Individuelle Lösungen", to: "transformation#custom" },
          { name: "Technology Scouting", to: "technology-scouting" },
        ],
      },
      {
        id: "independent", n: "03", name: "Unabhängig", q: "Läuft das Unternehmen auch ohne mich?", outcome: "Ein Unternehmen, das arbeitet, innerhalb Ihrer Grenzen entscheidet und selbst verhandelt.", levels: "Stufe 5",
        services: [
          { name: "Die Persona Ihres Unternehmens", to: "persona" },
          { name: "Monatlicher Management-Bericht", to: "persona", soon: true },
          { name: "Verhandlungen zwischen Personas", to: "persona/marketplace", soon: true },
        ],
      },
    ],
    startHere: "Hier starten",
    soon: "Bald",
    spine: { k: "Der rote Faden", t: "Persona", d: "Entsteht mit dem ersten Schritt. Jede Leistung ergänzt sie, so startet jeder nächste Schritt schneller und passt besser." },
    network: { k: "Begleitend", t: "Netzwerk", d: "Marktplatz, geprüfte Unternehmen und KI-Agenten verbinden Sie in jeder Stufe mit Käufern und Lieferanten.", cta: "Marktplatz öffnen" },
    ruler: { t: "Der Fortschritt wird von Stufe 0 bis 5 gemessen: der Anteil Ihrer Arbeit, der von selbst läuft.", cta: "Stufen ansehen" },
    all: "Alle Leistungen",
  },
  doors: {
    eyebrow: "Zwei Wege zum Start",
    title: "Mit Wachstum beginnen oder das ganze Unternehmen transformieren.",
    sub: "Beide folgen demselben Weg. Der Unterschied ist, wie viel davon Sie auf einmal angehen.",
    a: {
      kicker: "Die meisten Unternehmen starten hier",
      title: "Kundengewinnung",
      text: "Wir holen Umsatz aus unbeantworteten Angeboten und von Kunden zurück, die nicht mehr bestellen. Dann identifizieren wir neue Käufer und vereinbaren Termine in Ihrem Kalender.",
      points: ["Offene Angebote und inaktive Kunden nachverfolgt", "Neue Käufer, jeweils mit Grund und Quelle", "Termine nur mit Käufern, die zugesagt haben"],
      cta: "Meine Käufer finden",
      to: "#find-buyers",
    },
    b: {
      kicker: "Für das ganze Unternehmen",
      title: "KI-Transformation",
      text: "Ein vollständiges Programm über alle drei Stufen. Es beginnt mit einer Diagnose Ihrer Prozesse und einer Roadmap, dann setzen wir Bereich für Bereich nach vereinbarten Ergebnissen um.",
      points: ["Diagnose und Roadmap", "Umsetzung, Bereich für Bereich", "Monatlicher Ergebnisbericht"],
      cta: "Programm ansehen",
      to: "transformation",
    },
  },
  how: {
    eyebrow: "So arbeiten wir",
    title: "Ein Partner, verantwortlich für das Ergebnis.",
    items: [
      { t: "Ein verantwortlicher Partner", d: "Ein fester Ansprechpartner in Ihrer Sprache, vom ersten Gespräch bis zum Ergebnis." },
      { t: "Vergütung nach Ergebnis", d: "Feste Monatsgebühr, gekoppelt an vereinbarte Ziele. Keine Stundenabrechnung." },
      { t: "Anbieterunabhängig", d: "Wir wählen und integrieren für jede Aufgabe den besten Anbieter und ersetzen ihn, sobald es einen besseren gibt." },
      { t: "Ihre Daten unter EU-Recht", d: "Daten bleiben in der EU. Nichts wird ohne Ihre Freigabe in Ihrem Namen versendet." },
    ],
  },
  hubs: { eyebrow: "Ihre Branche", title: "Gemacht für Ihre Branche und Ihr Land.", sub: "Fristen, Förderungen, Ausschreibungen und Lösungen für Ihr Gewerk, an einem Ort." },
  band: { title: "Beginnen Sie mit einem klaren Bild Ihres Unternehmens.", sub: "Kostenlos, in zwei Minuten, unverbindlich.", cta: "Mein Unternehmen prüfen" },
  nav: { services: "Leistungen", about: "Über uns", check: "Gratis-Check", all: "Alle Leistungen" },
  page: {
    title: "Unsere Leistungen",
    sub: "Ein Weg in drei Stufen. Sie können in jeder Stufe beginnen; jede Leistung baut auf der vorigen auf.",
    solutions: "Fertige Lösungen",
    solutionsSub: "Jede Lösung ist einzeln bestellbar. Steht Ihr Problem nicht in der Liste, bauen wir eine individuelle Lösung.",
    ruler: "Wie wir Fortschritt messen",
    rulerSub: "Sechs Stufen, vom Gratis-Check bis zu Ihrer eigenen Persona. Jede Stufe ist ein Anteil Ihrer Arbeit, der von selbst läuft.",
  },
};

const fa: HomeCopy = {
  hero: {
    kicker: "شریک رشد شرکت‌های B2B",
    title: ["امروز، مشتری تازه.", "فردا، شرکتی که روی پای خودش می‌ایستد."],
    lead: "خریداران و تأمین‌کنندگانی را که کسب‌وکار شما به آن‌ها نیاز دارد پیدا می‌کنیم. سپس کارِ پشت هر معامله را، حوزه‌به‌حوزه و با پرداخت بر اساس نتیجه، خودکار می‌کنیم.",
  },
  path: {
    eyebrow: "یک مسیر، سه مرحله",
    title: "هر خدمت، شرکت شما را یک گام جلوتر می‌برد.",
    sub: "از جایی شروع کنید که نیاز بیشتر است. هر گام بر پایه‌ی گام قبل ساخته می‌شود و هرچه از شرکت شما می‌دانیم در یک جا می‌ماند: پرسونای شرکت شما.",
    entry: { k: "شروع", t: "بررسی رایگان شرکت", d: "تصویری روشن از جایگاه شرکت شما و نخستین فرصتی که ارزش اقدام دارد. در دو دقیقه.", cta: "بررسی شرکت من" },
    stages: [
      {
        id: "grow", n: "۰۱", name: "رشد", q: "مشتری بعدی از کجا می‌آید؟", outcome: "مشتری، تأمین‌کننده و قرارداد تازه.", levels: "سطح ۱ تا ۲",
        services: [
          { name: "مشتری‌یابی", to: "#customer-finding", start: true },
          { name: "پیگیری پیش‌فاکتورها", to: "market/followup-agent" },
          { name: "بازارگاه و مناقصه‌های عمومی", to: "marketplace" },
          { name: "پیش‌فاکتور از روی نقشه‌ی فنی", to: "market/drawing-quote" },
        ],
      },
      {
        id: "run", n: "۰۲", name: "اجرا", q: "کارهای تکراری را چه کسی انجام می‌دهد؟", outcome: "عملیات روزانه‌ای که بدون نیروی اضافه، منظم و قابل‌اتکا انجام می‌شود.", levels: "سطح ۳ تا ۴",
        services: [
          { name: "خدمات مشتریان", to: "market/phone-agent" },
          { name: "مالی و مشوق‌ها", to: "market/incentive-docs" },
          { name: "انطباق و مدارک", to: "market/compliance-pack" },
          { name: "راه‌حل اختصاصی", to: "transformation#custom" },
          { name: "رصد فناوری", to: "technology-scouting" },
        ],
      },
      {
        id: "independent", n: "۰۳", name: "استقلال", q: "شرکت بدون من هم می‌چرخد؟", outcome: "شرکتی که در چارچوب تعیین‌شده‌ی شما کار می‌کند، تصمیم می‌گیرد و معامله می‌کند.", levels: "سطح ۵",
        services: [
          { name: "پرسونای شرکت شما", to: "persona" },
          { name: "گزارش مدیریتی ماهانه", to: "persona", soon: true },
          { name: "معامله‌ی پرسونا با پرسونا", to: "persona/marketplace", soon: true },
        ],
      },
    ],
    startHere: "نقطه‌ی شروع",
    soon: "به‌زودی",
    spine: { k: "نخ پیوند", t: "پرسونا", d: "از نخستین گام ساخته می‌شود. هر خدمت آن را کامل‌تر می‌کند، پس هر گام بعدی سریع‌تر و دقیق‌تر آغاز می‌شود." },
    network: { k: "در کنار مسیر", t: "شبکه", d: "بازارگاه، شرکت‌های تأییدشده و ایجنت‌های هوش مصنوعی، در هر مرحله شما را به خریداران و تأمین‌کنندگان وصل می‌کنند.", cta: "ورود به بازارگاه" },
    ruler: { t: "پیشرفت از سطح ۰ تا ۵ سنجیده می‌شود: سهمی از کار شرکت که خودکار انجام می‌شود.", cta: "سطح‌ها را ببینید" },
    all: "همه‌ی خدمات",
  },
  doors: {
    eyebrow: "دو راه شروع",
    title: "با رشد آغاز کنید، یا کل شرکت را متحول کنید.",
    sub: "هر دو راه روی همین مسیرند. تفاوت در این است که چه مقدار از آن را یک‌جا انجام می‌دهید.",
    a: {
      kicker: "بیشتر شرکت‌ها از اینجا شروع می‌کنند",
      title: "مشتری‌یابی",
      text: "درآمدِ پیش‌فاکتورهای بی‌پاسخ و مشتریانی را که دیگر سفارش نمی‌دهند بازمی‌گردانیم. سپس خریداران تازه را شناسایی می‌کنیم و جلسه‌ها را در تقویم شما ثبت می‌کنیم.",
      points: ["پیگیری پیش‌فاکتورهای باز و مشتریان غیرفعال", "خریداران تازه، هر کدام با دلیل و منبع", "جلسه فقط با خریدارانی که پاسخ مثبت داده‌اند"],
      cta: "خریداران من را پیدا کنید",
      to: "#find-buyers",
    },
    b: {
      kicker: "برای کل شرکت",
      title: "تحول هوش مصنوعی",
      text: "برنامه‌ای کامل در هر سه مرحله. با تشخیص فرایندها و نقشه‌ی راه آغاز می‌شود و سپس حوزه‌به‌حوزه، بر اساس نتایج توافق‌شده اجرا می‌شود.",
      points: ["تشخیص و نقشه‌ی راه", "اجرا، حوزه‌به‌حوزه", "گزارش ماهانه‌ی نتایج"],
      cta: "برنامه‌ی تحول را ببینید",
      to: "transformation",
    },
  },
  how: {
    eyebrow: "شیوه‌ی کار ما",
    title: "یک شریک، پاسخگوی نتیجه.",
    items: [
      { t: "یک شریک پاسخگو", d: "یک مسئول ثابت به زبان شما، از نخستین گفتگو تا نتیجه." },
      { t: "پرداخت بر اساس نتیجه", d: "هزینه‌ی ماهانه‌ی ثابت، وابسته به نتایج توافق‌شده. بدون صورت‌حساب ساعتی." },
      { t: "مستقل از فروشندگان", d: "برای هر کار بهترین تأمین‌کننده را انتخاب و یکپارچه می‌کنیم و هر زمان گزینه‌ی بهتری بیاید، جایگزین می‌کنیم." },
      { t: "داده‌ها تحت قانون اروپا", d: "داده‌ها در اتحادیه‌ی اروپا می‌مانند. هیچ پیامی بدون تأیید شما از طرف شما ارسال نمی‌شود." },
    ],
  },
  hubs: { eyebrow: "صنعت شما", title: "ساخته‌شده برای صنعت و کشور شما.", sub: "مهلت‌ها، مشوق‌ها، مناقصه‌ها و راه‌حل‌های صنف شما، در یک جا." },
  band: { title: "با تصویری روشن از شرکت خود شروع کنید.", sub: "رایگان، در دو دقیقه، بدون تعهد.", cta: "بررسی شرکت من" },
  nav: { services: "خدمات", about: "درباره‌ی ما", check: "بررسی رایگان", all: "همه‌ی خدمات" },
  page: {
    title: "خدمات ما",
    sub: "یک مسیر در سه مرحله. از هر مرحله‌ای می‌توانید شروع کنید؛ هر خدمت بر پایه‌ی خدمت قبلی ساخته می‌شود.",
    solutions: "راه‌حل‌های آماده",
    solutionsSub: "هر راه‌حل را می‌توان جداگانه سفارش داد. اگر مسئله‌ی شما در فهرست نیست، راه‌حل اختصاصی می‌سازیم.",
    ruler: "پیشرفت را چگونه می‌سنجیم",
    rulerSub: "شش سطح، از بررسی رایگان تا پرسونای شرکت شما. هر سطح سهمی از کار شرکت است که خودکار انجام می‌شود.",
  },
};

const ALL: Record<string, HomeCopy> = { en, it, de, fa };

export function homeCopy(locale: string): HomeCopy {
  const lang = isLocale(locale) ? LOCALES[locale].lang : locale.slice(0, 2);
  return ALL[lang] ?? en;
}
