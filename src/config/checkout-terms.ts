/*
 * The sentence a buyer accepts in the order conversation (OrderBox). The buyer ticks an unticked box with this sentence (links to /legal#terms and #dpa); the server stores the same sentence, in the
 * buyer's language, with the terms version, time, IP and browser on the order. For a direct purchase (no contract,
 * Javad 2026-12-26) this acceptance is the agreement, so it names the terms and the data processing terms (GDPR art. 28).
 */
export const CHECKOUT_TERMS: Record<string, { intro: string; label: string; terms: string; dpa: string; confirm: string }> = {
  en: { intro: "Last step: please read and accept the terms. Payment by SEPA transfer, before work starts.", label: "I accept the terms of service and the data processing agreement (DPA).", terms: "Terms of service", dpa: "DPA", confirm: "Place the order" },
  it: { intro: "Ultimo passo: leggete e accettate le condizioni. Pagamento con bonifico SEPA, prima dell'avvio dei lavori.", label: "Accetto le condizioni di servizio e l'accordo sul trattamento dei dati (DPA).", terms: "Condizioni di servizio", dpa: "DPA", confirm: "Conferma l'ordine" },
  de: { intro: "Letzter Schritt: bitte lesen und akzeptieren Sie die Bedingungen. Zahlung per SEPA-Überweisung, vor Arbeitsbeginn.", label: "Ich akzeptiere die Leistungsbedingungen und den Auftragsverarbeitungsvertrag (AVV).", terms: "Leistungsbedingungen", dpa: "AVV", confirm: "Bestellung abschicken" },
  fa: { intro: "قدم آخر: لطفاً شرایط را بخوانید و بپذیرید. پرداخت با انتقال SEPA، پیش از شروع کار.", label: "شرایط خدمات و قرارداد پردازش داده (DPA) را می‌پذیرم.", terms: "شرایط خدمات", dpa: "DPA", confirm: "ثبت سفارش" },
};

export const checkoutCopy = (lang: string) => CHECKOUT_TERMS[lang.slice(0, 2)] ?? CHECKOUT_TERMS.en;
/** The exact sentence the buyer ticked, as stored on the order. */
export const checkoutTerms = (lang: string) => checkoutCopy(lang).label;
