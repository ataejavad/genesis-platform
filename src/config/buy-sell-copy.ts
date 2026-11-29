/*
 * Service line "Buy smarter, get found" (agent commerce, Javad 2026-11-29): one of the company's services,
 * category 5 platform/marketplace (doc 13). Two offers on one supplier registry:
 *   - buyers: we cut recurring costs (energy, phone, software) and are paid only from verified savings (early access);
 *   - sellers: we make the company's catalogue readable for AI assistants and buying agents (waiting list).
 * Roadmap: https://claude.ai/artifact/U1aq7BUSLsXN1Ro1pLPHSZ . The buyer side opens first (independent review
 * 2026-11-29); the seller side opens when buyers are on the registry.
 * Customer wording follows "sell results, not tools": no "agent", "tokens" or "MCP" in visible text.
 * Prices are the plan's hypothesis, tested with the first ten customers.
 */

export type Offer = {
  id: "buyer" | "seller";
  status: string;
  title: string;
  outcome: string;
  steps: string[];
  data: string;
  prices: { name: string; price: string; what: string }[];
  cta: string;
};

export type BuySellCopy = {
  nav: string;
  title: string;
  sub: string;
  how: string;
  dataTitle: string;
  priceTitle: string;
  note: string;
  home: { title: string; sub: string; more: string };
  /** early-access / waiting-list sign-up: one email + explicit consent, stored as a lead (hook buy-sell-buyer|seller) */
  join: { email: string; consent: string; send: string; sent: string; error: string; consentNeeded: string };
  buyer: Offer;
  seller: Offer;
};

const en: BuySellCopy = {
  nav: "Buy smarter, get found",
  title: "Buy smarter, get found",
  sub: "Two sides of one service. As a buyer, your fixed costs go down and you pay only from what you save. As a seller, AI assistants and the buyers on our platform can find and understand your offer.",
  how: "How it works",
  dataTitle: "What we need from you",
  priceTitle: "Price",
  note: "Nothing is published or switched without your approval. Your data stays in the EU and is used only for this service.",
  home: { title: "Lower fixed costs, paid only from savings", sub: "Energy, phone and software bills checked and cut. No savings, no fee. Sellers: be found by AI assistants and our buyers.", more: "See how it works" },
  join: { email: "Work email", consent: "I agree that {brand} emails me about this service. I can unsubscribe at any time.", send: "Keep me a place", sent: "Done. Check your inbox to confirm.", error: "That did not work. Please try again.", consentNeeded: "Please tick the consent box." },
  buyer: {
    id: "buyer",
    status: "Early access · Italy",
    title: "Lower your fixed costs",
    outcome: "We check your energy, phone, internet and software bills, find a cheaper offer and help you switch. If we find no savings, you pay nothing.",
    steps: ["Tell us in the chat which costs you have", "Send your last 3 bills, or the e-invoice file your accountant can export", "We show you the cheaper offer and the saving in euros", "You approve; we prepare the switch and check every new bill"],
    data: "Your last 3 bills (photo or PDF) or the purchase e-invoice export. Energy supply codes are read from the bills, so we ask you nothing twice.",
    prices: [
      { name: "Savings share", price: "30% of verified savings", what: "For 24 months, invoiced quarterly. No savings, no fee." },
      { name: "Cost watch", price: "€19/month", what: "After 24 months: we keep checking prices and switch again when it pays." },
    ],
    cta: "Start the free check-up",
  },
  seller: {
    id: "seller",
    status: "Waiting list",
    title: "Be found by AI buyers",
    outcome: "Your products and services become readable for ChatGPT, Gemini and the buyers on our platform, so they recommend and ask you for quotes.",
    steps: ["We read your website and public listings and draft your catalogue", "You confirm or correct it in a short chat", "We publish it in formats AI assistants read, after your approval", "Every month: how often AI named you and which requests reached you"],
    data: "Nothing to fill in. We start from your website; you can add a price list (PDF, Excel or a shop link).",
    prices: [
      { name: "Free", price: "€0", what: "Basic company page in our supplier directory" },
      { name: "Basic", price: "€49/month", what: "Catalogue readable for AI, monthly report" },
      { name: "Pro", price: "€149/month", what: "+ visibility tracking in ChatGPT, Gemini and Perplexity, monthly improvements, priority with our buyers" },
      { name: "Premium", price: "€390/month", what: "+ German, Italian and English, automatic quotes to buyers" },
    ],
    cta: "Join the waiting list",
  },
};

const it: BuySellCopy = {
  nav: "Comprare meglio, farsi trovare",
  title: "Comprare meglio, farsi trovare",
  sub: "Due lati di un unico servizio. Se compri, i costi fissi scendono e paghi solo una parte del risparmio. Se vendi, gli assistenti AI e gli acquirenti della nostra piattaforma trovano e capiscono la tua offerta.",
  how: "Come funziona",
  dataTitle: "Cosa ci serve da te",
  priceTitle: "Prezzo",
  note: "Niente viene pubblicato o cambiato senza la tua approvazione. I tuoi dati restano nell'UE e servono solo per questo servizio.",
  home: { title: "Costi fissi più bassi, pagati solo con il risparmio", sub: "Bollette di energia, telefono e software controllate e ridotte. Nessun risparmio, nessun compenso. Chi vende: fatti trovare dagli assistenti AI e dai nostri acquirenti.", more: "Scopri come funziona" },
  join: { email: "Email di lavoro", consent: "Accetto che {brand} mi scriva via email su questo servizio. Posso disiscrivermi in qualsiasi momento.", send: "Tienimi un posto", sent: "Fatto. Controlla la posta per confermare.", error: "Non ha funzionato. Riprova.", consentNeeded: "Spunta il consenso, per favore." },
  buyer: {
    id: "buyer",
    status: "Accesso anticipato · Italia",
    title: "Riduci i costi fissi",
    outcome: "Controlliamo le bollette di energia, telefono, internet e software, troviamo un'offerta più conveniente e ti aiutiamo a cambiare. Se non troviamo risparmi, non paghi nulla.",
    steps: ["Dicci in chat quali costi hai", "Invia le ultime 3 bollette o l'export delle fatture elettroniche che il commercialista può scaricare", "Ti mostriamo l'offerta migliore e il risparmio in euro", "Tu approvi; prepariamo il cambio e controlliamo ogni nuova bolletta"],
    data: "Le ultime 3 bollette (foto o PDF) o l'export delle fatture elettroniche di acquisto. POD e PDR li leggiamo dalle bollette: non ti chiediamo nulla due volte.",
    prices: [
      { name: "Quota sul risparmio", price: "30% del risparmio verificato", what: "Per 24 mesi, fatturato ogni trimestre. Nessun risparmio, nessun compenso." },
      { name: "Controllo costi", price: "19 €/mese", what: "Dopo 24 mesi: continuiamo a controllare i prezzi e cambiamo di nuovo quando conviene." },
    ],
    cta: "Inizia il check-up gratuito",
  },
  seller: {
    id: "seller",
    status: "Lista d'attesa",
    title: "Fatti trovare dagli acquirenti AI",
    outcome: "I tuoi prodotti e servizi diventano leggibili per ChatGPT, Gemini e gli acquirenti della nostra piattaforma, che così ti consigliano e ti chiedono preventivi.",
    steps: ["Leggiamo il tuo sito e le schede pubbliche e prepariamo il catalogo", "Lo confermi o correggi in una breve chat", "Lo pubblichiamo nei formati che gli assistenti AI leggono, dopo la tua approvazione", "Ogni mese: quante volte l'AI ti ha nominato e quali richieste ti sono arrivate"],
    data: "Niente da compilare. Partiamo dal tuo sito; puoi aggiungere un listino (PDF, Excel o link al negozio).",
    prices: [
      { name: "Gratis", price: "0 €", what: "Scheda base nel nostro elenco fornitori" },
      { name: "Base", price: "49 €/mese", what: "Catalogo leggibile dall'AI, report mensile" },
      { name: "Pro", price: "149 €/mese", what: "+ monitoraggio in ChatGPT, Gemini e Perplexity, miglioramenti mensili, priorità con i nostri acquirenti" },
      { name: "Premium", price: "390 €/mese", what: "+ italiano, tedesco e inglese, preventivi automatici agli acquirenti" },
    ],
    cta: "Entra nella lista d'attesa",
  },
};

const de: BuySellCopy = {
  nav: "Besser einkaufen, gefunden werden",
  title: "Besser einkaufen, gefunden werden",
  sub: "Zwei Seiten eines Dienstes. Als Käufer sinken Ihre Fixkosten und Sie zahlen nur aus der Ersparnis. Als Anbieter finden und verstehen KI-Assistenten und die Käufer auf unserer Plattform Ihr Angebot.",
  how: "So funktioniert es",
  dataTitle: "Was wir von Ihnen brauchen",
  priceTitle: "Preis",
  note: "Nichts wird ohne Ihre Freigabe veröffentlicht oder gewechselt. Ihre Daten bleiben in der EU und dienen nur diesem Dienst.",
  home: { title: "Niedrigere Fixkosten, bezahlt nur aus der Ersparnis", sub: "Rechnungen für Energie, Telefon und Software geprüft und gesenkt. Keine Ersparnis, kein Honorar. Anbieter: Werden Sie von KI-Assistenten und unseren Käufern gefunden.", more: "So funktioniert es" },
  join: { email: "Geschäftliche E-Mail", consent: "Ich bin einverstanden, dass {brand} mir zu diesem Dienst E-Mails schickt. Abmeldung jederzeit möglich.", send: "Platz reservieren", sent: "Erledigt. Bitte bestätigen Sie die E-Mail in Ihrem Postfach.", error: "Das hat nicht geklappt. Bitte erneut versuchen.", consentNeeded: "Bitte die Einwilligung ankreuzen." },
  buyer: {
    id: "buyer",
    status: "Früher Zugang · Italien, Deutschland folgt",
    title: "Fixkosten senken",
    outcome: "Wir prüfen Ihre Rechnungen für Energie, Telefon, Internet und Software, finden ein günstigeres Angebot und helfen beim Wechsel. Finden wir keine Ersparnis, zahlen Sie nichts.",
    steps: ["Sagen Sie uns im Chat, welche Kosten Sie haben", "Senden Sie die letzten 3 Rechnungen oder den E-Rechnungs-Export aus Ihrer Buchhaltung", "Wir zeigen das günstigere Angebot und die Ersparnis in Euro", "Sie geben frei; wir bereiten den Wechsel vor und prüfen jede neue Rechnung"],
    data: "Die letzten 3 Rechnungen (Foto oder PDF) oder der E-Rechnungs-Export (z. B. aus DATEV). Zählernummern lesen wir aus den Rechnungen, wir fragen nichts doppelt.",
    prices: [
      { name: "Anteil an der Ersparnis", price: "30 % der geprüften Ersparnis", what: "24 Monate, vierteljährlich abgerechnet. Keine Ersparnis, kein Honorar." },
      { name: "Kostenwächter", price: "19 €/Monat", what: "Nach 24 Monaten: Wir prüfen weiter die Preise und wechseln erneut, wenn es sich lohnt." },
    ],
    cta: "Gratis-Check starten",
  },
  seller: {
    id: "seller",
    status: "Warteliste",
    title: "Von KI-Käufern gefunden werden",
    outcome: "Ihre Produkte und Leistungen werden für ChatGPT, Gemini und die Käufer auf unserer Plattform lesbar, damit sie Sie empfehlen und Angebote anfragen.",
    steps: ["Wir lesen Ihre Website und öffentliche Einträge und entwerfen Ihren Katalog", "Sie bestätigen oder korrigieren ihn in einem kurzen Chat", "Nach Ihrer Freigabe veröffentlichen wir ihn in Formaten, die KI-Assistenten lesen", "Jeden Monat: wie oft die KI Sie genannt hat und welche Anfragen kamen"],
    data: "Nichts auszufüllen. Wir starten mit Ihrer Website; Sie können eine Preisliste ergänzen (PDF, Excel oder Shop-Link).",
    prices: [
      { name: "Kostenlos", price: "0 €", what: "Einfacher Eintrag in unserem Anbieterverzeichnis" },
      { name: "Basis", price: "49 €/Monat", what: "Für KI lesbarer Katalog, Monatsbericht" },
      { name: "Pro", price: "149 €/Monat", what: "+ Sichtbarkeit in ChatGPT, Gemini und Perplexity, monatliche Verbesserungen, Vorrang bei unseren Käufern" },
      { name: "Premium", price: "390 €/Monat", what: "+ Deutsch, Italienisch und Englisch, automatische Angebote an Käufer" },
    ],
    cta: "Auf die Warteliste",
  },
};

const fa: BuySellCopy = {
  nav: "خرید هوشمند، دیده‌شدن",
  title: "خرید هوشمند، دیده‌شدن",
  sub: "دو طرف یک خدمت. اگر خریدار هستید، هزینه‌های ثابتتان پایین می‌آید و فقط از همان صرفه‌جویی پول می‌دهید. اگر فروشنده هستید، دستیارهای AI و خریدارهای بستر ما پیشنهاد شما را پیدا می‌کنند و می‌فهمند.",
  how: "چطور کار می‌کند",
  dataTitle: "چه چیزی از شما لازم داریم",
  priceTitle: "قیمت",
  note: "بدون تأیید شما چیزی منتشر یا عوض نمی‌شود. داده‌های شما در اتحادیه اروپا می‌ماند و فقط برای همین خدمت استفاده می‌شود.",
  home: { title: "هزینه‌ی ثابت کمتر، پرداخت فقط از صرفه‌جویی", sub: "قبض انرژی، تلفن و نرم‌افزار بررسی و ارزان‌تر می‌شود. صرفه‌جویی نشد، پولی نمی‌دهید. فروشنده‌ها: دستیارهای AI و خریدارهای ما شما را پیدا کنند.", more: "ببینید چطور کار می‌کند" },
  join: { email: "ایمیل کاری", consent: "موافقم که {brand} درباره‌ی این خدمت به من ایمیل بزند. هر وقت بخواهم می‌توانم لغو کنم.", send: "برایم جا نگه دار", sent: "انجام شد. برای تأیید، ایمیلتان را ببینید.", error: "نشد. لطفاً دوباره امتحان کنید.", consentNeeded: "لطفاً گزینه‌ی رضایت را تیک بزنید." },
  buyer: {
    id: "buyer",
    status: "دسترسی زودهنگام · ایتالیا",
    title: "هزینه‌های ثابت را کم کنید",
    outcome: "قبض‌های انرژی، تلفن، اینترنت و نرم‌افزار شما را بررسی می‌کنیم، پیشنهاد ارزان‌تر پیدا می‌کنیم و در جابه‌جایی کمک می‌کنیم. اگر صرفه‌جویی پیدا نکنیم، هیچ پولی نمی‌دهید.",
    steps: ["در چت بگویید چه هزینه‌هایی دارید", "سه قبض آخر یا فایل فاکتورهای الکترونیک را که حسابدارتان می‌گیرد بفرستید", "پیشنهاد ارزان‌تر و صرفه‌جویی به یورو را نشانتان می‌دهیم", "شما تأیید می‌کنید؛ ما جابه‌جایی را آماده می‌کنیم و هر قبض تازه را بررسی می‌کنیم"],
    data: "سه قبض آخر (عکس یا PDF) یا خروجی فاکتورهای الکترونیک خرید. کدهای انشعاب را از روی قبض می‌خوانیم و چیزی را دو بار نمی‌پرسیم.",
    prices: [
      { name: "سهم از صرفه‌جویی", price: "۳۰٪ صرفه‌جویی ثابت‌شده", what: "برای ۲۴ ماه، فاکتور فصلی. صرفه‌جویی نشد، پولی نمی‌دهید." },
      { name: "نگهبان هزینه", price: "€19 در ماه", what: "بعد از ۲۴ ماه: قیمت‌ها را پایش می‌کنیم و هر وقت به‌صرفه بود دوباره جابه‌جا می‌کنیم." },
    ],
    cta: "شروع چک‌آپ رایگان",
  },
  seller: {
    id: "seller",
    status: "فهرست انتظار",
    title: "دیده‌شدن توسط خریدارهای AI",
    outcome: "محصولات و خدمات شما برای ChatGPT، Gemini و خریدارهای بستر ما خوانا می‌شود تا شما را معرفی کنند و از شما قیمت بخواهند.",
    steps: ["سایت و اطلاعات عمومی شما را می‌خوانیم و پیش‌نویس کاتالوگ را می‌سازیم", "شما در یک چت کوتاه تأیید یا اصلاح می‌کنید", "بعد از تأیید شما، آن را در قالب‌هایی که دستیارهای AI می‌خوانند منتشر می‌کنیم", "هر ماه: AI چند بار شما را معرفی کرد و چه درخواست‌هایی رسید"],
    data: "چیزی برای پر کردن نیست. از سایت شما شروع می‌کنیم؛ می‌توانید لیست قیمت (PDF، Excel یا لینک فروشگاه) اضافه کنید.",
    prices: [
      { name: "رایگان", price: "€0", what: "صفحه‌ی ساده در فهرست تأمین‌کننده‌های ما" },
      { name: "پایه", price: "€49 در ماه", what: "کاتالوگ خوانا برای AI، گزارش ماهانه" },
      { name: "حرفه‌ای", price: "€149 در ماه", what: "+ پایش دیده‌شدن در ChatGPT، Gemini و Perplexity، بهبود ماهانه، اولویت نزد خریدارهای ما" },
      { name: "ویژه", price: "€390 در ماه", what: "+ آلمانی، ایتالیایی و انگلیسی، قیمت‌دهی خودکار به خریدارها" },
    ],
    cta: "ورود به فهرست انتظار",
  },
};

const dictionaries: Record<string, BuySellCopy> = { "en-gb": en, "it-it": it, "de-de": de, "fa-ir": fa };
export const buySellCopy = (locale: string): BuySellCopy => dictionaries[locale] ?? en;

// What the confirmation email says the person signed up for ("to receive {what}, confirm…").
const WHAT: Record<string, Record<"buyer" | "seller", string>> = {
  en: { buyer: "early access to lower fixed costs (paid only from savings)", seller: "a place on the waiting list to be found by AI buyers" },
  it: { buyer: "l'accesso anticipato per ridurre i costi fissi (pagato solo con il risparmio)", seller: "un posto nella lista d'attesa per farti trovare dagli acquirenti AI" },
  de: { buyer: "frühen Zugang zu niedrigeren Fixkosten (bezahlt nur aus der Ersparnis)", seller: "einen Platz auf der Warteliste, um von KI-Käufern gefunden zu werden" },
  fa: { buyer: "دسترسی زودهنگام به کاهش هزینه‌های ثابت (پرداخت فقط از صرفه‌جویی)", seller: "جایی در فهرست انتظار برای دیده‌شدن توسط خریدارهای AI" },
};
export const BUY_SELL_HOOKS = { buyer: "buy-sell-buyer", seller: "buy-sell-seller" } as const;
export function buySellWhat(hook: string, locale: string): string | undefined {
  const side = hook === BUY_SELL_HOOKS.buyer ? "buyer" : hook === BUY_SELL_HOOKS.seller ? "seller" : undefined;
  return side && (WHAT[locale.slice(0, 2)] ?? WHAT.en)[side];
}
