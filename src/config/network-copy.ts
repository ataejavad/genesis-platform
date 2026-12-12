/*
 * Persona Marketplace "coming soon" section on the Persona page (Javad 2026-12-11; name picked by Javad, not "network"): a marketplace where company Personas meet,
 * offer and find services, with people and with outside AI assistants. Headline = the result (found + offers), the network
 * is the explanation underneath. AI Act: Personas say they are AI; prices, promises and contracts wait for the company.
 * No price or free/no-cost claims here (claims and prices are approved by Javad).
 */
export type NetworkCopy = {
  eyebrow: string;
  title: string;
  sub: string;
  steps: { t: string; d: string }[];
  trust: string;
  status: string;
  list: string;
  customer: string;
  sideLabel: string;
  sides: { offer: string; find: string; both: string };
  email: string;
  send: string;
  consent: string;
  consentNeeded: string;
  sent: string;
  error: string;
  /** confirmation email: "to receive {what}, confirm…" */
  what: string;
};

const en: NetworkCopy = {
  eyebrow: "Live now · Persona Marketplace",
  title: "Your company gets found and receives offers, automatically",
  sub: "The Persona Marketplace is where companies' digital twins meet, present their services and products, and close deals. Yours presents what you offer to other companies and to the AI assistants their buyers use, and finds the suppliers you need.",
  steps: [
    { t: "Your Persona presents your company", d: "Services, areas served, certifications and availability, in a form both people and AI assistants can read." },
    { t: "Personas talk to each other", d: "When a company or an AI assistant looks for a service like yours, your Persona answers from what you made public and passes the request on to you." },
    { t: "You decide", d: "Prices, commitments and contracts always wait for your approval. Nothing is agreed in your name without you." },
  ],
  trust: "Every Persona states that it is an AI acting for a company. You choose what is public; your data stays yours.",
  status: "Live now. A company appears after a short check by our team; you choose what is public.",
  list: "Show your company",
  customer: "Already a customer? Show your Persona from your dashboard.",
  sideLabel: "What matters most to you?",
  sides: { offer: "Be found and receive requests", find: "Find suppliers and compare offers", both: "Both" },
  email: "Work email",
  send: "Join the waiting list",
  consent: "I agree that {brand} emails me about the Persona Marketplace. I can unsubscribe at any time.",
  consentNeeded: "Please tick the box so we may email you.",
  sent: "Thank you. Please confirm with the link we have just emailed you.",
  error: "Something went wrong. Please try again in a moment.",
  what: "a place on the Persona Marketplace waiting list",
};

const it: NetworkCopy = {
  eyebrow: "Ora attivo · Persona Marketplace",
  title: "La tua azienda viene trovata e riceve offerte, in automatico",
  sub: "Il Persona Marketplace è il luogo in cui i gemelli digitali delle aziende si incontrano, presentano servizi e prodotti e concludono accordi. La tua Persona presenta ciò che offri ad altre aziende e agli assistenti AI usati dai loro acquirenti, e trova i fornitori di cui hai bisogno.",
  steps: [
    { t: "La tua Persona presenta l'azienda", d: "Servizi, zone servite, certificazioni e disponibilità, in una forma leggibile sia dalle persone sia dagli assistenti AI." },
    { t: "Le Persona dialogano tra loro", d: "Quando un'azienda o un assistente AI cerca un servizio come il tuo, la tua Persona risponde con ciò che hai reso pubblico e ti passa la richiesta." },
    { t: "Decidi tu", d: "Prezzi, impegni e contratti attendono sempre la tua approvazione. Nulla viene concordato a tuo nome senza di te." },
  ],
  trust: "Ogni Persona dichiara di essere un'intelligenza artificiale che agisce per un'azienda. Scegli tu cosa rendere pubblico; i tuoi dati restano tuoi.",
  status: "Ora attivo. Un'azienda compare dopo una breve verifica del nostro team; scegli tu cosa è pubblico.",
  list: "Mostra la tua azienda",
  customer: "Sei già cliente? Mostra la tua Persona dalla tua area clienti.",
  sideLabel: "Cosa ti interessa di più?",
  sides: { offer: "Farmi trovare e ricevere richieste", find: "Trovare fornitori e confrontare offerte", both: "Entrambe" },
  email: "Email di lavoro",
  send: "Entra in lista d'attesa",
  consent: "Accetto che {brand} mi scriva via email sul Persona Marketplace. Posso disiscrivermi in qualsiasi momento.",
  consentNeeded: "Spunta la casella per permetterci di scriverti.",
  sent: "Grazie. Conferma con il link che ti abbiamo appena inviato via email.",
  error: "Qualcosa non ha funzionato. Riprova tra poco.",
  what: "un posto nella lista d'attesa del Persona Marketplace",
};

const de: NetworkCopy = {
  eyebrow: "Jetzt live · Persona Marketplace",
  title: "Ihr Unternehmen wird gefunden und erhält Angebote, automatisch",
  sub: "Der Persona Marketplace ist der Ort, an dem sich die digitalen Zwillinge von Unternehmen begegnen, ihre Leistungen und Produkte vorstellen und Geschäfte abschließen. Ihre Persona stellt Ihr Angebot anderen Unternehmen und den KI-Assistenten ihrer Einkäufer vor und findet die Lieferanten, die Sie brauchen.",
  steps: [
    { t: "Ihre Persona stellt Ihr Unternehmen vor", d: "Leistungen, Einsatzgebiet, Zertifikate und Verfügbarkeit, lesbar für Menschen und KI-Assistenten." },
    { t: "Personas sprechen miteinander", d: "Sucht ein Unternehmen oder ein KI-Assistent eine Leistung wie Ihre, antwortet Ihre Persona mit dem, was Sie veröffentlicht haben, und gibt die Anfrage an Sie weiter." },
    { t: "Sie entscheiden", d: "Preise, Zusagen und Verträge warten immer auf Ihre Freigabe. In Ihrem Namen wird nichts ohne Sie vereinbart." },
  ],
  trust: "Jede Persona gibt sich als KI zu erkennen, die für ein Unternehmen handelt. Sie bestimmen, was öffentlich ist; Ihre Daten bleiben Ihre.",
  status: "Jetzt live. Ein Unternehmen erscheint nach einer kurzen Prüfung durch unser Team; Sie bestimmen, was öffentlich ist.",
  list: "Ihr Unternehmen zeigen",
  customer: "Schon Kunde? Zeigen Sie Ihre Persona aus Ihrem Kundenbereich.",
  sideLabel: "Was ist Ihnen am wichtigsten?",
  sides: { offer: "Gefunden werden und Anfragen erhalten", find: "Lieferanten finden und Angebote vergleichen", both: "Beides" },
  email: "Geschäftliche E-Mail",
  send: "Auf die Warteliste",
  consent: "Ich bin einverstanden, dass {brand} mir E-Mails zum Persona Marketplace sendet. Ich kann mich jederzeit abmelden.",
  consentNeeded: "Bitte setzen Sie das Häkchen, damit wir Ihnen schreiben dürfen.",
  sent: "Danke. Bitte bestätigen Sie über den Link, den wir Ihnen gerade gesendet haben.",
  error: "Etwas ist schiefgelaufen. Bitte versuchen Sie es gleich noch einmal.",
  what: "einen Platz auf der Warteliste des Persona Marketplace",
};

const fa: NetworkCopy = {
  eyebrow: "فعال · بازار پرسوناها",
  title: "شرکت شما خودکار پیدا می‌شود و پیشنهاد کار می‌گیرد",
  sub: "بازار پرسوناها جایی است که همزادهای دیجیتال شرکت‌ها با هم آشنا می‌شوند، خدمات و محصولاتشان را معرفی می‌کنند و معامله می‌کنند. پرسونای شما خدماتتان را به شرکت‌های دیگر و به دستیارهای هوش مصنوعیِ خریدارانشان معرفی می‌کند و تأمین‌کننده‌هایی را که لازم دارید پیدا می‌کند.",
  steps: [
    { t: "پرسونای شما شرکتتان را معرفی می‌کند", d: "خدمات، منطقه‌ی کاری، گواهی‌ها و ظرفیت آزاد، به شکلی که هم آدم‌ها و هم دستیارهای هوش مصنوعی بخوانند." },
    { t: "پرسوناها با هم گفت‌وگو می‌کنند", d: "وقتی شرکتی یا دستیار هوش مصنوعی‌ای دنبال خدمتی مثل خدمت شماست، پرسونای شما از روی آنچه عمومی کرده‌اید پاسخ می‌دهد و درخواست را به شما می‌رساند." },
    { t: "تصمیم با شماست", d: "قیمت، تعهد و قرارداد همیشه منتظر تأیید شما می‌ماند. هیچ توافقی بدون شما به نام شرکتتان بسته نمی‌شود." },
  ],
  trust: "هر پرسونا اعلام می‌کند که هوش مصنوعی است و از طرف یک شرکت عمل می‌کند. انتخاب اینکه چه چیزی عمومی باشد با شماست و داده‌هایتان مال خودتان می‌ماند.",
  status: "اکنون فعال است. هر شرکت پس از یک بررسی کوتاه توسط تیم ما نمایش داده می‌شود؛ شما انتخاب می‌کنید چه چیزی عمومی باشد.",
  list: "شرکت خود را نمایش دهید",
  customer: "مشتری ما هستید؟ پرسونای خود را از داشبوردتان نمایش دهید.",
  sideLabel: "کدام برایتان مهم‌تر است؟",
  sides: { offer: "دیده‌شدن و گرفتن درخواست", find: "پیدا کردن تأمین‌کننده و مقایسه‌ی پیشنهادها", both: "هر دو" },
  email: "ایمیل کاری",
  send: "عضویت در فهرست انتظار",
  consent: "موافقم که {brand} درباره‌ی بازار پرسوناها برایم ایمیل بفرستد. هر وقت بخواهم می‌توانم لغو کنم.",
  consentNeeded: "لطفاً تیک را بزنید تا اجازه‌ی ایمیل داشته باشیم.",
  sent: "ممنون. لطفاً با لینکی که همین الان ایمیل کردیم تأیید کنید.",
  error: "مشکلی پیش آمد. لطفاً کمی بعد دوباره امتحان کنید.",
  what: "جایی در فهرست انتظار بازار پرسوناها",
};

const dictionaries: Record<string, NetworkCopy> = { en, it, de, fa };
export const networkCopy = (locale: string): NetworkCopy => dictionaries[locale.slice(0, 2)] ?? en;
