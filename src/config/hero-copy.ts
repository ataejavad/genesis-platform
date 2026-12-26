import { LOCALES, isLocale } from "./locales";

/*
 * Customer-finding section on the home page (Javad 2026-12-26, third version): the hero stays Persona, the supply and
 * demand chat follows it, and then this section sells the first service, two-step customer finding (1. win back the
 * client's own open quotes and quiet customers, 2. new buyers + meetings). Its box is the free buyer preview:
 * website → who buys → where → real companies with the reason and source (src/server/buyer-preview.ts).
 * Rules: results wording, no "AI/agent/tokens", no price (not confirmed), no country named in the copy.
 */

export type HeroCopy = {
  /** the first screen: headline beside the one chat box (Javad 2026-12-26, third version) */
  hero: { kicker: string; title: [string, string]; lead: string };
  /** the front desk chat: four doors in one box (demand and supply come from exchange-copy) */
  desk: { hello: string; back: string; buyers: { t: string; d: string }; check: { t: string; d: string }; checkHint: string };
  /** the customer-finding section's button that opens "find buyers" in the chat */
  cta: string;
  kicker: string;
  title: [string, string];
  lead: string;
  box: {
    site: string;
    go: string;
    marks: string[];
    whoQ: string;
    whoHint: string;
    whereQ: string;
    whereHint: string;
    find: string;
    back: string;
    loading: string;
    badSite: string;
    badWhere: string;
    found: string;
    none: string;
    busy: string;
    reason: string;
    source: string;
    website: string;
    saveTitle: string;
    saveSub: string;
    email: string;
    consent: string;
    save: string;
    saved: string;
    book: string;
    error: string;
    /** email line when no list could be made automatically (our team sends it by hand) */
    handList: string;
  };
  person: string;
  personCta: string;
  trust: string[];
  steps: { n: string; t: string; d: string }[];
  stepsTitle: string;
  /** subject line of the email that carries the list (what the double opt-in mail says it is for) */
  listWhat: string;
};

const en: HeroCopy = {
  hero: { kicker: "Buyers and suppliers for B2B companies", title: ["Tell us what you need or what you sell.", "We find the other side."], lead: "Suppliers for your needs, buyers for your products and a free check of your company, in one conversation. Real companies, checked by a person." },
  desk: { hello: "What would you like to do? Pick one, or type it below.", back: "All options", buyers: { t: "Find buyers", d: "Real companies that may buy from you" }, check: { t: "Free company check", d: "Company name or VAT number" }, checkHint: "Enter your company name or VAT number. You see the first findings at once, free." },
  cta: "Find my buyers",
  kicker: "Customer finding",
  title: ["Win back the orders you already earned.", "Then meet new buyers."],
  lead: "We follow up your unanswered quotes and quiet customers first. Then we find companies that buy what you sell and book the meetings in your calendar.",
  box: {
    site: "Your website, e.g. yourcompany.com",
    go: "Show my possible buyers",
    marks: ["Free", "No sign-up", "Real companies with the reason and source"],
    whoQ: "Who buys from you?",
    whoHint: "e.g. machine builders, hotels, wholesalers",
    whereQ: "Where should they be?",
    whereHint: "e.g. Germany, or Bavaria, Germany",
    find: "Find my buyers",
    back: "Back",
    loading: "Searching public sources for companies that buy what you sell…",
    badSite: "Please enter your company website, e.g. yourcompany.com",
    badWhere: "Please name a country, e.g. Germany or France.",
    found: "{n} possible buyers for {site}",
    none: "We found no clear match with these words. Try a broader buyer type, or let our team search for you.",
    busy: "Today's free searches are used up. Leave your email and our team sends you the list.",
    reason: "Why",
    source: "Source",
    website: "Website",
    saveTitle: "Get the full list and the first message for each buyer",
    saveSub: "We email you this list now with a link to pick a free 20-minute call. On the call we show you the whole list and how we would contact each one.",
    email: "Work email",
    consent: "I agree that {brand} saves my request and emails me this list and offers for my company. I can unsubscribe with one click.",
    save: "Send me the list",
    saved: "Done. The list is on its way to your inbox. Prefer to pick a time now?",
    book: "Pick a time for a 20-minute call",
    error: "Something went wrong. Please try again in a moment.",
    handList: "Our team is putting your list together by hand and sends it within one working day.",
  },
  person: "Prefer a person?",
  personCta: "Talk to our team",
  trust: ["You approve every message before it goes out", "A person checks every list", "Data stays in the EU", "One fixed contact in your language"],
  stepsTitle: "How customer finding works",
  steps: [
    { n: "01", t: "Your open quotes", d: "We follow up every quote that got no answer and every customer who stopped ordering." },
    { n: "02", t: "New buyers found", d: "Companies that buy what you make, each with the reason we picked it and the source." },
    { n: "03", t: "Meetings in your calendar", d: "You only talk to buyers who said yes. One page each month shows what came in." },
  ],
  listWhat: "your list of possible buyers",
};

const it: HeroCopy = {
  hero: { kicker: "Acquirenti e fornitori per aziende B2B", title: ["Diteci cosa vi serve o cosa vendete.", "Troviamo noi la controparte."], lead: "Fornitori per le vostre necessità, acquirenti per i vostri prodotti e un check gratuito della vostra azienda, in un'unica conversazione. Aziende reali, verificate da una persona." },
  desk: { hello: "Cosa volete fare? Sceglietene una, o scrivetelo qui sotto.", back: "Tutte le opzioni", buyers: { t: "Trova acquirenti", d: "Aziende reali che potrebbero comprare da voi" }, check: { t: "Check gratuito dell'azienda", d: "Nome dell'azienda o Partita IVA" }, checkHint: "Inserite il nome dell'azienda o la Partita IVA. Vedete subito i primi risultati, gratis." },
  cta: "Trova i miei acquirenti",
  kicker: "Ricerca clienti",
  title: ["Recupera gli ordini che avevi quasi chiuso.", "Poi incontra nuovi acquirenti."],
  lead: "Prima seguiamo i tuoi preventivi senza risposta e i clienti che non ordinano più. Poi troviamo le aziende che comprano quello che vendi e fissiamo gli incontri nella tua agenda.",
  box: {
    site: "Il tuo sito, es. tuaazienda.it",
    go: "Mostra i miei possibili acquirenti",
    marks: ["Gratis", "Senza registrazione", "Aziende reali con motivo e fonte"],
    whoQ: "Chi compra da te?",
    whoHint: "es. costruttori di macchine, hotel, grossisti",
    whereQ: "Dove devono trovarsi?",
    whereHint: "es. Germania, oppure Baviera, Germania",
    find: "Trova i miei acquirenti",
    back: "Indietro",
    loading: "Cerchiamo nelle fonti pubbliche le aziende che comprano quello che vendi…",
    badSite: "Inserisci il sito della tua azienda, es. tuaazienda.it",
    badWhere: "Indica un paese, es. Germania o Francia.",
    found: "{n} possibili acquirenti per {site}",
    none: "Con queste parole non abbiamo trovato corrispondenze chiare. Prova un tipo di acquirente più ampio, o lascia cercare il nostro team.",
    busy: "Le ricerche gratuite di oggi sono finite. Lascia la tua email e il nostro team ti manda la lista.",
    reason: "Perché",
    source: "Fonte",
    website: "Sito",
    saveTitle: "Ricevi la lista completa e il primo messaggio per ogni acquirente",
    saveSub: "Ti mandiamo subito questa lista per email, con un link per scegliere una chiamata gratuita di 20 minuti. In chiamata ti mostriamo la lista intera e come contatteremmo ciascuno.",
    email: "Email di lavoro",
    consent: "Accetto che {brand} salvi la mia richiesta e mi invii questa lista e offerte per la mia azienda. Posso disiscrivermi con un clic.",
    save: "Mandami la lista",
    saved: "Fatto. La lista sta arrivando nella tua casella. Preferisci scegliere subito un orario?",
    book: "Scegli l'orario per una chiamata di 20 minuti",
    error: "Qualcosa non ha funzionato. Riprova tra un momento.",
    handList: "Il nostro team sta preparando la lista a mano e te la manda entro un giorno lavorativo.",
  },
  person: "Preferisci una persona?",
  personCta: "Parla con il nostro team",
  trust: ["Approvi ogni messaggio prima dell'invio", "Una persona controlla ogni lista", "Dati nell'UE", "Un referente fisso nella tua lingua"],
  stepsTitle: "Come funziona la ricerca clienti",
  steps: [
    { n: "01", t: "I tuoi preventivi aperti", d: "Seguiamo ogni preventivo rimasto senza risposta e ogni cliente che ha smesso di ordinare." },
    { n: "02", t: "Nuovi acquirenti trovati", d: "Aziende che comprano quello che produci, ognuna con il motivo della scelta e la fonte." },
    { n: "03", t: "Incontri nella tua agenda", d: "Parli solo con chi ha detto sì. Ogni mese una pagina mostra cosa è arrivato." },
  ],
  listWhat: "la tua lista di possibili acquirenti",
};

const de: HeroCopy = {
  hero: { kicker: "Käufer und Lieferanten für B2B-Unternehmen", title: ["Sagen Sie uns, was Sie brauchen oder verkaufen.", "Wir finden die Gegenseite."], lead: "Lieferanten für Ihren Bedarf, Käufer für Ihre Produkte und ein kostenloser Check Ihres Unternehmens, in einem Gespräch. Echte Unternehmen, von einem Menschen geprüft." },
  desk: { hello: "Was möchten Sie tun? Wählen Sie eine Option oder schreiben Sie unten.", back: "Alle Optionen", buyers: { t: "Käufer finden", d: "Echte Unternehmen, die bei Ihnen kaufen könnten" }, check: { t: "Kostenloser Unternehmens-Check", d: "Firmenname oder USt-IdNr." }, checkHint: "Geben Sie Firmennamen oder USt-IdNr. ein. Die ersten Ergebnisse sehen Sie sofort, kostenlos." },
  cta: "Meine Käufer finden",
  kicker: "Kundengewinnung",
  title: ["Holen Sie sich die Aufträge zurück, die Sie fast hatten.", "Dann treffen Sie neue Käufer."],
  lead: "Zuerst fassen wir bei Ihren unbeantworteten Angeboten und stillen Kunden nach. Dann finden wir Unternehmen, die kaufen, was Sie verkaufen, und legen die Termine in Ihren Kalender.",
  box: {
    site: "Ihre Website, z. B. ihrefirma.de",
    go: "Meine möglichen Käufer zeigen",
    marks: ["Kostenlos", "Ohne Anmeldung", "Echte Unternehmen mit Grund und Quelle"],
    whoQ: "Wer kauft bei Ihnen?",
    whoHint: "z. B. Maschinenbauer, Hotels, Großhändler",
    whereQ: "Wo sollen sie sitzen?",
    whereHint: "z. B. Österreich, oder Bayern, Deutschland",
    find: "Meine Käufer finden",
    back: "Zurück",
    loading: "Wir suchen in öffentlichen Quellen nach Unternehmen, die kaufen, was Sie verkaufen…",
    badSite: "Bitte geben Sie Ihre Unternehmenswebsite ein, z. B. ihrefirma.de",
    badWhere: "Bitte nennen Sie ein Land, z. B. Österreich oder Frankreich.",
    found: "{n} mögliche Käufer für {site}",
    none: "Mit diesen Begriffen haben wir keine klaren Treffer gefunden. Versuchen Sie eine breitere Käufergruppe, oder lassen Sie unser Team suchen.",
    busy: "Die kostenlosen Suchen für heute sind aufgebraucht. Hinterlassen Sie Ihre E-Mail, und unser Team schickt Ihnen die Liste.",
    reason: "Warum",
    source: "Quelle",
    website: "Website",
    saveTitle: "Die ganze Liste und die erste Nachricht für jeden Käufer erhalten",
    saveSub: "Wir senden Ihnen diese Liste jetzt per E-Mail, mit einem Link für ein kostenloses 20-Minuten-Gespräch. Darin zeigen wir die ganze Liste und wie wir jeden ansprechen würden.",
    email: "Geschäftliche E-Mail",
    consent: "Ich bin einverstanden, dass {brand} meine Anfrage speichert und mir diese Liste und Angebote für mein Unternehmen per E-Mail sendet. Abmeldung jederzeit mit einem Klick.",
    save: "Liste senden",
    saved: "Erledigt. Die Liste ist auf dem Weg in Ihr Postfach. Lieber gleich einen Termin wählen?",
    book: "Termin für ein 20-Minuten-Gespräch wählen",
    error: "Etwas ist schiefgelaufen. Bitte versuchen Sie es gleich noch einmal.",
    handList: "Unser Team stellt Ihre Liste von Hand zusammen und sendet sie innerhalb eines Werktags.",
  },
  person: "Lieber mit einem Menschen sprechen?",
  personCta: "Mit unserem Team sprechen",
  trust: ["Sie geben jede Nachricht vor dem Versand frei", "Ein Mensch prüft jede Liste", "Daten bleiben in der EU", "Ein fester Ansprechpartner in Ihrer Sprache"],
  stepsTitle: "So funktioniert die Kundengewinnung",
  steps: [
    { n: "01", t: "Ihre offenen Angebote", d: "Wir fassen bei jedem unbeantworteten Angebot nach und bei jedem Kunden, der nicht mehr bestellt." },
    { n: "02", t: "Neue Käufer gefunden", d: "Unternehmen, die kaufen, was Sie herstellen, jeweils mit dem Grund der Auswahl und der Quelle." },
    { n: "03", t: "Termine in Ihrem Kalender", d: "Sie sprechen nur mit Käufern, die Ja gesagt haben. Jeden Monat zeigt eine Seite, was dabei herauskam." },
  ],
  listWhat: "Ihre Liste möglicher Käufer",
};

const fa: HeroCopy = {
  hero: { kicker: "خریدار و تأمین‌کننده برای شرکت‌های B2B", title: ["بگویید چه لازم دارید یا چه می‌فروشید.", "طرف مقابل را ما پیدا می‌کنیم."], lead: "تأمین‌کننده برای نیاز شما، خریدار برای محصولات شما و بررسی رایگان شرکتتان، همه در یک گفتگو. شرکت‌های واقعی، بررسی‌شده توسط یک نفر." },
  desk: { hello: "می‌خواهید چه کار کنید؟ یکی را انتخاب کنید، یا پایین بنویسید.", back: "همه گزینه‌ها", buyers: { t: "پیدا کردن خریدار", d: "شرکت‌های واقعی که ممکن است از شما بخرند" }, check: { t: "بررسی رایگان شرکت", d: "نام شرکت یا شماره مالیاتی" }, checkHint: "نام شرکت یا شماره مالیاتی را بنویسید. اولین نتیجه‌ها را همان لحظه می‌بینید، رایگان." },
  cta: "خریدارهای من را پیدا کن",
  kicker: "مشتری‌یابی",
  title: ["سفارش‌هایی را که تقریباً گرفته بودید برگردانید.", "بعد با خریدارهای تازه جلسه بگذارید."],
  lead: "اول پیش‌فاکتورهای بی‌جواب و مشتری‌های خاموش شما را پیگیری می‌کنیم. بعد شرکت‌هایی را پیدا می‌کنیم که همان چیزی را می‌خرند که شما می‌فروشید و جلسه را در تقویم شما می‌گذاریم.",
  box: {
    site: "سایت شرکت شما، مثلاً yourcompany.com",
    go: "خریدارهای احتمالی من را نشان بده",
    marks: ["رایگان", "بدون ثبت‌نام", "شرکت‌های واقعی با دلیل و منبع"],
    whoQ: "چه کسانی از شما می‌خرند؟",
    whoHint: "مثلاً سازنده‌های ماشین‌آلات، هتل‌ها، عمده‌فروش‌ها",
    whereQ: "کجا باشند؟",
    whereHint: "مثلاً آلمان، یا باواریا، آلمان",
    find: "خریدارهای من را پیدا کن",
    back: "برگشت",
    loading: "در منابع عمومی دنبال شرکت‌هایی می‌گردیم که چیزی را که می‌فروشید می‌خرند…",
    badSite: "لطفاً آدرس سایت شرکت را بنویسید، مثلاً yourcompany.com",
    badWhere: "لطفاً یک کشور بنویسید، مثلاً آلمان یا فرانسه.",
    found: "{n} خریدار احتمالی برای {site}",
    none: "با این کلمه‌ها نتیجه روشنی پیدا نشد. نوع خریدار کلی‌تری بنویسید، یا بگذارید تیم ما برایتان جستجو کند.",
    busy: "جستجوهای رایگان امروز تمام شده. ایمیل‌تان را بگذارید تا تیم ما فهرست را برایتان بفرستد.",
    reason: "چرا",
    source: "منبع",
    website: "سایت",
    saveTitle: "فهرست کامل و اولین پیام برای هر خریدار را بگیرید",
    saveSub: "همین حالا این فهرست را ایمیل می‌کنیم، با لینکی برای رزرو یک تماس رایگان ۲۰ دقیقه‌ای. در تماس، فهرست کامل و روش تماس با هر کدام را نشانتان می‌دهیم.",
    email: "ایمیل کاری",
    consent: "موافقم که {brand} درخواست من را ذخیره کند و این فهرست و پیشنهادهای مربوط به شرکتم را ایمیل کند. هر وقت بخواهم با یک کلیک لغو می‌کنم.",
    save: "فهرست را برایم بفرست",
    saved: "انجام شد. فهرست در راه صندوق ایمیل شماست. می‌خواهید همین حالا زمان تماس را انتخاب کنید؟",
    book: "انتخاب زمان تماس ۲۰ دقیقه‌ای",
    error: "مشکلی پیش آمد. لطفاً چند لحظه بعد دوباره امتحان کنید.",
    handList: "تیم ما فهرست شما را دستی آماده می‌کند و حداکثر تا یک روز کاری می‌فرستد.",
  },
  person: "ترجیح می‌دهید با یک نفر صحبت کنید؟",
  personCta: "با تیم ما صحبت کنید",
  trust: ["هر پیام قبل از ارسال با تأیید شما", "هر فهرست را یک نفر بررسی می‌کند", "داده‌ها در اتحادیه اروپا می‌مانند", "یک مسئول ثابت به زبان شما"],
  stepsTitle: "مشتری‌یابی چطور کار می‌کند",
  steps: [
    { n: "۰۱", t: "پیش‌فاکتورهای باز شما", d: "هر پیش‌فاکتوری که جواب نگرفته و هر مشتری‌ای که دیگر سفارش نمی‌دهد را پیگیری می‌کنیم." },
    { n: "۰۲", t: "خریدارهای تازه", d: "شرکت‌هایی که چیزی را که می‌سازید می‌خرند، هر کدام با دلیل انتخاب و منبع." },
    { n: "۰۳", t: "جلسه در تقویم شما", d: "فقط با خریدارهایی صحبت می‌کنید که گفته‌اند بله. هر ماه یک صفحه نشان می‌دهد چه به دست آمد." },
  ],
  listWhat: "فهرست خریدارهای احتمالی شما",
};

const ALL: Record<string, HeroCopy> = { en, it, de, fa };

export function heroCopy(locale: string): HeroCopy {
  const lang = isLocale(locale) ? LOCALES[locale].lang : locale.slice(0, 2);
  return ALL[lang] ?? en;
}
