/*
 * "All services" page (/{locale}/services): the solution ladder plus the service lines that sit beside it.
 * Tech updates (Javad 2026-11-29): we sit between a company and the new technology and products of its field and
 * keep it up to date every month, fed by the solutions radar (src/server/radar.ts). Listed like the other
 * services, not on the home page or as the main offer (Javad's choice). Price is a hypothesis to test.
 */
export type ServiceLine = { id: "tech-updates" | "buy-sell"; icon: string; title: string; desc: string; price: string; status?: string };
export type ServicesCopy = { nav: string; title: string; sub: string; ladder: string; lines: string; more: string; items: ServiceLine[] };

const en: ServicesCopy = {
  nav: "All services",
  title: "All services",
  sub: "Every service is paid for a result, not for software. Start with the free check-up; we suggest the next step only when the last one paid off.",
  ladder: "Step by step",
  lines: "Ongoing services",
  more: "Details",
  items: [
    { id: "tech-updates", icon: "🛰️", title: "Always up to date with new technology", desc: "Every month we check the new products and technology in your industry, tell you which ones pay off for your company and which to ignore, and set up the ones you approve.", price: "from €149/month", status: "New" },
    { id: "buy-sell", icon: "🤝", title: "Buy smarter, get found", desc: "Lower fixed costs, paid only from what you save. For sellers: be found by AI assistants and the buyers on our platform.", price: "30% of savings · from €0", status: "Early access" },
  ],
};
const it: ServicesCopy = {
  nav: "Tutti i servizi",
  title: "Tutti i servizi",
  sub: "Ogni servizio si paga per il risultato, non per il software. Si parte dal check-up gratuito; proponiamo il passo successivo solo quando il precedente ha reso.",
  ladder: "Passo dopo passo",
  lines: "Servizi continuativi",
  more: "Dettagli",
  items: [
    { id: "tech-updates", icon: "🛰️", title: "Sempre aggiornati sulle nuove tecnologie", desc: "Ogni mese controlliamo i nuovi prodotti e le tecnologie del tuo settore, ti diciamo quali convengono alla tua azienda e quali ignorare, e attiviamo quelli che approvi.", price: "da 149 €/mese", status: "Novità" },
    { id: "buy-sell", icon: "🤝", title: "Comprare meglio, farsi trovare", desc: "Costi fissi più bassi, pagati solo con il risparmio. Per chi vende: farsi trovare dagli assistenti AI e dagli acquirenti della nostra piattaforma.", price: "30% del risparmio · da 0 €", status: "Accesso anticipato" },
  ],
};
const de: ServicesCopy = {
  nav: "Alle Leistungen",
  title: "Alle Leistungen",
  sub: "Jede Leistung wird für das Ergebnis bezahlt, nicht für Software. Start mit dem Gratis-Check; den nächsten Schritt schlagen wir erst vor, wenn sich der letzte gelohnt hat.",
  ladder: "Schritt für Schritt",
  lines: "Laufende Leistungen",
  more: "Details",
  items: [
    { id: "tech-updates", icon: "🛰️", title: "Immer auf dem neuesten Stand der Technik", desc: "Jeden Monat prüfen wir neue Produkte und Technik Ihrer Branche, sagen Ihnen, was sich für Ihren Betrieb lohnt und was nicht, und richten ein, was Sie freigeben.", price: "ab 149 €/Monat", status: "Neu" },
    { id: "buy-sell", icon: "🤝", title: "Besser einkaufen, gefunden werden", desc: "Niedrigere Fixkosten, bezahlt nur aus der Ersparnis. Für Anbieter: von KI-Assistenten und den Käufern auf unserer Plattform gefunden werden.", price: "30 % der Ersparnis · ab 0 €", status: "Früher Zugang" },
  ],
};
const fa: ServicesCopy = {
  nav: "همه‌ی خدمات",
  title: "همه‌ی خدمات",
  sub: "پول هر خدمت را برای نتیجه می‌گیریم، نه برای نرم‌افزار. با چک‌آپ رایگان شروع کنید؛ پله‌ی بعد را فقط وقتی پیشنهاد می‌دهیم که پله‌ی قبل نتیجه داده باشد.",
  ladder: "پله‌به‌پله",
  lines: "خدمات دائمی",
  more: "جزئیات",
  items: [
    { id: "tech-updates", icon: "🛰️", title: "همیشه به‌روز با تکنولوژی تازه", desc: "هر ماه محصولات و تکنولوژی‌های تازه‌ی صنعت شما را بررسی می‌کنیم، می‌گوییم کدام برای شرکت شما می‌صرفد و کدام نه، و آن‌هایی را که تأیید کنید راه می‌اندازیم.", price: "از €149 در ماه", status: "تازه" },
    { id: "buy-sell", icon: "🤝", title: "خرید هوشمند، دیده‌شدن", desc: "هزینه‌ی ثابت کمتر، پرداخت فقط از صرفه‌جویی. برای فروشنده‌ها: دیده‌شدن توسط دستیارهای AI و خریدارهای بستر ما.", price: "۳۰٪ صرفه‌جویی · از €0", status: "دسترسی زودهنگام" },
  ],
};

const dictionaries: Record<string, ServicesCopy> = { "en-gb": en, "it-it": it, "de-de": de, "fa-ir": fa };
export const servicesCopy = (locale: string): ServicesCopy => dictionaries[locale] ?? en;
