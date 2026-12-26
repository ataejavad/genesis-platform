/*
 * Words in the branded email frame (src/server/email-layout.ts), per language. The message itself comes from the
 * templates (notify-copy.ts and friends); this file holds only the frame around it.
 */

export type EmailFrameCopy = {
  /** label of the button made from a link that stands on its own line */
  open: string;
  /** small line under a button, for mail apps that hide buttons */
  copyLink: string;
  unsubscribe: string;
  /** last line of the footer: why this is not a person's private mail */
  sentBy: string;
};

export const EMAIL_COPY: Record<string, EmailFrameCopy> = {
  en: { open: "Open", copyLink: "If the button does not work, copy this link into your browser:", unsubscribe: "Unsubscribe", sentBy: "This email was sent by Legend Partner." },
  it: { open: "Apri", copyLink: "Se il pulsante non funziona, copiate questo link nel browser:", unsubscribe: "Annulla l'iscrizione", sentBy: "Questa email è stata inviata da Legend Partner." },
  de: { open: "Öffnen", copyLink: "Falls die Schaltfläche nicht funktioniert, kopieren Sie diesen Link in Ihren Browser:", unsubscribe: "Abmelden", sentBy: "Diese E-Mail wurde von Legend Partner gesendet." },
  fa: { open: "باز کردن", copyLink: "اگر دکمه کار نکرد، این پیوند را در مرورگر کپی کنید:", unsubscribe: "لغو اشتراک", sentBy: "این ایمیل از طرف لجند پارتنر فرستاده شده است." },
};

export const emailCopyFor = (lang: string) => EMAIL_COPY[lang.slice(0, 2)] ?? EMAIL_COPY.en;
