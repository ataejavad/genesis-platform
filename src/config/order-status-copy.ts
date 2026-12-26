// Portal › My services: orders before their project starts, in the customer's language (funnel review 2026-12-26)
export const ORDER_STATUS: Record<string, { title: string; new: string; contract: string; signed: string; sign: string; pay: string }> = {
  en: { title: "Your orders", new: "Received: the next step reaches you within one working day.", contract: "Contract ready to sign.", signed: "Payment requested: work starts once it is paid.", sign: "Sign now", pay: "See the payment request" },
  it: { title: "I vostri ordini", new: "Ricevuto: il prossimo passo vi arriva entro un giorno lavorativo.", contract: "Contratto pronto da firmare.", signed: "Pagamento richiesto: i lavori partono a pagamento ricevuto.", sign: "Firma ora", pay: "Vedi la richiesta di pagamento" },
  de: { title: "Ihre Bestellungen", new: "Erhalten: der nächste Schritt kommt innerhalb eines Werktags.", contract: "Vertrag bereit zur Unterschrift.", signed: "Zahlung angefordert: die Arbeit beginnt nach Zahlungseingang.", sign: "Jetzt unterschreiben", pay: "Zahlungsanforderung ansehen" },
  fa: { title: "سفارش‌های شما", new: "دریافت شد: قدم بعدی تا یک روز کاری به شما می‌رسد.", contract: "قرارداد آماده امضا است.", signed: "درخواست پرداخت فرستاده شد: کار بعد از پرداخت شروع می‌شود.", sign: "امضا کنید", pay: "دیدن درخواست پرداخت" },
};
export const orderStatusCopy = (lang: string) => ORDER_STATUS[lang.slice(0, 2)] ?? ORDER_STATUS.en;
