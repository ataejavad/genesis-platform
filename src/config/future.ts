/*
 * Future research (Javad 2026-12-13): a sub-section of Insights, not a separate "future of the world" section. Every piece
 * ties a trend to a company's decisions ("your industry in 2030 and what to do now"), names its sources and ends with
 * three steps. The non-human economy stays an internal vision: in public it is "agentic commerce" and "autonomous
 * companies", told with sources and a sober tone. Value filter: the section is measured on newsletter subscribers and
 * leads it brings (KPI of the future-writer agent, src/server/agents.ts).
 *
 * Content lives in Postgres (content_items, type "future"); this file holds only the axes, the schedule and page copy.
 */

export type FutureAxis = "work" | "business" | "commerce" | "autonomous" | "people";
export const FUTURE_AXES: FutureAxis[] = ["commerce", "autonomous", "work", "business", "people"];

export const FUTURE = {
  /** a new English piece is drafted at most this often (the writer job runs weekly and skips in between) */
  everyDays: 14,
  /** the horizon every scenario looks at */
  horizon: 2030,
  /** languages each approved English piece is translated into (translations of an approved piece publish by themselves) */
  langs: ["it-it", "de-de", "fa-ir"] as const,
  /** source locale of every piece */
  source: "en-gb" as const,
  /** a draft not decided after this many hours shows in ops-watch (same promise as other content approvals) */
  draftHours: 72,
};

/** Brand illustration per axis (public/media/site/future-<axis>.svg): never stock photos. */
export const futureImage = (axis: FutureAxis) => `/media/site/future-${axis}.svg`;

type Axis = { name: string; d: string; alt: string };
export type FutureCopy = {
  label: string;
  meta: { title: string; description: string; keywords: string[] };
  hero: { kicker: string; title: [string, string]; lead: string; cta: string; cta2: string };
  axes: { title: string; all: string; items: Record<FutureAxis, Axis> };
  latest: { title: string; empty: string };
  method: { kicker: string; title: string; items: { t: string; d: string }[] };
  hook: { title: string; sub: string; check: string };
  /** the band on the Insights page */
  band: { kicker: string; title: string; sub: string; cta: string };
  article: { visible: string; picture: string; means: string; now: string; sources: string; note: string; minutes: string; horizon: string; back: string; check: string; checkSub: string; more: string; accessed: string };
};

const en: FutureCopy = {
  label: "Future research",
  meta: {
    title: "Future research: the future of business, work and AI to 2030",
    description: "Future research for small and mid-sized companies: the future of work, the future of business, agentic commerce and autonomous companies. AI trends to 2030 with named sources, and what to do in your company now.",
    keywords: ["future of work", "future of business", "AI trends 2030", "agentic commerce", "autonomous companies", "future research", "technology trends for SMEs"],
  },
  hero: {
    kicker: "Insights · Future research",
    title: ["The future of business, work and technology,", "and what to do about it now"],
    lead: "We study where work, markets and technology are heading to 2030, using named research and data. Every piece ends with three concrete steps for a small or mid-sized company.",
    cta: "Get new research by email",
    cta2: "Read the latest",
  },
  axes: {
    title: "Five research areas",
    all: "All areas",
    items: {
      commerce: { name: "Agentic commerce", d: "When AI agents search, compare and buy on behalf of customers and companies.", alt: "Two connected agents exchanging an order" },
      autonomous: { name: "Autonomous companies", d: "Which decisions and processes a company can hand to software, and which stay with people.", alt: "A company building running on connected processes" },
      work: { name: "Future of work", d: "How roles, skills and teams change as AI takes over routine tasks.", alt: "A person working alongside automated tasks" },
      business: { name: "Future of business", d: "New business models, pricing and competition in a market reshaped by AI.", alt: "A business model chart rising towards 2030" },
      people: { name: "People and technology", d: "Trust, regulation and how customers and employees will deal with machines.", alt: "A person and a machine facing each other with a shield between them" },
    },
  },
  latest: { title: "Latest research", empty: "The first research pieces are being reviewed and will appear here shortly." },
  method: {
    kicker: "How we work",
    title: "Research you can act on",
    items: [
      { t: "Named sources", d: "Every trend rests on published research, official statistics or regulation, linked at the end of the piece." },
      { t: "Signals, not speculation", d: "We start from what is already measurable today and describe a plausible 2030, clearly marked as a scenario." },
      { t: "Three steps for your company", d: "Each piece closes with what a small or mid-sized company can do this quarter, in plain language." },
    ],
  },
  hook: { title: "Receive the next piece of research", sub: "One email a week: new research, one news item with our take, and one practical step. Unsubscribe in one click.", check: "See where your company stands today" },
  band: { kicker: "Future research", title: "Where business, work and technology are heading", sub: "Research on agentic commerce, autonomous companies and the future of work, with sources and three steps for your company.", cta: "Open future research" },
  article: { visible: "What is already visible", picture: "The picture in {year}", means: "What it means for your company", now: "What to do now", sources: "Sources", note: "This is a scenario based on the sources above, not a forecast or advice for a specific case.", minutes: "{n} min read", horizon: "Horizon {year}", back: "All future research", check: "Where does your company stand?", checkSub: "The free check shows in three minutes which of these steps pays off first for your company.", more: "More future research", accessed: "accessed" },
};

const it: FutureCopy = {
  label: "Ricerca sul futuro",
  meta: {
    title: "Ricerca sul futuro: il futuro delle imprese, del lavoro e dell'AI al 2030",
    description: "Ricerca sul futuro per piccole e medie imprese: il futuro del lavoro, il futuro delle imprese, il commercio agentico e le aziende autonome. Trend dell'intelligenza artificiale al 2030 con fonti citate, e cosa fare oggi nella vostra azienda.",
    keywords: ["futuro del lavoro", "futuro delle imprese", "trend intelligenza artificiale 2030", "commercio agentico", "aziende autonome", "trend tecnologici PMI", "scenari futuri"],
  },
  hero: {
    kicker: "Approfondimenti · Ricerca sul futuro",
    title: ["Il futuro delle imprese, del lavoro e della tecnologia,", "e cosa fare già oggi"],
    lead: "Studiamo dove vanno il lavoro, i mercati e la tecnologia fino al 2030, partendo da ricerche e dati citati. Ogni analisi si chiude con tre passi concreti per una piccola o media impresa.",
    cta: "Ricevi le nuove analisi via email",
    cta2: "Leggi le ultime",
  },
  axes: {
    title: "Cinque aree di ricerca",
    all: "Tutte le aree",
    items: {
      commerce: { name: "Commercio agentico", d: "Quando agenti di intelligenza artificiale cercano, confrontano e acquistano per conto di clienti e aziende.", alt: "Due agenti collegati che si scambiano un ordine" },
      autonomous: { name: "Aziende autonome", d: "Quali decisioni e processi un'azienda può affidare al software, e quali restano alle persone.", alt: "Un edificio aziendale che funziona con processi collegati" },
      work: { name: "Futuro del lavoro", d: "Come cambiano ruoli, competenze e team quando l'AI si occupa delle attività ripetitive.", alt: "Una persona che lavora accanto ad attività automatizzate" },
      business: { name: "Futuro delle imprese", d: "Nuovi modelli di business, prezzi e concorrenza in un mercato trasformato dall'AI.", alt: "Un grafico del modello di business in crescita verso il 2030" },
      people: { name: "Persone e tecnologia", d: "Fiducia, regole e il rapporto di clienti e collaboratori con le macchine.", alt: "Una persona e una macchina una di fronte all'altra con uno scudo nel mezzo" },
    },
  },
  latest: { title: "Ultime analisi", empty: "Le prime analisi sono in revisione e saranno pubblicate a breve." },
  method: {
    kicker: "Come lavoriamo",
    title: "Ricerca su cui potete agire",
    items: [
      { t: "Fonti citate", d: "Ogni tendenza si basa su ricerche pubblicate, statistiche ufficiali o normative, con i link in fondo all'analisi." },
      { t: "Segnali, non ipotesi", d: "Partiamo da ciò che è già misurabile oggi e descriviamo un 2030 plausibile, indicato chiaramente come scenario." },
      { t: "Tre passi per la vostra azienda", d: "Ogni analisi si chiude con ciò che una PMI può fare in questo trimestre, in parole semplici." },
    ],
  },
  hook: { title: "Ricevete la prossima analisi", sub: "Una email a settimana: una nuova analisi, una notizia con la nostra lettura e un passo pratico. Disiscrizione con un clic.", check: "Scoprite a che punto è la vostra azienda" },
  band: { kicker: "Ricerca sul futuro", title: "Dove vanno le imprese, il lavoro e la tecnologia", sub: "Analisi su commercio agentico, aziende autonome e futuro del lavoro, con le fonti e tre passi per la vostra azienda.", cta: "Apri la ricerca sul futuro" },
  article: { visible: "Cosa si vede già oggi", picture: "Lo scenario al {year}", means: "Cosa significa per la vostra azienda", now: "Cosa fare adesso", sources: "Fonti", note: "Questo è uno scenario basato sulle fonti indicate, non una previsione né una consulenza per un caso specifico.", minutes: "{n} min di lettura", horizon: "Orizzonte {year}", back: "Tutta la ricerca sul futuro", check: "A che punto è la vostra azienda?", checkSub: "Il check gratuito mostra in tre minuti quale di questi passi rende di più per la vostra azienda.", more: "Altre analisi sul futuro", accessed: "consultato il" },
};

const de: FutureCopy = {
  label: "Zukunftsforschung",
  meta: {
    title: "Zukunftsforschung: die Zukunft der Unternehmen, der Arbeit und der KI bis 2030",
    description: "Zukunftsforschung für kleine und mittlere Unternehmen: Zukunft der Arbeit, Zukunft der Wirtschaft, Agentic Commerce und autonome Unternehmen. KI-Trends bis 2030 mit genannten Quellen und was Sie in Ihrem Betrieb jetzt tun können.",
    keywords: ["Zukunftsforschung", "Zukunft der Arbeit", "Zukunft der Wirtschaft", "KI-Trends 2030", "Agentic Commerce", "autonome Unternehmen", "Technologietrends Mittelstand"],
  },
  hero: {
    kicker: "Insights · Zukunftsforschung",
    title: ["Die Zukunft der Unternehmen, der Arbeit und der Technologie,", "und was Sie heute schon tun können"],
    lead: "Wir untersuchen, wohin sich Arbeit, Märkte und Technologie bis 2030 entwickeln, auf Basis genannter Studien und Daten. Jede Analyse endet mit drei konkreten Schritten für kleine und mittlere Unternehmen.",
    cta: "Neue Analysen per E-Mail",
    cta2: "Neueste lesen",
  },
  axes: {
    title: "Fünf Forschungsfelder",
    all: "Alle Felder",
    items: {
      commerce: { name: "Agentic Commerce", d: "Wenn KI-Agenten im Auftrag von Kunden und Unternehmen suchen, vergleichen und kaufen.", alt: "Zwei verbundene Agenten, die einen Auftrag austauschen" },
      autonomous: { name: "Autonome Unternehmen", d: "Welche Entscheidungen und Abläufe ein Unternehmen an Software übergeben kann und welche bei Menschen bleiben.", alt: "Ein Firmengebäude, das mit verbundenen Abläufen arbeitet" },
      work: { name: "Zukunft der Arbeit", d: "Wie sich Rollen, Kompetenzen und Teams verändern, wenn KI Routineaufgaben übernimmt.", alt: "Ein Mensch, der neben automatisierten Aufgaben arbeitet" },
      business: { name: "Zukunft der Wirtschaft", d: "Neue Geschäftsmodelle, Preise und Wettbewerb in einem Markt, den KI verändert.", alt: "Ein Geschäftsmodell-Diagramm, das Richtung 2030 steigt" },
      people: { name: "Mensch und Technologie", d: "Vertrauen, Regulierung und wie Kunden und Mitarbeitende mit Maschinen umgehen werden.", alt: "Ein Mensch und eine Maschine einander gegenüber, dazwischen ein Schild" },
    },
  },
  latest: { title: "Neueste Analysen", empty: "Die ersten Analysen werden gerade geprüft und erscheinen in Kürze." },
  method: {
    kicker: "Unsere Arbeitsweise",
    title: "Forschung, mit der Sie arbeiten können",
    items: [
      { t: "Genannte Quellen", d: "Jeder Trend beruht auf veröffentlichten Studien, amtlichen Statistiken oder Regulierung, verlinkt am Ende der Analyse." },
      { t: "Signale statt Spekulation", d: "Wir gehen von dem aus, was heute schon messbar ist, und beschreiben ein plausibles 2030, klar als Szenario gekennzeichnet." },
      { t: "Drei Schritte für Ihren Betrieb", d: "Jede Analyse endet mit dem, was ein KMU in diesem Quartal tun kann, in klarer Sprache." },
    ],
  },
  hook: { title: "Erhalten Sie die nächste Analyse", sub: "Eine E-Mail pro Woche: eine neue Analyse, eine Nachricht mit unserer Einordnung und ein praktischer Schritt. Abmeldung mit einem Klick.", check: "Sehen Sie, wo Ihr Unternehmen heute steht" },
  band: { kicker: "Zukunftsforschung", title: "Wohin sich Unternehmen, Arbeit und Technologie entwickeln", sub: "Analysen zu Agentic Commerce, autonomen Unternehmen und der Zukunft der Arbeit, mit Quellen und drei Schritten für Ihren Betrieb.", cta: "Zur Zukunftsforschung" },
  article: { visible: "Was heute schon sichtbar ist", picture: "Das Bild im Jahr {year}", means: "Was das für Ihr Unternehmen bedeutet", now: "Was Sie jetzt tun können", sources: "Quellen", note: "Dies ist ein Szenario auf Basis der oben genannten Quellen, keine Prognose und keine Beratung für einen Einzelfall.", minutes: "{n} Min. Lesezeit", horizon: "Horizont {year}", back: "Alle Analysen zur Zukunft", check: "Wo steht Ihr Unternehmen?", checkSub: "Der Gratis-Check zeigt in drei Minuten, welcher dieser Schritte sich für Ihren Betrieb zuerst lohnt.", more: "Weitere Zukunftsanalysen", accessed: "abgerufen am" },
};

const fa: FutureCopy = {
  label: "آینده‌پژوهی",
  meta: {
    title: "آینده‌پژوهی: آینده‌ی کسب‌وکار، کار و هوش مصنوعی تا ۲۰۳۰",
    description: "آینده‌پژوهی برای شرکت‌های کوچک و متوسط: آینده‌ی کار، آینده‌ی کسب‌وکار، تجارت عامل‌محور و شرکت‌های خودگردان. روندهای هوش مصنوعی تا ۲۰۳۰ با منابع مشخص، و اینکه همین حالا در شرکت‌تان چه کنید.",
    keywords: ["آینده‌پژوهی", "آینده کار", "آینده کسب و کار", "ترندهای هوش مصنوعی ۲۰۳۰", "تجارت عامل‌محور", "شرکت‌های خودگردان", "روندهای فناوری"],
  },
  hero: {
    kicker: "تحلیل‌ها · آینده‌پژوهی",
    title: ["آینده‌ی کسب‌وکار، کار و فناوری،", "و کاری که همین حالا باید کرد"],
    lead: "بررسی می‌کنیم کار، بازارها و فناوری تا ۲۰۳۰ به کدام سو می‌روند؛ بر پایه‌ی پژوهش‌ها و داده‌های مشخص. هر تحلیل با سه گام عملی برای یک شرکت کوچک یا متوسط تمام می‌شود.",
    cta: "دریافت تحلیل‌های تازه با ایمیل",
    cta2: "خواندن تازه‌ترین‌ها",
  },
  axes: {
    title: "پنج محور پژوهش",
    all: "همه‌ی محورها",
    items: {
      commerce: { name: "تجارت عامل‌محور", d: "وقتی عامل‌های هوش مصنوعی از طرف مشتریان و شرکت‌ها جست‌وجو، مقایسه و خرید می‌کنند.", alt: "دو عامل متصل که یک سفارش را رد و بدل می‌کنند" },
      autonomous: { name: "شرکت‌های خودگردان", d: "کدام تصمیم‌ها و فرایندها را می‌توان به نرم‌افزار سپرد و کدام نزد انسان می‌ماند.", alt: "ساختمان یک شرکت که با فرایندهای به‌هم‌پیوسته کار می‌کند" },
      work: { name: "آینده‌ی کار", d: "نقش‌ها، مهارت‌ها و تیم‌ها چگونه تغییر می‌کنند وقتی هوش مصنوعی کارهای تکراری را برعهده می‌گیرد.", alt: "انسانی که کنار کارهای خودکار کار می‌کند" },
      business: { name: "آینده‌ی کسب‌وکار", d: "مدل‌های کسب‌وکار، قیمت‌گذاری و رقابت تازه در بازاری که هوش مصنوعی آن را دگرگون می‌کند.", alt: "نمودار مدل کسب‌وکار که به سوی ۲۰۳۰ بالا می‌رود" },
      people: { name: "انسان و فناوری", d: "اعتماد، مقررات و رابطه‌ی مشتریان و کارکنان با ماشین‌ها.", alt: "انسان و ماشین روبه‌روی هم با سپری در میان" },
    },
  },
  latest: { title: "تازه‌ترین تحلیل‌ها", empty: "نخستین تحلیل‌ها در حال بازبینی‌اند و به‌زودی اینجا منتشر می‌شوند." },
  method: {
    kicker: "روش ما",
    title: "پژوهشی که می‌شود بر اساسش عمل کرد",
    items: [
      { t: "منابع مشخص", d: "هر روند بر پژوهش منتشرشده، آمار رسمی یا مقررات تکیه دارد و پیوند آن در پایان تحلیل آمده است." },
      { t: "نشانه، نه گمانه", d: "از آنچه امروز قابل اندازه‌گیری است شروع می‌کنیم و تصویری محتمل از ۲۰۳۰ می‌سازیم که به‌روشنی «سناریو» نامیده شده است." },
      { t: "سه گام برای شرکت شما", d: "هر تحلیل با کارهایی تمام می‌شود که یک شرکت کوچک یا متوسط در همین فصل می‌تواند انجام دهد، به زبان ساده." },
    ],
  },
  hook: { title: "تحلیل بعدی را دریافت کنید", sub: "هفته‌ای یک ایمیل: یک تحلیل تازه، یک خبر با برداشت ما و یک گام عملی. لغو عضویت با یک کلیک.", check: "ببینید شرکت‌تان امروز کجا ایستاده است" },
  band: { kicker: "آینده‌پژوهی", title: "کسب‌وکار، کار و فناوری به کدام سو می‌روند", sub: "تحلیل‌هایی درباره‌ی تجارت عامل‌محور، شرکت‌های خودگردان و آینده‌ی کار، با منابع و سه گام برای شرکت شما.", cta: "ورود به آینده‌پژوهی" },
  article: { visible: "آنچه همین امروز دیده می‌شود", picture: "تصویر سال {year}", means: "معنای آن برای شرکت شما", now: "همین حالا چه کنید", sources: "منابع", note: "این یک سناریو بر پایه‌ی منابع بالا است، نه پیش‌بینی قطعی و نه مشاوره برای یک مورد خاص.", minutes: "{n} دقیقه مطالعه", horizon: "افق {year}", back: "همه‌ی آینده‌پژوهی‌ها", check: "شرکت شما کجا ایستاده است؟", checkSub: "چک رایگان در سه دقیقه نشان می‌دهد کدام‌یک از این گام‌ها زودتر برای شرکت شما سود می‌دهد.", more: "آینده‌پژوهی‌های دیگر", accessed: "تاریخ مراجعه" },
};

const COPY: Record<string, FutureCopy> = { en, it, de, fa };
export const futureCopy = (locale: string) => COPY[locale.slice(0, 2)] ?? en;
