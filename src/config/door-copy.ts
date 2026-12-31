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
  haveAccount: string; signIn: string;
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
  haveAccount: "Already have an account?", signIn: "Sign in",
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
  haveAccount: "Avete già un account?", signIn: "Accedi",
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
  haveAccount: "Schon ein Konto?", signIn: "Anmelden",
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
  haveAccount: "حساب دارید؟", signIn: "ورود",
  back: "بازگشت به سایت", teamLogin: "ورود تیم",
};

const ALL: Record<string, DoorLang> = { en, it, de, fa };
export const doorCopy = (lang: string): DoorLang => ALL[lang.slice(0, 2)] ?? en;
/** portal language → public site locale (for links back to the site) */
export const siteLocale = (lang: string) => ({ en: "en-gb", it: "it-it", de: "de-de", fa: "fa-ir" } as Record<string, string>)[lang.slice(0, 2)] ?? "en-gb";
