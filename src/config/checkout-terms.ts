/*
 * The sentence a buyer accepts in the order conversation (OrderBox). The server stores the same sentence, in the
 * buyer's language, with the terms version, time, IP and browser on the order. For a direct purchase (no contract,
 * Javad 2026-12-26) this acceptance is the agreement, so it names the terms and the data processing terms (GDPR art. 28).
 */
export const CHECKOUT_TERMS: Record<string, string> = {
  en: "Last step: you accept our terms of service and the data processing agreement (DPA). Payment by SEPA transfer, before work starts.",
  it: "Ultimo passo: accettate le condizioni di servizio e l'accordo sul trattamento dei dati (DPA). Pagamento con bonifico SEPA, prima dell'avvio dei lavori.",
  de: "Letzter Schritt: Sie akzeptieren unsere Leistungsbedingungen und den Auftragsverarbeitungsvertrag (AVV). Zahlung per SEPA-Überweisung, vor Arbeitsbeginn.",
  fa: "قدم آخر: شرایط خدمات و قرارداد پردازش داده (DPA) را می‌پذیرید. پرداخت با انتقال SEPA، پیش از شروع کار.",
};

export const checkoutTerms = (lang: string) => CHECKOUT_TERMS[lang.slice(0, 2)] ?? CHECKOUT_TERMS.en;
