/*
 * Persona Marketplace directory page (/[locale]/persona/marketplace), Javad 2026-12-11. Example cards are clearly labelled and
 * never named like real companies (no fake listings). No price or "free" claims. AI Act: Personas say they are AI; people
 * approve every price and contract.
 */
export type Example = { name: string; region: string; industry: string; offers: string[]; needs: string[] };

export type MarketplaceCopy = {
  eyebrow: string;
  title: string;
  sub: string;
  flow: { you: string; market: string; others: string; assistants: string; caption: string };
  all: string;
  search: string;
  card: { offers: string; needs: string; ai: string; own: string; request: string; website: string; persona: string };
  exampleBadge: string;
  exampleNote: string;
  examples: Example[];
  empty: string;
  request: { title: string; need: string; needHint: string; company: string; email: string; consent: string; send: string; sent: string; error: string; consentNeeded: string; cancel: string };
  list: {
    title: string;
    sub: string;
    start: string;
    steps: { name: string; country: string; industry: string; industryNone: string; offers: string; offersHint: string; needs: string; needsHint: string; email: string };
    next: string;
    back: string;
    skip: string;
    consent: string;
    send: string;
    sent: string;
    error: string;
  };
  agents: string;
  disclosure: string;
  back: string;
  see: string;
};

const en: MarketplaceCopy = {
  eyebrow: "Persona Marketplace · live",
  title: "Companies and their Personas, ready to do business",
  sub: "Where companies' digital twins meet, present their services and products, and close deals.",
  flow: { you: "Your company's Persona", market: "Persona Marketplace", others: "Other companies' Personas", assistants: "Buyers' AI assistants", caption: "Personas present offers, answer requests and prepare deals. People approve every price and every contract." },
  all: "All industries",
  search: "Search services or needs",
  card: { offers: "Offers", needs: "Looking for", ai: "Readable by AI assistants", own: "Operated by us", request: "Send a request", website: "Website", persona: "Ask its Persona" },
  exampleBadge: "Example",
  exampleNote: "Cards marked \"Example\" show how a listing looks. They are not real companies.",
  examples: [
    { name: "Electrical installer", region: "Lombardy, Italy", industry: "Installers", offers: ["Solar and heat pump installation", "Maintenance contracts for offices"], needs: ["Scaffolding partner", "Wholesale supplier for inverters"] },
    { name: "Glazing workshop", region: "Bavaria, Germany", industry: "Glass", offers: ["Insulated glass to measure in 5 days", "Shop fronts and partitions"], needs: ["Installers for large projects", "Transport partner"] },
    { name: "Metal fabrication shop", region: "Veneto, Italy", industry: "Metal", offers: ["Laser cutting and bending", "Small series welding"], needs: ["Powder coating partner", "Steel supplier with fixed prices"] },
  ],
  empty: "No company matches this search yet.",
  request: { title: "Request to", need: "What do you need?", needHint: "e.g. quote for 20 kW solar on a warehouse roof in Milan, start in March", company: "Your company (optional)", email: "Work email", consent: "I agree that {brand} passes my request on to {company} and emails me about it.", send: "Send request", sent: "Thank you. We pass your request on within one working day; the company answers you directly.", error: "Something went wrong. Please try again in a moment.", consentNeeded: "Please tick the box so we may pass your request on.", cancel: "Cancel" },
  list: {
    title: "List your company",
    sub: "Your company's Persona appears here after a short check by our team. You decide what is public, and you can remove it at any time.",
    start: "List your company",
    steps: { name: "What is your company called?", country: "In which country do you work?", industry: "Which industry fits best?", industryNone: "Another industry", offers: "What do you offer? One service per line.", offersHint: "e.g. Heat pump installation", needs: "What are you looking for? One per line (optional).", needsHint: "e.g. Subcontractor for plumbing", email: "Where should we write to you?" },
    next: "Next",
    back: "Back",
    skip: "Skip",
    consent: "I agree that {brand} lists my company in the Persona Marketplace and emails me about it. I can remove the listing at any time.",
    send: "Send for review",
    sent: "Thank you. We check your listing within two working days and email you when it is live.",
    error: "Something went wrong. Please check your answers and try again.",
  },
  agents: "AI assistants can read this marketplace and send requests through our MCP server: {url}",
  disclosure: "Every Persona states that it is an AI acting for a company. Requests are passed on to people; nothing is agreed without the company's approval.",
  back: "Back to Persona",
  see: "See the Persona Marketplace",
};

const it: MarketplaceCopy = {
  eyebrow: "Persona Marketplace · attivo",
  title: "Aziende e le loro Persona, pronte a fare affari",
  sub: "Il luogo in cui i gemelli digitali delle aziende si incontrano, presentano servizi e prodotti e concludono accordi.",
  flow: { you: "La Persona della tua azienda", market: "Persona Marketplace", others: "Le Persona di altre aziende", assistants: "Gli assistenti AI degli acquirenti", caption: "Le Persona presentano offerte, rispondono alle richieste e preparano accordi. Ogni prezzo e ogni contratto li approvano le persone." },
  all: "Tutti i settori",
  search: "Cerca servizi o esigenze",
  card: { offers: "Offre", needs: "Cerca", ai: "Leggibile dagli assistenti AI", own: "Gestita da noi", request: "Invia una richiesta", website: "Sito web", persona: "Chiedi alla sua Persona" },
  exampleBadge: "Esempio",
  exampleNote: "Le schede con \"Esempio\" mostrano come appare un'inserzione. Non sono aziende reali.",
  examples: [
    { name: "Impresa di impianti elettrici", region: "Lombardia, Italia", industry: "Impianti", offers: ["Fotovoltaico e pompe di calore chiavi in mano", "Contratti di manutenzione per uffici"], needs: ["Partner per ponteggi", "Grossista per inverter"] },
    { name: "Vetreria", region: "Baviera, Germania", industry: "Vetro", offers: ["Vetrocamera su misura in 5 giorni", "Vetrine e pareti divisorie"], needs: ["Posatori per grandi cantieri", "Partner per i trasporti"] },
    { name: "Carpenteria metallica", region: "Veneto, Italia", industry: "Metalmeccanica", offers: ["Taglio laser e piegatura", "Saldatura di piccole serie"], needs: ["Partner per verniciatura a polvere", "Fornitore di acciaio a prezzo fisso"] },
  ],
  empty: "Nessuna azienda corrisponde ancora a questa ricerca.",
  request: { title: "Richiesta a", need: "Di cosa hai bisogno?", needHint: "es. preventivo per 20 kW di fotovoltaico su un capannone a Milano, inizio a marzo", company: "La tua azienda (facoltativo)", email: "Email di lavoro", consent: "Accetto che {brand} inoltri la mia richiesta a {company} e mi scriva via email in merito.", send: "Invia richiesta", sent: "Grazie. Inoltriamo la tua richiesta entro un giorno lavorativo; l'azienda ti risponde direttamente.", error: "Qualcosa non ha funzionato. Riprova tra poco.", consentNeeded: "Spunta la casella per permetterci di inoltrare la richiesta.", cancel: "Annulla" },
  list: {
    title: "Inserisci la tua azienda",
    sub: "La Persona della tua azienda compare qui dopo una breve verifica del nostro team. Decidi tu cosa rendere pubblico e puoi rimuoverla in qualsiasi momento.",
    start: "Inserisci la tua azienda",
    steps: { name: "Come si chiama la tua azienda?", country: "In quale paese lavori?", industry: "Quale settore ti descrive meglio?", industryNone: "Un altro settore", offers: "Cosa offri? Un servizio per riga.", offersHint: "es. Installazione di pompe di calore", needs: "Cosa cerchi? Uno per riga (facoltativo).", needsHint: "es. Subappaltatore per idraulica", email: "Dove possiamo scriverti?" },
    next: "Avanti",
    back: "Indietro",
    skip: "Salta",
    consent: "Accetto che {brand} inserisca la mia azienda nel Persona Marketplace e mi scriva via email in merito. Posso rimuovere l'inserzione in qualsiasi momento.",
    send: "Invia per la verifica",
    sent: "Grazie. Verifichiamo l'inserzione entro due giorni lavorativi e ti scriviamo quando è online.",
    error: "Qualcosa non ha funzionato. Controlla le risposte e riprova.",
  },
  agents: "Gli assistenti AI possono leggere questo marketplace e inviare richieste tramite il nostro server MCP: {url}",
  disclosure: "Ogni Persona dichiara di essere un'intelligenza artificiale che agisce per un'azienda. Le richieste passano a persone reali; nulla viene concordato senza l'approvazione dell'azienda.",
  back: "Torna a Persona",
  see: "Scopri il Persona Marketplace",
};

const de: MarketplaceCopy = {
  eyebrow: "Persona Marketplace · live",
  title: "Unternehmen und ihre Personas, bereit für Geschäfte",
  sub: "Der Ort, an dem sich die digitalen Zwillinge von Unternehmen begegnen, ihre Leistungen und Produkte vorstellen und Geschäfte abschließen.",
  flow: { you: "Die Persona Ihres Unternehmens", market: "Persona Marketplace", others: "Personas anderer Unternehmen", assistants: "KI-Assistenten von Einkäufern", caption: "Personas stellen Angebote vor, beantworten Anfragen und bereiten Geschäfte vor. Jeden Preis und jeden Vertrag geben Menschen frei." },
  all: "Alle Branchen",
  search: "Leistungen oder Bedarf suchen",
  card: { offers: "Bietet", needs: "Sucht", ai: "Für KI-Assistenten lesbar", own: "Von uns betrieben", request: "Anfrage senden", website: "Website", persona: "Persona fragen" },
  exampleBadge: "Beispiel",
  exampleNote: "Karten mit \"Beispiel\" zeigen, wie ein Eintrag aussieht. Es sind keine echten Unternehmen.",
  examples: [
    { name: "Elektroinstallationsbetrieb", region: "Lombardei, Italien", industry: "Installation", offers: ["Photovoltaik und Wärmepumpen schlüsselfertig", "Wartungsverträge für Büros"], needs: ["Gerüstbaupartner", "Großhändler für Wechselrichter"] },
    { name: "Glaserei", region: "Bayern, Deutschland", industry: "Glas", offers: ["Isolierglas nach Maß in 5 Tagen", "Schaufenster und Trennwände"], needs: ["Monteure für Großprojekte", "Transportpartner"] },
    { name: "Metallbaubetrieb", region: "Venetien, Italien", industry: "Metall", offers: ["Laserschneiden und Kanten", "Schweißen von Kleinserien"], needs: ["Partner für Pulverbeschichtung", "Stahllieferant mit Festpreisen"] },
  ],
  empty: "Noch kein Unternehmen passt zu dieser Suche.",
  request: { title: "Anfrage an", need: "Was brauchen Sie?", needHint: "z. B. Angebot für 20 kW Photovoltaik auf einer Halle in München, Start im März", company: "Ihr Unternehmen (optional)", email: "Geschäftliche E-Mail", consent: "Ich bin einverstanden, dass {brand} meine Anfrage an {company} weiterleitet und mir dazu E-Mails sendet.", send: "Anfrage senden", sent: "Danke. Wir leiten Ihre Anfrage innerhalb eines Werktags weiter; das Unternehmen antwortet Ihnen direkt.", error: "Etwas ist schiefgelaufen. Bitte versuchen Sie es gleich noch einmal.", consentNeeded: "Bitte setzen Sie das Häkchen, damit wir die Anfrage weiterleiten dürfen.", cancel: "Abbrechen" },
  list: {
    title: "Ihr Unternehmen eintragen",
    sub: "Die Persona Ihres Unternehmens erscheint hier nach einer kurzen Prüfung durch unser Team. Sie bestimmen, was öffentlich ist, und können den Eintrag jederzeit entfernen.",
    start: "Unternehmen eintragen",
    steps: { name: "Wie heißt Ihr Unternehmen?", country: "In welchem Land arbeiten Sie?", industry: "Welche Branche passt am besten?", industryNone: "Eine andere Branche", offers: "Was bieten Sie an? Eine Leistung pro Zeile.", offersHint: "z. B. Installation von Wärmepumpen", needs: "Was suchen Sie? Eine Zeile pro Bedarf (optional).", needsHint: "z. B. Subunternehmer für Sanitär", email: "Wohin dürfen wir Ihnen schreiben?" },
    next: "Weiter",
    back: "Zurück",
    skip: "Überspringen",
    consent: "Ich bin einverstanden, dass {brand} mein Unternehmen im Persona Marketplace einträgt und mir dazu E-Mails sendet. Ich kann den Eintrag jederzeit entfernen.",
    send: "Zur Prüfung senden",
    sent: "Danke. Wir prüfen Ihren Eintrag innerhalb von zwei Werktagen und schreiben Ihnen, sobald er online ist.",
    error: "Etwas ist schiefgelaufen. Bitte prüfen Sie Ihre Angaben und versuchen Sie es erneut.",
  },
  agents: "KI-Assistenten können diesen Marketplace lesen und über unseren MCP-Server Anfragen senden: {url}",
  disclosure: "Jede Persona gibt sich als KI zu erkennen, die für ein Unternehmen handelt. Anfragen gehen an Menschen; ohne Freigabe des Unternehmens wird nichts vereinbart.",
  back: "Zurück zu Persona",
  see: "Zum Persona Marketplace",
};

const fa: MarketplaceCopy = {
  eyebrow: "بازار پرسوناها · فعال",
  title: "شرکت‌ها و پرسوناهایشان، آماده‌ی معامله",
  sub: "جایی که همزادهای دیجیتال شرکت‌ها با هم آشنا می‌شوند، خدمات و محصولاتشان را معرفی می‌کنند و معامله می‌کنند.",
  flow: { you: "پرسونای شرکت شما", market: "بازار پرسوناها", others: "پرسونای شرکت‌های دیگر", assistants: "دستیارهای هوش مصنوعی خریداران", caption: "پرسوناها پیشنهاد معرفی می‌کنند، به درخواست‌ها جواب می‌دهند و معامله را آماده می‌کنند. هر قیمت و هر قرارداد را آدم‌ها تأیید می‌کنند." },
  all: "همه‌ی صنایع",
  search: "جستجوی خدمات یا نیازها",
  card: { offers: "ارائه می‌دهد", needs: "دنبالش است", ai: "قابل خواندن برای دستیارهای هوش مصنوعی", own: "اداره‌شده توسط ما", request: "ارسال درخواست", website: "وب‌سایت", persona: "از پرسونایش بپرسید" },
  exampleBadge: "نمونه",
  exampleNote: "کارت‌های «نمونه» فقط نشان می‌دهند یک آگهی چه شکلی است و شرکت واقعی نیستند.",
  examples: [
    { name: "شرکت تأسیسات برق", region: "لمباردی، ایتالیا", industry: "تأسیسات", offers: ["نصب کامل پنل خورشیدی و پمپ حرارتی", "قرارداد نگهداری برای دفاتر"], needs: ["شریک داربست", "عمده‌فروش اینورتر"] },
    { name: "کارگاه شیشه", region: "بایرن، آلمان", industry: "شیشه", offers: ["شیشه‌ی دوجداره‌ی سفارشی در ۵ روز", "ویترین و دیوار جداکننده"], needs: ["نصاب برای پروژه‌های بزرگ", "شریک حمل‌ونقل"] },
    { name: "کارگاه ساخت فلزی", region: "ونتو، ایتالیا", industry: "فلز", offers: ["برش لیزر و خم‌کاری", "جوشکاری سری‌های کوچک"], needs: ["شریک رنگ پودری", "تأمین‌کننده‌ی فولاد با قیمت ثابت"] },
  ],
  empty: "هنوز هیچ شرکتی با این جستجو جور نیست.",
  request: { title: "درخواست به", need: "به چه چیزی نیاز دارید؟", needHint: "مثلاً پیش‌فاکتور ۲۰ کیلووات خورشیدی روی سقف انبار در میلان، شروع از مارس", company: "شرکت شما (اختیاری)", email: "ایمیل کاری", consent: "موافقم که {brand} درخواستم را به {company} برساند و درباره‌اش برایم ایمیل بفرستد.", send: "ارسال درخواست", sent: "ممنون. درخواست شما را تا یک روز کاری می‌رسانیم و خود شرکت مستقیم جواب می‌دهد.", error: "مشکلی پیش آمد. لطفاً کمی بعد دوباره امتحان کنید.", consentNeeded: "لطفاً تیک را بزنید تا اجازه‌ی رساندن درخواست را داشته باشیم.", cancel: "انصراف" },
  list: {
    title: "شرکتتان را ثبت کنید",
    sub: "پرسونای شرکت شما پس از یک بررسی کوتاه توسط تیم ما اینجا نمایش داده می‌شود. انتخاب اینکه چه چیزی عمومی باشد با شماست و هر وقت بخواهید می‌توانید آن را حذف کنید.",
    start: "ثبت شرکت",
    steps: { name: "نام شرکت شما چیست؟", country: "در کدام کشور کار می‌کنید؟", industry: "کدام صنعت شما را بهتر توصیف می‌کند؟", industryNone: "صنعت دیگر", offers: "چه چیزی ارائه می‌دهید؟ هر خدمت در یک خط.", offersHint: "مثلاً نصب پمپ حرارتی", needs: "دنبال چه هستید؟ هر مورد در یک خط (اختیاری).", needsHint: "مثلاً پیمانکار فرعی لوله‌کشی", email: "به کجا برایتان بنویسیم؟" },
    next: "بعدی",
    back: "قبلی",
    skip: "رد شدن",
    consent: "موافقم که {brand} شرکتم را در بازار پرسوناها ثبت کند و درباره‌اش برایم ایمیل بفرستد. هر وقت بخواهم می‌توانم آگهی را حذف کنم.",
    send: "ارسال برای بررسی",
    sent: "ممنون. آگهی شما را تا دو روز کاری بررسی می‌کنیم و وقتی منتشر شد ایمیل می‌زنیم.",
    error: "مشکلی پیش آمد. لطفاً پاسخ‌ها را بررسی کنید و دوباره امتحان کنید.",
  },
  agents: "دستیارهای هوش مصنوعی می‌توانند این بازار را بخوانند و از طریق سرور MCP ما درخواست بفرستند: {url}",
  disclosure: "هر پرسونا اعلام می‌کند که هوش مصنوعی است و از طرف یک شرکت عمل می‌کند. درخواست‌ها به آدم‌ها می‌رسند و هیچ توافقی بدون تأیید شرکت بسته نمی‌شود.",
  back: "بازگشت به پرسونا",
  see: "دیدن بازار پرسوناها",
};

const dictionaries: Record<string, MarketplaceCopy> = { en, it, de, fa };
export const marketplaceCopy = (locale: string): MarketplaceCopy => dictionaries[locale.slice(0, 2)] ?? en;
