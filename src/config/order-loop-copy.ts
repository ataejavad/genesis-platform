// The order page in the customer portal (order loop 2026-12-26): one status per order, the next step and its date.
type C = {
  title: string;
  stage: Record<"awaiting_payment" | "paid" | "needs_input" | "team" | "in_progress" | "in_review" | "in_revision" | "completed" | "monthly", string>;
  steps: { paid: string; needs_input: string; team: string; in_progress: string; in_review: string; completed: string; monthly: string };
  late: string;
  complaint: string;
  next: string;
  due: string;
  progress: string;
  needs: string;
  giveNeeds: string;
  handover: string;
  filesInRoom: string;
  approve: string;
  changes: string;
  changesNote: string;
  stars: string;
  autoOn: string;
  moreTime: string;
  moreTimeDone: string;
  askUpdate: string;
  updateAsked: string;
  updateShown: string;
  room: string;
  rateTitle: string;
  rateNote: string;
  ratePublic: string;
  rateSend: string;
  rated: string;
  round: string;
};

const en: C = {
  title: "Your orders",
  stage: { awaiting_payment: "Awaiting payment", paid: "Paid", needs_input: "Waiting for your input", team: "Your team is being set up", in_progress: "In progress", in_review: "Delivered: waiting for your check", in_revision: "Being revised", completed: "Complete", monthly: "Monthly service active" },
  steps: { paid: "Paid", needs_input: "Your input", team: "Team ready", in_progress: "In progress", in_review: "Your check", completed: "Complete", monthly: "Monthly service" },
  late: "Late: new date below",
  complaint: "We are fixing what you reported",
  next: "Next step",
  due: "by",
  progress: "{done} of {total} steps done",
  needs: "To start we need from you",
  giveNeeds: "Give it in the chat",
  handover: "What we delivered",
  filesInRoom: "The files are in your project room",
  approve: "Accept",
  changes: "Ask for changes",
  changesNote: "What should change?",
  stars: "How was it? (1-5)",
  autoOn: "Without an answer it counts as accepted on {date}",
  moreTime: "I need more time to check",
  moreTimeDone: "You now have until {date}",
  askUpdate: "Ask for an update",
  updateAsked: "The team writes in your project room within one working day.",
  updateShown: "You asked today; the team is on it.",
  room: "Project room",
  rateTitle: "How did this project go?",
  rateNote: "Anything we should improve? (optional)",
  ratePublic: "You may show my rating and line on your website (company name only, nothing else)",
  rateSend: "Send",
  rated: "Thank you: your rating is saved",
  round: "round {n}",
};

const it: C = {
  title: "I vostri ordini",
  stage: { awaiting_payment: "In attesa di pagamento", paid: "Pagato", needs_input: "Aspettiamo i vostri dati", team: "Prepariamo il vostro team", in_progress: "In corso", in_review: "Consegnato: aspetta la vostra verifica", in_revision: "In modifica", completed: "Completato", monthly: "Servizio mensile attivo" },
  steps: { paid: "Pagato", needs_input: "I vostri dati", team: "Team pronto", in_progress: "In corso", in_review: "Vostra verifica", completed: "Completato", monthly: "Servizio mensile" },
  late: "In ritardo: nuova data qui sotto",
  complaint: "Stiamo correggendo quanto segnalato",
  next: "Prossimo passo",
  due: "entro il",
  progress: "{done} di {total} passi fatti",
  needs: "Per partire ci serve da voi",
  giveNeeds: "Datecelo in chat",
  handover: "Cosa abbiamo consegnato",
  filesInRoom: "I file sono nella stanza del progetto",
  approve: "Accetta",
  changes: "Chiedi modifiche",
  changesNote: "Cosa va cambiato?",
  stars: "Com'è andata? (1-5)",
  autoOn: "Senza risposta vale come accettato il {date}",
  moreTime: "Mi serve più tempo per verificare",
  moreTimeDone: "Ora avete tempo fino al {date}",
  askUpdate: "Chiedi un aggiornamento",
  updateAsked: "Il team scrive nella stanza del progetto entro un giorno lavorativo.",
  updateShown: "L'avete chiesto oggi; il team ci sta lavorando.",
  room: "Stanza del progetto",
  rateTitle: "Com'è andato questo progetto?",
  rateNote: "Qualcosa da migliorare? (facoltativo)",
  ratePublic: "Potete mostrare il mio voto e la mia frase sul vostro sito (solo il nome dell'azienda, nient'altro)",
  rateSend: "Invia",
  rated: "Grazie: il vostro voto è salvato",
  round: "giro {n}",
};

const de: C = {
  title: "Ihre Bestellungen",
  stage: { awaiting_payment: "Zahlung ausstehend", paid: "Bezahlt", needs_input: "Wir warten auf Ihre Angaben", team: "Ihr Team wird zusammengestellt", in_progress: "In Arbeit", in_review: "Geliefert: wartet auf Ihre Prüfung", in_revision: "Wird überarbeitet", completed: "Abgeschlossen", monthly: "Monatlicher Service aktiv" },
  steps: { paid: "Bezahlt", needs_input: "Ihre Angaben", team: "Team bereit", in_progress: "In Arbeit", in_review: "Ihre Prüfung", completed: "Abgeschlossen", monthly: "Monatlicher Service" },
  late: "Verspätet: neuer Termin unten",
  complaint: "Wir beheben, was Sie gemeldet haben",
  next: "Nächster Schritt",
  due: "bis",
  progress: "{done} von {total} Schritten erledigt",
  needs: "Zum Start brauchen wir von Ihnen",
  giveNeeds: "Im Chat angeben",
  handover: "Was wir geliefert haben",
  filesInRoom: "Die Dateien liegen in Ihrem Projektraum",
  approve: "Abnehmen",
  changes: "Änderungen anfragen",
  changesNote: "Was soll sich ändern?",
  stars: "Wie war es? (1-5)",
  autoOn: "Ohne Antwort gilt es am {date} als abgenommen",
  moreTime: "Ich brauche mehr Zeit zur Prüfung",
  moreTimeDone: "Sie haben jetzt bis zum {date} Zeit",
  askUpdate: "Zwischenstand anfragen",
  updateAsked: "Das Team schreibt innerhalb eines Werktags in Ihren Projektraum.",
  updateShown: "Sie haben heute gefragt; das Team ist dran.",
  room: "Projektraum",
  rateTitle: "Wie lief dieses Projekt?",
  rateNote: "Was sollen wir verbessern? (optional)",
  ratePublic: "Sie dürfen meine Bewertung und meinen Satz auf Ihrer Website zeigen (nur der Firmenname, sonst nichts)",
  rateSend: "Senden",
  rated: "Danke: Ihre Bewertung ist gespeichert",
  round: "Runde {n}",
};

const fa: C = {
  title: "سفارش‌های شما",
  stage: { awaiting_payment: "منتظر پرداخت", paid: "پرداخت شد", needs_input: "منتظر اطلاعات شما", team: "تیم شما در حال آماده‌شدن", in_progress: "در حال انجام", in_review: "تحویل شد، منتظر بررسی شما", in_revision: "در حال اصلاح", completed: "تکمیل شد", monthly: "خدمت ماهانه فعال" },
  steps: { paid: "پرداخت", needs_input: "اطلاعات شما", team: "تیم آماده", in_progress: "در حال انجام", in_review: "بررسی شما", completed: "تکمیل", monthly: "خدمت ماهانه" },
  late: "دیر شده: تاریخ جدید پایین",
  complaint: "در حال درست کردن مشکلی هستیم که گفتید",
  next: "قدم بعدی",
  due: "تا",
  progress: "{done} قدم از {total} قدم انجام شده",
  needs: "برای شروع از شما لازم داریم",
  giveNeeds: "در چت بدهید",
  handover: "چه چیزی تحویل دادیم",
  filesInRoom: "فایل‌ها در اتاق پروژه‌ی شماست",
  approve: "تأیید",
  changes: "اصلاح بخواهید",
  changesNote: "چه چیزی تغییر کند؟",
  stars: "چطور بود؟ (۱ تا ۵)",
  autoOn: "اگر جواب ندهید، {date} تأییدشده حساب می‌شود",
  moreTime: "برای بررسی زمان بیشتری لازم دارم",
  moreTimeDone: "حالا تا {date} وقت دارید",
  askUpdate: "گزارش کار بخواهید",
  updateAsked: "تیم تا یک روز کاری در اتاق پروژه می‌نویسد.",
  updateShown: "امروز پرسیده‌اید؛ تیم در جریان است.",
  room: "اتاق پروژه",
  rateTitle: "این پروژه چطور بود؟",
  rateNote: "چیزی هست که بهتر کنیم؟ (اختیاری)",
  ratePublic: "اجازه می‌دهم امتیاز و جمله‌ام روی سایت شما نشان داده شود (فقط نام شرکت، نه چیز دیگر)",
  rateSend: "بفرست",
  rated: "ممنون: امتیاز شما ثبت شد",
  round: "دور {n}",
};

const ALL: Record<string, C> = { en, it, de, fa };
export const orderLoopCopy = (lang: string) => ALL[lang.slice(0, 2)] ?? en;
