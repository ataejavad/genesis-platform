// Text of the 3D door pages (sign-in, sign-up, welcome) in the four portal languages (2026-12-31).
// The form labels stay in portal-copy / partner-copy / money-copy; this file holds only the scene beside the form.
export type DoorKind = "client" | "partner" | "team" | "signup" | "welcome";
type Scene = { kicker: string; head: string; line: string };
type DoorLang = {
  scene: Record<DoorKind, Scene>;
  hint: string;
  tabs: { client: string; partner: string; team: string };
  newHere: string; createAccount: string;
  partnerAsk: string; partnerJoin: string;
  haveAccount: string; signIn: string; signUpShort: string;
  back: string;
  teamLogin: string;
};

const en: DoorLang = {
  scene: {
    client: { kicker: "Client area", head: "Your company, one level higher.", line: "Results, Persona, contracts and invoices: everything we do for you, in one place." },
    partner: { kicker: "Partner area", head: "Work that fits what you do best.", line: "Offers, projects, rooms and earnings: your whole work with us, in one place." },
    team: { kicker: "Team", head: "Every decision, one cockpit.", line: "Approvals, agents and the numbers of the whole company." },
    signup: { kicker: "Sign up", head: "Your company file starts here.", line: "One minute: we find your company and its industry, so everything is specialised from day one." },
    welcome: { kicker: "Welcome", head: "Your place is ready.", line: "Choose a password and step in. Everything we prepared for you is waiting inside." },
  },
  hint: "Drag to turn. Every field you fill adds a level.",
  tabs: { client: "Client", partner: "Partner", team: "Team" },
  newHere: "New here?", createAccount: "Create a company account",
  partnerAsk: "Not a partner yet?", partnerJoin: "Work with us",
  haveAccount: "Already have an account?", signIn: "Sign in", signUpShort: "Create account",
  back: "Back to the site", teamLogin: "Team login",
};

const it: DoorLang = {
  scene: {
    client: { kicker: "Area clienti", head: "La vostra azienda, un livello più in alto.", line: "Risultati, Persona, contratti e fatture: tutto ciò che facciamo per voi, in un unico posto." },
    partner: { kicker: "Area partner", head: "Lavoro su misura per ciò che sapete fare meglio.", line: "Offerte, progetti, stanze e compensi: tutto il vostro lavoro con noi, in un unico posto." },
    team: { kicker: "Team", head: "Ogni decisione, un solo cockpit.", line: "Approvazioni, agenti e i numeri di tutta l'azienda." },
    signup: { kicker: "Registrazione", head: "Qui inizia il fascicolo della vostra azienda.", line: "Un minuto: troviamo la vostra azienda e il suo settore, così tutto è specializzato dal primo giorno." },
    welcome: { kicker: "Benvenuti", head: "Il vostro spazio è pronto.", line: "Scegliete una password ed entrate. Tutto ciò che abbiamo preparato per voi vi aspetta." },
  },
  hint: "Trascinate per ruotare. Ogni campo compilato aggiunge un livello.",
  tabs: { client: "Cliente", partner: "Partner", team: "Team" },
  newHere: "Prima volta qui?", createAccount: "Create un account aziendale",
  partnerAsk: "Non siete ancora partner?", partnerJoin: "Lavorate con noi",
  haveAccount: "Avete già un account?", signIn: "Accedi", signUpShort: "Create un account",
  back: "Torna al sito", teamLogin: "Accesso team",
};

const de: DoorLang = {
  scene: {
    client: { kicker: "Kundenbereich", head: "Ihr Unternehmen, eine Stufe höher.", line: "Ergebnisse, Persona, Verträge und Rechnungen: alles, was wir für Sie tun, an einem Ort." },
    partner: { kicker: "Partnerbereich", head: "Aufträge, die zu Ihrer Stärke passen.", line: "Angebote, Projekte, Räume und Vergütung: Ihre ganze Arbeit mit uns, an einem Ort." },
    team: { kicker: "Team", head: "Jede Entscheidung, ein Cockpit.", line: "Freigaben, Agenten und die Zahlen des ganzen Unternehmens." },
    signup: { kicker: "Registrierung", head: "Hier beginnt die Akte Ihres Unternehmens.", line: "Eine Minute: Wir finden Ihr Unternehmen und seine Branche, damit vom ersten Tag an alles passt." },
    welcome: { kicker: "Willkommen", head: "Ihr Bereich ist bereit.", line: "Wählen Sie ein Passwort und treten Sie ein. Alles, was wir für Sie vorbereitet haben, wartet schon." },
  },
  hint: "Ziehen zum Drehen. Jedes ausgefüllte Feld fügt eine Stufe hinzu.",
  tabs: { client: "Kunde", partner: "Partner", team: "Team" },
  newHere: "Neu hier?", createAccount: "Firmenkonto anlegen",
  partnerAsk: "Noch kein Partner?", partnerJoin: "Mit uns arbeiten",
  haveAccount: "Schon ein Konto?", signIn: "Anmelden", signUpShort: "Konto anlegen",
  back: "Zurück zur Website", teamLogin: "Team-Login",
};

const fa: DoorLang = {
  scene: {
    client: { kicker: "ناحیه مشتریان", head: "شرکت شما، یک سطح بالاتر.", line: "نتیجه‌ها، پرسونا، قرارداد و فاکتورها: هر کاری که برایتان انجام می‌دهیم، در یک جا." },
    partner: { kicker: "ناحیه همکاران", head: "کاری که با بهترین توانایی شما جور است.", line: "پیشنهادها، پروژه‌ها، اتاق‌ها و درآمد: همه کار شما با ما، در یک جا." },
    team: { kicker: "تیم", head: "هر تصمیم، در یک کابین.", line: "تأییدها، ایجنت‌ها و عددهای کل شرکت." },
    signup: { kicker: "ثبت‌نام", head: "پرونده شرکت شما از اینجا شروع می‌شود.", line: "یک دقیقه: شرکت و صنعت شما را پیدا می‌کنیم تا همه چیز از روز اول تخصصی باشد." },
    welcome: { kicker: "خوش آمدید", head: "جای شما آماده است.", line: "یک رمز انتخاب کنید و وارد شوید. هر چه برایتان آماده کرده‌ایم آن‌جا منتظر است." },
  },
  hint: "برای چرخاندن بکشید. هر خانه‌ای که پر کنید یک سطح اضافه می‌کند.",
  tabs: { client: "مشتری", partner: "همکار", team: "تیم" },
  newHere: "تازه آمده‌اید؟", createAccount: "ساخت حساب شرکت",
  partnerAsk: "هنوز همکار ما نیستید؟", partnerJoin: "با ما کار کنید",
  haveAccount: "حساب دارید؟", signIn: "ورود", signUpShort: "ساخت حساب",
  back: "بازگشت به سایت", teamLogin: "ورود تیم",
};

const ALL: Record<string, DoorLang> = { en, it, de, fa };
export const doorCopy = (lang: string): DoorLang => ALL[lang.slice(0, 2)] ?? en;
/** portal language → public site locale (for links back to the site) */
export const siteLocale = (lang: string) => ({ en: "en-gb", it: "it-it", de: "de-de", fa: "fa-ir" } as Record<string, string>)[lang.slice(0, 2)] ?? "en-gb";

/*
 * Sign-in redesign after the big-company study (Javad 2026-12-31 19:38: "this new login design is better"): no stack
 * picture; a short example of what waits inside, sign in with another account, email first, then the password.
 */
type Row = { n: string; t: string };
export type DoorMore = {
  example: string;
  preview: Partial<Record<DoorKind, { title: string; rows: Row[] }>>;
  trust: string;
  or: string; orWith: string; continueWith: string; notYet: string; noAccount: string;
  next: string; change: string; forgot: string;
  remember: string; legal: string;
};

const moreEn: DoorMore = {
  example: "Example",
  preview: {
    client: { title: "This month for Officina Rossi", rows: [{ n: "3", t: "meetings booked with new buyers" }, { n: "€18,400", t: "in old quotes brought back to life" }, { n: "1", t: "offer waiting for your OK" }] },
    partner: { title: "Your week", rows: [{ n: "2", t: "new offers that fit your skills" }, { n: "Fri", t: "next delivery: CRM set-up, client in Brescia" }, { n: "€940", t: "next payout" }] },
    signup: { title: "What you get on day one", rows: [{ n: "01", t: "your company file, filled from public sources" }, { n: "02", t: "suggested buyers and suppliers for your trade" }, { n: "03", t: "answers in your dashboard; prices always wait for your yes" }] },
  },
  trust: "Encrypted connection · data stored in Frankfurt (EU) · GDPR",
  or: "or", orWith: "or continue with", continueWith: "Continue with", notYet: "Not available yet. Please continue with your email.",
  noAccount: "We have no account with that email yet. Create one, or sign in with your email.",
  next: "Continue", change: "Change", forgot: "Forgot password?", remember: "Keep me signed in", legal: "Privacy and terms",
};
const moreIt: DoorMore = {
  example: "Esempio",
  preview: {
    client: { title: "Questo mese per Officina Rossi", rows: [{ n: "3", t: "incontri fissati con nuovi acquirenti" }, { n: "€18.400", t: "di vecchi preventivi riattivati" }, { n: "1", t: "offerta in attesa del vostro OK" }] },
    partner: { title: "La vostra settimana", rows: [{ n: "2", t: "nuove offerte adatte alle vostre competenze" }, { n: "Ven", t: "prossima consegna: CRM, cliente a Brescia" }, { n: "€940", t: "prossimo pagamento" }] },
    signup: { title: "Cosa ricevete dal primo giorno", rows: [{ n: "01", t: "il fascicolo aziendale, compilato da fonti pubbliche" }, { n: "02", t: "acquirenti e fornitori suggeriti per il vostro settore" }, { n: "03", t: "risposte nella dashboard; i prezzi aspettano sempre il vostro sì" }] },
  },
  trust: "Connessione cifrata · dati a Francoforte (UE) · GDPR",
  or: "oppure", orWith: "oppure continua con", continueWith: "Continua con", notYet: "Non ancora disponibile. Continuate con la vostra email.",
  noAccount: "Non abbiamo ancora un account con questa email. Createne uno o accedete con l'email.",
  next: "Continua", change: "Cambia", forgot: "Password dimenticata?", remember: "Resta connesso", legal: "Privacy e condizioni",
};
const moreDe: DoorMore = {
  example: "Beispiel",
  preview: {
    client: { title: "Dieser Monat für Officina Rossi", rows: [{ n: "3", t: "Termine mit neuen Käufern" }, { n: "18.400 €", t: "aus alten Angeboten zurückgeholt" }, { n: "1", t: "Angebot wartet auf Ihr OK" }] },
    partner: { title: "Ihre Woche", rows: [{ n: "2", t: "neue Angebote, die zu Ihnen passen" }, { n: "Fr", t: "nächste Lieferung: CRM, Kunde in Brescia" }, { n: "940 €", t: "nächste Auszahlung" }] },
    signup: { title: "Was Sie ab Tag eins bekommen", rows: [{ n: "01", t: "Ihre Firmenakte, aus öffentlichen Quellen gefüllt" }, { n: "02", t: "passende Käufer und Lieferanten Ihrer Branche" }, { n: "03", t: "Antworten im Dashboard; Preise warten immer auf Ihr Ja" }] },
  },
  trust: "Verschlüsselte Verbindung · Daten in Frankfurt (EU) · DSGVO",
  or: "oder", orWith: "oder weiter mit", continueWith: "Weiter mit", notYet: "Noch nicht verfügbar. Bitte mit Ihrer E-Mail fortfahren.",
  noAccount: "Zu dieser E-Mail gibt es noch kein Konto. Legen Sie eines an oder melden Sie sich mit der E-Mail an.",
  next: "Weiter", change: "Ändern", forgot: "Passwort vergessen?", remember: "Angemeldet bleiben", legal: "Datenschutz und AGB",
};
const moreFa: DoorMore = {
  example: "نمونه",
  preview: {
    client: { title: "این ماه برای Officina Rossi", rows: [{ n: "۳", t: "جلسه با خریدار تازه" }, { n: "€۱۸٬۴۰۰", t: "از پیش‌فاکتورهای قدیمی که دوباره زنده شد" }, { n: "۱", t: "پیشنهاد منتظر تأیید شما" }] },
    partner: { title: "هفته شما", rows: [{ n: "۲", t: "پیشنهاد کار تازه متناسب با مهارت شما" }, { n: "جمعه", t: "تحویل بعدی: راه‌اندازی CRM، مشتری در برشا" }, { n: "€۹۴۰", t: "پرداخت بعدی" }] },
    signup: { title: "از روز اول چه می‌گیرید", rows: [{ n: "۰۱", t: "پرونده شرکت شما، پر شده از منابع عمومی" }, { n: "۰۲", t: "خریدار و تأمین‌کننده پیشنهادی برای صنعت شما" }, { n: "۰۳", t: "پاسخ در داشبورد؛ قیمت‌ها همیشه منتظر تأیید شما می‌مانند" }] },
  },
  trust: "اتصال رمزگذاری‌شده · داده‌ها در فرانکفورت (اتحادیه اروپا) · GDPR",
  or: "یا", orWith: "یا ورود با", continueWith: "ادامه با", notYet: "هنوز فعال نیست. لطفاً با ایمیل خود ادامه دهید.",
  noAccount: "هنوز حسابی با این ایمیل نداریم. یک حساب بسازید یا با ایمیل وارد شوید.",
  next: "ادامه", change: "تغییر", forgot: "رمز را فراموش کرده‌اید؟", remember: "مرا وارد نگه دار", legal: "حریم خصوصی و شرایط",
};
const MORE: Record<string, DoorMore> = { en: moreEn, it: moreIt, de: moreDe, fa: moreFa };
export const doorMore = (lang: string): DoorMore => MORE[lang.slice(0, 2)] ?? moreEn;
