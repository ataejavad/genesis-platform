/*
 * Words in the branded email frame (src/server/email-layout.ts), per language. The message itself comes from the
 * templates (notify-copy.ts and friends); this file holds only the frame around it.
 */

/** What a button does, picked from the link it opens (first match wins; see BUTTON_RULES). */
export type EmailAction = "pay" | "sign" | "password" | "confirm" | "room" | "request" | "billing" | "feedback" | "book" | "order" | "matches" | "area" | "open";

/** Link pattern → button action. Order matters: specific paths first, "open" is the fallback. */
export const BUTTON_RULES: [RegExp, EmailAction][] = [
  [/\/pay\//, "pay"],
  [/\/contract\/|\/sign\//, "sign"],
  [/\/welcome\?token=|reset-password/, "password"],
  [/\/leads\/confirm/, "confirm"],
  [/\/rooms?\//, "room"],
  [/\/g\//, "request"],
  [/\/portal\/billing|\/partner\/earnings/, "billing"],
  [/\/feedback\//, "feedback"],
  [/\/book\//, "book"],
  [/\/portal\/(services|orders|projects)|\/partner\/(work|offers)/, "order"],
  [/\/matches|\/market/, "matches"],
  [/\/portal|\/partner/, "area"],
];

export type EmailFrameCopy = {
  buttons: Record<EmailAction, string>;
  /** small line under a button, for mail apps that hide buttons */
  copyLink: string;
  unsubscribe: string;
  /** help line in the footer; {email} = our contact address */
  help: string;
  /** label before our VAT number in the footer */
  vat: string;
  /** why the reader gets this email, by who they are to us */
  reason: { customer: string; partner: string; lead: string; other: string };
};

export const EMAIL_COPY: Record<string, EmailFrameCopy> = {
  en: {
    buttons: { pay: "Pay now", sign: "Review and sign", password: "Set your password", confirm: "Confirm", room: "Open the conversation", request: "View the request", billing: "View payments", feedback: "Give feedback", book: "Choose a time", order: "View your order", matches: "See the matches", area: "Go to your area", open: "Open" },
    copyLink: "If the button does not work, copy this link into your browser:",
    unsubscribe: "Unsubscribe",
    help: "Questions? Write to us at {email}.",
    vat: "VAT",
    reason: {
      customer: "You receive this email because you are a customer of Legend Partner.",
      partner: "You receive this email because you work with Legend Partner.",
      lead: "You receive this email because you asked for it on our website.",
      other: "This email was sent by Legend Partner.",
    },
  },
  it: {
    buttons: { pay: "Paga ora", sign: "Leggi e firma", password: "Scegli la password", confirm: "Conferma", room: "Apri la conversazione", request: "Vedi la richiesta", billing: "Vedi i pagamenti", feedback: "Lascia un giudizio", book: "Scegli un orario", order: "Vedi l'ordine", matches: "Vedi i risultati", area: "Vai alla vostra area", open: "Apri" },
    copyLink: "Se il pulsante non funziona, copiate questo link nel browser:",
    unsubscribe: "Annulla l'iscrizione",
    help: "Domande? Scriveteci a {email}.",
    vat: "P.IVA",
    reason: {
      customer: "Ricevete questa email perché siete clienti di Legend Partner.",
      partner: "Ricevete questa email perché collaborate con Legend Partner.",
      lead: "Ricevete questa email perché l'avete richiesta sul nostro sito.",
      other: "Questa email è stata inviata da Legend Partner.",
    },
  },
  de: {
    buttons: { pay: "Jetzt bezahlen", sign: "Prüfen und unterschreiben", password: "Passwort festlegen", confirm: "Bestätigen", room: "Unterhaltung öffnen", request: "Anfrage ansehen", billing: "Zahlungen ansehen", feedback: "Feedback geben", book: "Termin wählen", order: "Bestellung ansehen", matches: "Treffer ansehen", area: "Zu Ihrem Bereich", open: "Öffnen" },
    copyLink: "Falls die Schaltfläche nicht funktioniert, kopieren Sie diesen Link in Ihren Browser:",
    unsubscribe: "Abmelden",
    help: "Fragen? Schreiben Sie uns an {email}.",
    vat: "USt-IdNr.",
    reason: {
      customer: "Sie erhalten diese E-Mail, weil Sie Kunde von Legend Partner sind.",
      partner: "Sie erhalten diese E-Mail, weil Sie mit Legend Partner zusammenarbeiten.",
      lead: "Sie erhalten diese E-Mail, weil Sie sie auf unserer Website angefordert haben.",
      other: "Diese E-Mail wurde von Legend Partner gesendet.",
    },
  },
  fa: {
    buttons: { pay: "پرداخت", sign: "خواندن و امضا", password: "انتخاب رمز عبور", confirm: "تأیید", room: "باز کردن گفتگو", request: "دیدن درخواست", billing: "دیدن پرداخت‌ها", feedback: "ثبت نظر", book: "انتخاب زمان", order: "دیدن سفارش", matches: "دیدن نتیجه‌ها", area: "رفتن به فضای شما", open: "باز کردن" },
    copyLink: "اگر دکمه کار نکرد، این پیوند را در مرورگر کپی کنید:",
    unsubscribe: "لغو اشتراک",
    help: "سؤالی دارید؟ به {email} بنویسید.",
    vat: "شماره مالیاتی",
    reason: {
      customer: "این ایمیل را دریافت می‌کنید چون مشتری لجند پارتنر هستید.",
      partner: "این ایمیل را دریافت می‌کنید چون با لجند پارتنر همکاری می‌کنید.",
      lead: "این ایمیل را دریافت می‌کنید چون آن را در سایت ما درخواست کرده‌اید.",
      other: "این ایمیل از طرف لجند پارتنر فرستاده شده است.",
    },
  },
};

export const emailCopyFor = (lang: string) => EMAIL_COPY[lang.slice(0, 2)] ?? EMAIL_COPY.en;
export const buttonAction = (url: string): EmailAction => BUTTON_RULES.find(([re]) => re.test(url))?.[1] ?? "open";
