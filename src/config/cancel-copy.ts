// Cancelling an order in the customer portal (order loop B, 2026-12-26). The reasons are LOSS_REASONS (sales lessons).
type C = {
  cancel: string;
  why: string;
  reasons: Record<"price" | "timing" | "fit" | "competitor" | "quality" | "other", string>;
  note: string;
  free: string;
  refund: string;
  request: string;
  late: string;
  confirmFree: string;
  confirmRequest: string;
  keep: string;
  cancelled: string;
  requested: string;
  waiting: string;
};

const en: C = {
  cancel: "Cancel order",
  why: "Why are you cancelling?",
  reasons: { price: "Too expensive", timing: "Not the right time", fit: "Not what I need", competitor: "Going with another provider", quality: "Not happy with the work so far", other: "Something else" },
  note: "Anything we should know? (optional)",
  free: "Nothing has been paid yet: the order closes at once, at no cost.",
  refund: "You get the full {amount} back, because nothing has been delivered yet. This is possible until {until}.",
  request: "Work has started, so a person looks at it: we answer within one working day with what we refund.",
  late: "We are late on this order, and we take that into account.",
  confirmFree: "Cancel the order",
  confirmRequest: "Send the request",
  keep: "Keep the order",
  cancelled: "Order cancelled. We sent you an email with the details.",
  requested: "Request sent. We answer within one working day.",
  waiting: "Your cancel request is with us: we answer within one working day.",
};

const it: C = {
  cancel: "Annulla ordine",
  why: "Perché annullate?",
  reasons: { price: "Troppo caro", timing: "Non è il momento", fit: "Non è quello che mi serve", competitor: "Scelgo un altro fornitore", quality: "Non sono soddisfatto del lavoro finora", other: "Altro" },
  note: "Qualcosa che dovremmo sapere? (facoltativo)",
  free: "Non è stato pagato nulla: l'ordine si chiude subito, senza costi.",
  refund: "Vi rimborsiamo tutti i {amount}, perché non è stato ancora consegnato nulla. Possibile fino al {until}.",
  request: "Il lavoro è iniziato, quindi ne valuta una persona: rispondiamo entro un giorno lavorativo con il rimborso.",
  late: "Siamo in ritardo su questo ordine e ne teniamo conto.",
  confirmFree: "Annulla l'ordine",
  confirmRequest: "Invia la richiesta",
  keep: "Mantieni l'ordine",
  cancelled: "Ordine annullato. Vi abbiamo inviato un'email con i dettagli.",
  requested: "Richiesta inviata. Rispondiamo entro un giorno lavorativo.",
  waiting: "Abbiamo la vostra richiesta di annullamento: rispondiamo entro un giorno lavorativo.",
};

const de: C = {
  cancel: "Auftrag stornieren",
  why: "Warum stornieren Sie?",
  reasons: { price: "Zu teuer", timing: "Nicht der richtige Zeitpunkt", fit: "Nicht das, was ich brauche", competitor: "Ich gehe zu einem anderen Anbieter", quality: "Mit der bisherigen Arbeit unzufrieden", other: "Etwas anderes" },
  note: "Sollten wir etwas wissen? (optional)",
  free: "Es wurde noch nichts bezahlt: Der Auftrag wird sofort und kostenlos geschlossen.",
  refund: "Sie erhalten die vollen {amount} zurück, weil noch nichts geliefert wurde. Möglich bis {until}.",
  request: "Die Arbeit hat begonnen, daher prüft das ein Mensch: Wir antworten innerhalb eines Arbeitstages mit der Erstattung.",
  late: "Wir sind mit diesem Auftrag im Verzug und berücksichtigen das.",
  confirmFree: "Auftrag stornieren",
  confirmRequest: "Anfrage senden",
  keep: "Auftrag behalten",
  cancelled: "Auftrag storniert. Wir haben Ihnen eine E-Mail mit den Details geschickt.",
  requested: "Anfrage gesendet. Wir antworten innerhalb eines Arbeitstages.",
  waiting: "Ihre Stornoanfrage liegt bei uns: Wir antworten innerhalb eines Arbeitstages.",
};

const fa: C = {
  cancel: "لغو سفارش",
  why: "چرا لغو می‌کنید؟",
  reasons: { price: "گران است", timing: "الان وقتش نیست", fit: "چیزی نیست که لازم دارم", competitor: "با شرکت دیگری کار می‌کنم", quality: "از کار تا اینجا راضی نیستم", other: "دلیل دیگر" },
  note: "چیزی هست که باید بدانیم؟ (اختیاری)",
  free: "هنوز پولی پرداخت نشده است: سفارش همین حالا و بدون هزینه بسته می‌شود.",
  refund: "کل {amount} را پس می‌گیرید، چون هنوز چیزی تحویل نشده است. این امکان تا {until} هست.",
  request: "کار شروع شده است، پس یک نفر از تیم آن را بررسی می‌کند: تا یک روز کاری با مبلغ بازپرداخت جواب می‌دهیم.",
  late: "در این سفارش تأخیر داریم و این را در نظر می‌گیریم.",
  confirmFree: "سفارش را لغو کن",
  confirmRequest: "درخواست را بفرست",
  keep: "سفارش بماند",
  cancelled: "سفارش لغو شد. جزئیات را برایتان ایمیل کردیم.",
  requested: "درخواست فرستاده شد. تا یک روز کاری جواب می‌دهیم.",
  waiting: "درخواست لغو شما به دست ما رسیده است: تا یک روز کاری جواب می‌دهیم.",
};

const ALL: Record<string, C> = { en, it, de, fa };
export const cancelCopy = (lang: string) => ALL[lang.slice(0, 2)] ?? en;
