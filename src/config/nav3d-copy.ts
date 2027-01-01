// Main menu of the 3D site (Javad 2026-12-27 17:13, grouped like nvidia.com: Products · Solutions · Industries;
// Insights, About, Investors, Partners, language and sign-in in the small top row). Javad 2026-12-31: this site replaces the
// live design; every old feature stays reachable (service pages, Technology scouting, Buy-sell, Explore, company pages).
// `to` is a path under /{locale}; absolute paths (starting with "//") are used as they are, without the locale.

export type NavItem = { t: string; s: string; to: string };
export type NavGroup = { g: string; items: NavItem[] };
export type Nav3DCopy = {
  products: string; solutions: string; industries: string;
  intro: { products: [string, string]; solutions: [string, string]; industries: [string, string] };
  prod: NavGroup[]; sol: NavGroup[];
  ind: { g: string; all: NavItem; explore: NavItem; soon: string; live: string };
  util: { insights: string; future: string; about: string; investors: string; partners: string; signIn: string; signUp: string; dashboard: string; client: string; partner: string };
  sound: string; check: string; menu: string;
};

const en: Nav3DCopy = {
  products: "Products", solutions: "Solutions", industries: "Industries",
  intro: { products: ["Products", "What we offer, by name."], solutions: ["Solutions", "The path L0 to L5, the goal you start from, and how to begin."], industries: ["Industries", "Your trade, in its own words."] },
  prod: [
    { g: "Persona", items: [{ t: "Your company's Persona", s: "Your digital twin: offer, prices, limits, documents.", to: "/persona" }, { t: "Start your Persona, free", s: "The first version in a few minutes.", to: "/persona/start" }, { t: "Persona Marketplace", s: "Where companies' twins meet and prepare deals.", to: "/persona/marketplace" }] },
    { g: "Marketplace", items: [{ t: "Needs and offers", s: "Buyers and suppliers list once, matched daily.", to: "/marketplace#listings" }, { t: "Companies and agents", s: "Personas and buyers' AI agents search for you.", to: "/marketplace#how" }, { t: "Company pages", s: "Every company's public page, ready to claim.", to: "/explore" }] },
    { g: "Customer finding", items: [{ t: "Win back unanswered quotes", s: "Old quotes and customers, contacted in two weeks.", to: "/customer-finding" }, { t: "Find new buyers", s: "Meetings with new buyers, abroad too.", to: "/customer-finding#new" }] },
    { g: "Buying better", items: [{ t: "Technology scouting", s: "The right technology and supplier for your problem.", to: "/technology-scouting" }, { t: "Lower fixed costs", s: "Energy, software and supplies bought for less.", to: "/buy-sell" }, { t: "Free company check", s: "Your level and three priorities in two minutes.", to: "/checkup" }] },
  ],
  sol: [
    { g: "AI transformation", items: [{ t: "The path, L0 to L5", s: "From the first check to a company that represents itself.", to: "/transformation" }, { t: "By business area", s: "One whole area at a time.", to: "/services" }, { t: "All services", s: "Every service on its own page.", to: "/market" }] },
    { g: "By goal", items: [{ t: "More customers and sales", s: "Win, onboard, renew, sell more.", to: "/services#lifecycle" }, { t: "Customer service and faster quotes", s: "Requests answered, booked and followed up.", to: "/services#a-service" }, { t: "Money, deadlines and compliance", s: "Invoices, incentives, documents, fines avoided.", to: "/services#a-finance" }, { t: "Operations and management", s: "Orders to delivery; the whole company in view.", to: "/services#a-operations" }] },
    { g: "How to start", items: [{ t: "One service", s: "For one clear problem.", to: "/services" }, { t: "Package", s: "Several services joined, by level or by trade.", to: "/packages" }, { t: "Dedicated solution", s: "When nothing ready-made fits.", to: "/dedicated" }, { t: "Consulting", s: "When you do not know where to start yet.", to: "/consulting" }] },
  ],
  ind: { g: "Industries", all: { t: "All industries", s: "Pick your trade, then your country.", to: "/industries" }, explore: { t: "Explore every trade", s: "The full list, by sector.", to: "/explore" }, soon: "Coming", live: "Live" },
  util: { insights: "Insights", future: "Future research", about: "About", investors: "Investors", partners: "Partners", signIn: "Sign in", signUp: "Sign up", dashboard: "My dashboard", client: "Client login", partner: "Partner login" },
  sound: "Sound", check: "Free company check", menu: "Menu",
};

const it: Nav3DCopy = {
  products: "Prodotti", solutions: "Soluzioni", industries: "Settori",
  intro: { products: ["Prodotti", "Cosa offriamo, per nome."], solutions: ["Soluzioni", "Il percorso da L0 a L5, l'obiettivo da cui parti e come iniziare."], industries: ["Settori", "Il tuo mestiere, con le sue parole."] },
  prod: [
    { g: "Persona", items: [{ t: "La Persona della tua azienda", s: "Il tuo gemello digitale: offerta, prezzi, limiti, documenti.", to: "/persona" }, { t: "Crea la tua Persona, gratis", s: "La prima versione in pochi minuti.", to: "/persona/start" }, { t: "Persona Marketplace", s: "Dove i gemelli delle aziende si incontrano e preparano accordi.", to: "/persona/marketplace" }] },
    { g: "Marketplace", items: [{ t: "Richieste e offerte", s: "Acquirenti e fornitori si iscrivono una volta, abbinati ogni giorno.", to: "/marketplace#listings" }, { t: "Aziende e agenti", s: "Le Persona e gli agenti AI dei clienti cercano per te.", to: "/marketplace#how" }, { t: "Pagine aziendali", s: "La pagina pubblica di ogni azienda, pronta da rivendicare.", to: "/explore" }] },
    { g: "Ricerca clienti", items: [{ t: "Recupera i preventivi senza risposta", s: "Vecchi preventivi e clienti, ricontattati in due settimane.", to: "/customer-finding" }, { t: "Trova nuovi acquirenti", s: "Incontri con nuovi acquirenti, anche all'estero.", to: "/customer-finding#new" }] },
    { g: "Comprare meglio", items: [{ t: "Technology scouting", s: "La tecnologia e il fornitore giusti per il tuo problema.", to: "/technology-scouting" }, { t: "Costi fissi più bassi", s: "Energia, software e forniture a meno.", to: "/buy-sell" }, { t: "Check aziendale gratuito", s: "Il tuo livello e tre priorità in due minuti.", to: "/checkup" }] },
  ],
  sol: [
    { g: "Trasformazione AI", items: [{ t: "Il percorso, da L0 a L5", s: "Dal primo check a un'azienda che si rappresenta da sola.", to: "/transformation" }, { t: "Per area aziendale", s: "Un'area intera alla volta.", to: "/services" }, { t: "Tutti i servizi", s: "Ogni servizio con la sua pagina.", to: "/market" }] },
    { g: "Per obiettivo", items: [{ t: "Più clienti e vendite", s: "Acquisire, avviare, rinnovare, vendere di più.", to: "/services#lifecycle" }, { t: "Servizio clienti e preventivi rapidi", s: "Richieste risposte, prenotate e seguite.", to: "/services#a-service" }, { t: "Soldi, scadenze e conformità", s: "Fatture, incentivi, documenti, sanzioni evitate.", to: "/services#a-finance" }, { t: "Operazioni e gestione", s: "Dall'ordine alla consegna; tutta l'azienda sotto controllo.", to: "/services#a-operations" }] },
    { g: "Come iniziare", items: [{ t: "Un servizio", s: "Per un problema chiaro.", to: "/services" }, { t: "Pacchetto", s: "Più servizi insieme, per livello o per settore.", to: "/packages" }, { t: "Soluzione dedicata", s: "Quando niente di pronto va bene.", to: "/dedicated" }, { t: "Consulenza", s: "Quando non sai ancora da dove partire.", to: "/consulting" }] },
  ],
  ind: { g: "Settori", all: { t: "Tutti i settori", s: "Scegli il tuo mestiere, poi il paese.", to: "/industries" }, explore: { t: "Esplora tutti i mestieri", s: "L'elenco completo, per comparto.", to: "/explore" }, soon: "In arrivo", live: "Attivo" },
  util: { insights: "Approfondimenti", future: "Ricerca sul futuro", about: "Chi siamo", investors: "Investitori", partners: "Partner", signIn: "Accedi", signUp: "Registrati", dashboard: "La mia area", client: "Area clienti", partner: "Area partner" },
  sound: "Suono", check: "Check aziendale gratuito", menu: "Menu",
};

const de: Nav3DCopy = {
  products: "Produkte", solutions: "Lösungen", industries: "Branchen",
  intro: { products: ["Produkte", "Was wir anbieten, beim Namen genannt."], solutions: ["Lösungen", "Der Weg von L0 bis L5, Ihr Ziel als Startpunkt und wie Sie beginnen."], industries: ["Branchen", "Ihr Handwerk, in seinen eigenen Worten."] },
  prod: [
    { g: "Persona", items: [{ t: "Die Persona Ihres Unternehmens", s: "Ihr digitaler Zwilling: Angebot, Preise, Grenzen, Dokumente.", to: "/persona" }, { t: "Persona kostenlos starten", s: "Die erste Version in wenigen Minuten.", to: "/persona/start" }, { t: "Persona-Marktplatz", s: "Wo sich die Zwillinge von Unternehmen treffen und Geschäfte vorbereiten.", to: "/persona/marketplace" }] },
    { g: "Marktplatz", items: [{ t: "Bedarf und Angebote", s: "Käufer und Lieferanten tragen sich einmal ein, täglich abgeglichen.", to: "/marketplace#listings" }, { t: "Unternehmen und Agenten", s: "Personas und KI-Agenten der Käufer suchen für Sie.", to: "/marketplace#how" }, { t: "Unternehmensseiten", s: "Die öffentliche Seite jedes Unternehmens, bereit zum Übernehmen.", to: "/explore" }] },
    { g: "Kundengewinnung", items: [{ t: "Unbeantwortete Angebote zurückholen", s: "Alte Angebote und Kunden, in zwei Wochen erneut kontaktiert.", to: "/customer-finding" }, { t: "Neue Käufer finden", s: "Termine mit neuen Käufern, auch im Ausland.", to: "/customer-finding#new" }] },
    { g: "Besser einkaufen", items: [{ t: "Technology Scouting", s: "Die richtige Technologie und der richtige Lieferant für Ihr Problem.", to: "/technology-scouting" }, { t: "Niedrigere Fixkosten", s: "Energie, Software und Material günstiger eingekauft.", to: "/buy-sell" }, { t: "Kostenloser Unternehmens-Check", s: "Ihre Stufe und drei Prioritäten in zwei Minuten.", to: "/checkup" }] },
  ],
  sol: [
    { g: "KI-Transformation", items: [{ t: "Der Weg, L0 bis L5", s: "Vom ersten Check bis zum Unternehmen, das sich selbst vertritt.", to: "/transformation" }, { t: "Nach Unternehmensbereich", s: "Ein ganzer Bereich nach dem anderen.", to: "/services" }, { t: "Alle Leistungen", s: "Jede Leistung auf ihrer eigenen Seite.", to: "/market" }] },
    { g: "Nach Ziel", items: [{ t: "Mehr Kunden und Umsatz", s: "Gewinnen, starten, verlängern, mehr verkaufen.", to: "/services#lifecycle" }, { t: "Kundenservice und schnellere Angebote", s: "Anfragen beantwortet, gebucht und nachverfolgt.", to: "/services#a-service" }, { t: "Geld, Fristen und Compliance", s: "Rechnungen, Förderungen, Dokumente, vermiedene Bußgelder.", to: "/services#a-finance" }, { t: "Betrieb und Führung", s: "Vom Auftrag bis zur Lieferung; das ganze Unternehmen im Blick.", to: "/services#a-operations" }] },
    { g: "So starten Sie", items: [{ t: "Eine Leistung", s: "Für ein klares Problem.", to: "/services" }, { t: "Paket", s: "Mehrere Leistungen zusammen, nach Stufe oder Branche.", to: "/packages" }, { t: "Individuelle Lösung", s: "Wenn nichts Fertiges passt.", to: "/dedicated" }, { t: "Beratung", s: "Wenn Sie noch nicht wissen, wo Sie anfangen sollen.", to: "/consulting" }] },
  ],
  ind: { g: "Branchen", all: { t: "Alle Branchen", s: "Erst Ihr Handwerk, dann Ihr Land.", to: "/industries" }, explore: { t: "Alle Gewerke entdecken", s: "Die vollständige Liste, nach Sektor.", to: "/explore" }, soon: "Demnächst", live: "Live" },
  util: { insights: "Insights", future: "Zukunftsforschung", about: "Über uns", investors: "Investoren", partners: "Partner", signIn: "Anmelden", signUp: "Registrieren", dashboard: "Mein Bereich", client: "Kunden-Login", partner: "Partner-Login" },
  sound: "Ton", check: "Kostenloser Unternehmens-Check", menu: "Menü",
};

const fa: Nav3DCopy = {
  products: "محصولات", solutions: "راه‌حل‌ها", industries: "صنایع",
  intro: { products: ["محصولات", "آنچه ارائه می‌دهیم، با نام."], solutions: ["راه‌حل‌ها", "مسیر L0 تا L5، هدفی که از آن شروع می‌کنید و راه شروع."], industries: ["صنایع", "صنف شما، با زبان خودش."] },
  prod: [
    { g: "Persona", items: [{ t: "Persona شرکت شما", s: "همزاد دیجیتال شما: پیشنهاد، قیمت‌ها، حدود، مدارک.", to: "/persona" }, { t: "ساخت رایگان Persona", s: "نسخهٔ اول در چند دقیقه.", to: "/persona/start" }, { t: "بازارچهٔ Persona", s: "جایی که همزادهای شرکت‌ها همدیگر را می‌بینند و معامله آماده می‌کنند.", to: "/persona/marketplace" }] },
    { g: "بازارچه", items: [{ t: "نیازها و پیشنهادها", s: "خریدار و تأمین‌کننده یک بار ثبت می‌کنند، هر روز جفت می‌شوند.", to: "/marketplace#listings" }, { t: "شرکت‌ها و عامل‌ها", s: "Personaها و عامل‌های هوش مصنوعی خریداران برای شما می‌گردند.", to: "/marketplace#how" }, { t: "صفحه‌های شرکت‌ها", s: "صفحهٔ عمومی هر شرکت، آمادهٔ تحویل گرفتن.", to: "/explore" }] },
    { g: "مشتری‌یابی", items: [{ t: "برگرداندن پیش‌فاکتورهای بی‌جواب", s: "پیش‌فاکتورها و مشتری‌های قدیمی، در دو هفته دوباره تماس.", to: "/customer-finding" }, { t: "یافتن خریدار تازه", s: "جلسه با خریداران تازه، خارج از کشور هم.", to: "/customer-finding#new" }] },
    { g: "خرید بهتر", items: [{ t: "Technology scouting", s: "فناوری و تأمین‌کنندهٔ درست برای مشکل شما.", to: "/technology-scouting" }, { t: "هزینهٔ ثابت کمتر", s: "انرژی، نرم‌افزار و ملزومات ارزان‌تر.", to: "/buy-sell" }, { t: "چک رایگان شرکت", s: "سطح شما و سه اولویت در دو دقیقه.", to: "/checkup" }] },
  ],
  sol: [
    { g: "تحول AI", items: [{ t: "مسیر L0 تا L5", s: "از اولین چک تا شرکتی که خودش را نمایندگی می‌کند.", to: "/transformation" }, { t: "بر اساس حوزهٔ کار", s: "هر بار یک حوزهٔ کامل.", to: "/services" }, { t: "همهٔ خدمات", s: "هر خدمت در صفحهٔ خودش.", to: "/market" }] },
    { g: "بر اساس هدف", items: [{ t: "مشتری و فروش بیشتر", s: "جذب، شروع، تمدید، فروش بیشتر.", to: "/services#lifecycle" }, { t: "خدمات مشتری و پیش‌فاکتور سریع", s: "درخواست‌ها پاسخ داده، رزرو و پیگیری می‌شوند.", to: "/services#a-service" }, { t: "پول، مهلت‌ها و انطباق", s: "فاکتورها، مشوق‌ها، مدارک، جریمه‌های دوری‌شده.", to: "/services#a-finance" }, { t: "عملیات و مدیریت", s: "از سفارش تا تحویل؛ کل شرکت جلوی چشم.", to: "/services#a-operations" }] },
    { g: "راه شروع", items: [{ t: "یک خدمت", s: "برای یک مشکل روشن.", to: "/services" }, { t: "بسته", s: "چند خدمت با هم، بر اساس سطح یا صنف.", to: "/packages" }, { t: "راه‌حل اختصاصی", s: "وقتی هیچ چیز آماده‌ای جور نیست.", to: "/dedicated" }, { t: "مشاوره", s: "وقتی هنوز نمی‌دانید از کجا شروع کنید.", to: "/consulting" }] },
  ],
  ind: { g: "صنایع", all: { t: "همهٔ صنایع", s: "اول صنف، بعد کشور.", to: "/industries" }, explore: { t: "کاوش همهٔ صنف‌ها", s: "فهرست کامل، بر اساس بخش.", to: "/explore" }, soon: "به‌زودی", live: "فعال" },
  util: { insights: "تحلیل‌ها", future: "آینده‌پژوهی", about: "دربارهٔ ما", investors: "سرمایه‌گذاران", partners: "همکاران", signIn: "ورود", signUp: "ثبت‌نام", dashboard: "داشبورد من", client: "ورود مشتریان", partner: "ورود همکاران" },
  sound: "صدا", check: "چک رایگان شرکت", menu: "منو",
};

const BY: Record<string, Nav3DCopy> = { en, it, de, fa };
export function nav3dCopy(locale: string): Nav3DCopy {
  return BY[locale.split("-")[0]] ?? en;
}
