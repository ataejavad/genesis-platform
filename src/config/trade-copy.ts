/*
 * Words of the industry template itself, per language: the address words, menu, switch and generic labels. Nothing
 * here names a trade or a country (those come from the trade pack, the culture profile and the research); country
 * and language names come from Intl.DisplayNames in the page language. A new language = one entry here.
 */

export type TradeCopy = {
  /** address word for the industry section (/it-it/settori/…) and for its news page */
  section: string;
  news: string;
  menu: { industries: string; services: string; insights: string; about: string; check: string; signIn: string; home: string };
  bar: { all: string; buyers: string; news: string; country: string; language: string; ready: string; coming: string; address: string; jump: string[] };
  sw: { saved: string; switch: string; stay: string; suggest: string; now: string; changed: string; same: string; coming: string };
  researching: string;
  sources: string;
  source: string;
  inYour: string;
  money: string;
  putIn: string;
  fee: string;
  back: string;
  forYou: string;
  viewing: string;
  sound: string;
  read: string;
  updated: string;
  apply: string;
  tapWhat: string;
  incentive: string;
  incentiveNote: string;
  sample: string;
  /** buyers and suppliers section: real marketplace listings only, or this invitation when there are none yet */
  market: { empty: string; need: string; offer: string; buyer: string; supplier: string };
  preview: string;
  notIndexed: string;
  ways: { kicker: string; title: string; items: { b: string; i: string; s: string }[]; open: string };
  community: { kicker: string; title: string; lede: string; listed: string; none: string; board: string; partner: { b: string; s: string; cta: string }; follow: { b: string; s: string; cta: string }; need: string; offer: string };
  newsPage: { title: string; lede: string; back: string; none: string };
  footer: string;
};

const en: TradeCopy = {
  market: { empty: "No company in this trade here has posted on the marketplace yet. Be the first: say what you need or what you offer, and we look for the other side.", need: "Post a need", offer: "Post an offer", buyer: "Needs", supplier: "Offers" },
  section: "industries",
  news: "news",
  menu: { industries: "Industries", services: "Services", insights: "Insights", about: "About", check: "Free company check", signIn: "Sign in", home: "Home" },
  bar: { all: "← All industries", buyers: "Buyers and suppliers", news: "News", country: "Country", language: "Language", ready: "ready", coming: "coming", address: "Address", jump: ["Introduction", "Problems", "L0 to L5", "Services", "Rules and incentives", "Buyers and suppliers", "News", "Get started"] },
  sw: { saved: "Last time you chose {v}.", switch: "Switch", stay: "Stay here", suggest: "This page is also available in {l}.", now: "Now showing: {v}", changed: "Changed: language, laws and deadlines, incentives, news, local numbers.", same: "Same: the trade, the levels L0 to L5, the services.", coming: "For {c} the local parts are still being researched; they say so on the page." },
  researching: "Law, deadlines, incentives and news for {c} are being researched. The trade part of this page already applies.",
  sources: "Sources",
  source: "Source",
  inYour: "In practice",
  money: "Where the money is",
  putIn: "What you put in",
  fee: "Fee",
  back: "What you get back",
  forYou: "For you",
  viewing: "Viewing as",
  sound: "Sound",
  read: "Read at {s}",
  updated: "updated {d}",
  apply: "What applies to you",
  tapWhat: "Tap what you do.",
  incentive: "Investment you plan, €",
  incentiveNote: "An estimate, not tax advice: your accountant confirms it.",
  sample: "Sample listings to show the layout. Real listings come from the marketplace.",
  preview: "Preview of the new industry page. Search engines do not see it yet.",
  notIndexed: "Not indexed yet",
  ways: {
    kicker: "How to start",
    title: "Four ways in. Choose the one that fits today.",
    items: [
      { b: "One service", i: "For one clear problem.", s: "Pick one result. Monthly fee; stop when it no longer pays." },
      { b: "Package", i: "Several services, joined.", s: "A whole level (L2 to L4) or your trade's set, run as one. One monthly fee, one contact." },
      { b: "Dedicated", i: "When nothing fits.", s: "Fixed-price diagnosis, then a piece built for you and run for a monthly fee." },
      { b: "Consulting", i: "Not sure where to start.", s: "A free 30-minute talk, or a fixed-price AI diagnosis that tells you where the money is." },
    ],
    open: "Open →",
  },
  community: {
    kicker: "Partners and community",
    title: "The companies of this trade, in one place.",
    lede: "Firms that chose to be listed, partners who deliver with us, and the weekly letter of the trade. Nobody appears here without saying yes.",
    listed: "On the marketplace in {country}",
    none: "No company of this country has listed yet. The first listing is free.",
    board: "Open the buyers and suppliers board →",
    partner: { b: "Deliver with us", s: "Suppliers, freelancers and service firms of this trade deliver under our name, with clear protocols and fast payouts.", cta: "Become a partner →" },
    follow: { b: "The trade’s weekly letter", s: "One email on Monday: what changed in your trade and country, each with one takeaway.", cta: "Follow the news →" },
    need: "Need",
    offer: "Offer",
  },
  newsPage: { title: "News", lede: "What changed, with the source and what it means for you. Updated from the sources named on each item.", back: "← Back to the industry page", none: "News for this market is being researched." },
  footer: "Facts carry their source. Listings and the example business are marked as examples.",
};

const it: TradeCopy = {
  market: { empty: "Nessuna impresa di questo settore qui ha ancora pubblicato sul marketplace. Sii la prima: scrivi cosa ti serve o cosa offri, e cerchiamo noi l'altra parte.", need: "Pubblica una richiesta", offer: "Pubblica un'offerta", buyer: "Cerca", supplier: "Offre" },
  section: "settori",
  news: "notizie",
  menu: { industries: "Settori", services: "Servizi", insights: "Approfondimenti", about: "Chi siamo", check: "Check-up gratuito", signIn: "Accedi", home: "Home" },
  bar: { all: "← Tutti i settori", buyers: "Clienti e fornitori", news: "Notizie", country: "Paese", language: "Lingua", ready: "pronto", coming: "in arrivo", address: "Indirizzo", jump: ["Introduzione", "Problemi", "Da L0 a L5", "Servizi", "Norme e incentivi", "Clienti e fornitori", "Notizie", "Inizia"] },
  sw: { saved: "L'ultima volta hai scelto {v}.", switch: "Cambia", stay: "Resta qui", suggest: "Questa pagina è disponibile anche in {l}.", now: "Ora vedi: {v}", changed: "Cambiano: lingua, norme e scadenze, incentivi, notizie, numeri locali.", same: "Restano: il mestiere, i livelli da L0 a L5, i servizi.", coming: "Per {c} le parti locali sono in fase di ricerca; la pagina lo indica." },
  researching: "Norme, scadenze, incentivi e notizie per {c} sono in fase di ricerca. La parte sul mestiere vale già.",
  sources: "Fonti",
  source: "Fonte",
  inYour: "In concreto",
  money: "Dove sono i soldi",
  putIn: "Cosa ci metti tu",
  fee: "Compenso",
  back: "Cosa ottiene",
  forYou: "Per te",
  viewing: "Vista come",
  sound: "Audio",
  read: "Leggi su {s}",
  updated: "aggiornato il {d}",
  apply: "Cosa vale per te",
  tapWhat: "Tocca cosa fai.",
  incentive: "Investimento previsto, €",
  incentiveNote: "Una stima, non una consulenza fiscale: la conferma il tuo commercialista.",
  sample: "Annunci di esempio per mostrare l'impaginazione. Quelli reali arrivano dal marketplace.",
  preview: "Anteprima della nuova pagina di settore. I motori di ricerca non la vedono ancora.",
  notIndexed: "Non ancora indicizzata",
  ways: {
    kicker: "Come iniziare",
    title: "Quattro modi per iniziare. Scegli quello giusto per oggi.",
    items: [
      { b: "Un servizio", i: "Per un problema preciso.", s: "Scegli un risultato. Canone mensile; smetti quando non conviene più." },
      { b: "Pacchetto", i: "Più servizi, collegati.", s: "Un intero livello (da L2 a L4) o il set del tuo mestiere, gestito come uno. Un canone, un referente." },
      { b: "Su misura", i: "Quando nulla è adatto.", s: "Diagnosi a prezzo fisso, poi una soluzione costruita per te e gestita con un canone mensile." },
      { b: "Consulenza", i: "Non sai da dove partire.", s: "Un colloquio gratuito di 30 minuti, o una diagnosi AI a prezzo fisso che mostra dove sono i soldi." },
    ],
    open: "Apri →",
  },
  community: {
    kicker: "Partner e community",
    title: "Le imprese di questo mestiere, in un unico posto.",
    lede: "Aziende che hanno scelto di comparire, partner che lavorano con noi e la lettera settimanale del settore. Nessuno compare qui senza aver detto sì.",
    listed: "Sul marketplace in {country}",
    none: "Nessuna azienda di questo paese si è ancora iscritta. Il primo annuncio è gratuito.",
    board: "Apri la bacheca acquirenti e fornitori →",
    partner: { b: "Lavora con noi", s: "Fornitori, freelance e società di servizi di questo settore lavorano a nostro nome, con protocolli chiari e pagamenti rapidi.", cta: "Diventa partner →" },
    follow: { b: "La lettera settimanale del settore", s: "Una email il lunedì: cosa è cambiato nel tuo mestiere e nel tuo paese, ognuna con un punto chiave.", cta: "Segui le notizie →" },
    need: "Richiesta",
    offer: "Offerta",
  },
  newsPage: { title: "Notizie", lede: "Cosa è cambiato, con la fonte e cosa significa per te. Aggiornate dalle fonti indicate su ogni notizia.", back: "← Torna alla pagina del settore", none: "Le notizie per questo mercato sono in fase di ricerca." },
  footer: "Ogni dato riporta la sua fonte. Annunci e azienda di esempio sono indicati come esempi.",
};

const de: TradeCopy = {
  market: { empty: "Noch kein Betrieb dieser Branche hier hat im Marktplatz etwas eingestellt. Seien Sie der erste: Sagen Sie, was Sie brauchen oder anbieten, und wir suchen die andere Seite.", need: "Bedarf einstellen", offer: "Angebot einstellen", buyer: "Sucht", supplier: "Bietet" },
  section: "branchen",
  news: "nachrichten",
  menu: { industries: "Branchen", services: "Leistungen", insights: "Wissen", about: "Über uns", check: "Kostenloser Check", signIn: "Anmelden", home: "Start" },
  bar: { all: "← Alle Branchen", buyers: "Käufer und Lieferanten", news: "Nachrichten", country: "Land", language: "Sprache", ready: "bereit", coming: "folgt", address: "Adresse", jump: ["Einführung", "Probleme", "L0 bis L5", "Leistungen", "Regeln und Förderung", "Käufer und Lieferanten", "Nachrichten", "Loslegen"] },
  sw: { saved: "Zuletzt haben Sie {v} gewählt.", switch: "Wechseln", stay: "Hier bleiben", suggest: "Diese Seite gibt es auch auf {l}.", now: "Jetzt: {v}", changed: "Geändert: Sprache, Gesetze und Fristen, Förderung, Nachrichten, lokale Zahlen.", same: "Gleich: das Gewerk, die Stufen L0 bis L5, die Leistungen.", coming: "Für {c} werden die lokalen Teile noch recherchiert; die Seite sagt das." },
  researching: "Gesetze, Fristen, Förderung und Nachrichten für {c} werden recherchiert. Der Teil zum Gewerk gilt bereits.",
  sources: "Quellen",
  source: "Quelle",
  inYour: "Konkret",
  money: "Wo das Geld liegt",
  putIn: "Was Sie beitragen",
  fee: "Preis",
  back: "Was Sie zurückbekommen",
  forYou: "Für Sie",
  viewing: "Ansicht als",
  sound: "Ton",
  read: "Bei {s} lesen",
  updated: "aktualisiert am {d}",
  apply: "Was für Sie gilt",
  tapWhat: "Wählen Sie, was Sie tun.",
  incentive: "Geplante Investition, €",
  incentiveNote: "Eine Schätzung, keine Steuerberatung: Ihr Steuerberater bestätigt sie.",
  sample: "Beispielanzeigen zur Darstellung. Echte Anzeigen kommen aus dem Marktplatz.",
  preview: "Vorschau der neuen Branchenseite. Suchmaschinen sehen sie noch nicht.",
  notIndexed: "Noch nicht indexiert",
  ways: {
    kicker: "So starten Sie",
    title: "Vier Wege. Wählen Sie den, der heute passt.",
    items: [
      { b: "Eine Leistung", i: "Für ein klares Problem.", s: "Ein Ergebnis wählen. Monatliche Gebühr; endet, wenn es sich nicht mehr lohnt." },
      { b: "Paket", i: "Mehrere Leistungen, verbunden.", s: "Eine ganze Stufe (L2 bis L4) oder das Set Ihres Gewerks, als eines betrieben. Eine Gebühr, ein Kontakt." },
      { b: "Maßgeschneidert", i: "Wenn nichts passt.", s: "Diagnose zum Festpreis, dann eine Lösung für Sie, betrieben gegen monatliche Gebühr." },
      { b: "Beratung", i: "Unsicher, wo anfangen.", s: "Ein kostenloses 30-Minuten-Gespräch oder eine KI-Diagnose zum Festpreis." },
    ],
    open: "Öffnen →",
  },
  community: {
    kicker: "Partner und Community",
    title: "Die Betriebe dieser Branche, an einem Ort.",
    lede: "Firmen, die gelistet sein wollen, Partner, die mit uns liefern, und der Wochenbrief der Branche. Niemand erscheint hier ohne sein Ja.",
    listed: "Auf dem Marktplatz in {country}",
    none: "Noch kein Unternehmen aus diesem Land ist gelistet. Der erste Eintrag ist kostenlos.",
    board: "Zur Börse für Käufer und Lieferanten →",
    partner: { b: "Liefern Sie mit uns", s: "Lieferanten, Freelancer und Dienstleister dieser Branche liefern unter unserem Namen, mit klaren Protokollen und schnellen Auszahlungen.", cta: "Partner werden →" },
    follow: { b: "Der Wochenbrief der Branche", s: "Eine E-Mail am Montag: was sich in Ihrer Branche und Ihrem Land geändert hat, jeweils mit einer Kernaussage.", cta: "Nachrichten folgen →" },
    need: "Bedarf",
    offer: "Angebot",
  },
  newsPage: { title: "Nachrichten", lede: "Was sich geändert hat, mit Quelle und Bedeutung für Sie.", back: "← Zurück zur Branchenseite", none: "Nachrichten für diesen Markt werden recherchiert." },
  footer: "Fakten tragen ihre Quelle. Anzeigen und Beispielbetrieb sind als Beispiele gekennzeichnet.",
};

const fa: TradeCopy = {
  ...en,
  market: { empty: "هنوز هیچ شرکتی از این صنف در این کشور در بازارگاه آگهی نداده است. اولین باشید: بگویید چه نیازی دارید یا چه عرضه می‌کنید تا طرف مقابل را برایتان پیدا کنیم.", need: "ثبت تقاضا", offer: "ثبت عرضه", buyer: "نیاز", supplier: "عرضه" },
  section: "industries",
  news: "news",
  menu: { industries: "صنایع", services: "خدمات", insights: "دانستنی‌ها", about: "درباره‌ی ما", check: "بررسی رایگان شرکت", signIn: "ورود", home: "خانه" },
  bar: { all: "→ همه‌ی صنایع", buyers: "خریداران و تأمین‌کنندگان", news: "خبرها", country: "کشور", language: "زبان", ready: "آماده", coming: "به‌زودی", address: "آدرس", jump: ["مقدمه", "مشکل‌ها", "L0 تا L5", "خدمات", "قانون و مشوق", "خریداران و تأمین‌کنندگان", "خبرها", "شروع"] },
  researching: "قانون، مهلت‌ها، مشوق‌ها و خبرهای {c} در حال تحقیق است. بخش مربوط به خود صنف از همین حالا معتبر است.",
  sources: "منابع",
  source: "منبع",
  money: "پول کجاست",
  putIn: "سهم شما",
  fee: "هزینه",
  back: "چه به دست می‌آورید",
  forYou: "برای شما",
  community: {
    kicker: "شرکا و جامعه",
    title: "شرکت‌های این صنف، در یک جا.",
    lede: "شرکت‌هایی که خودشان خواسته‌اند دیده شوند، شرکایی که با ما تحویل می‌دهند و نامهٔ هفتگی صنف. هیچ‌کس بدون بله گفتن اینجا نمی‌آید.",
    listed: "در بازارگاه، {country}",
    none: "هنوز هیچ شرکتی از این کشور ثبت نشده است. اولین آگهی رایگان است.",
    board: "باز کردن تابلوی خریداران و تأمین‌کنندگان ←",
    partner: { b: "با ما تحویل دهید", s: "تأمین‌کنندگان، فریلنسرها و شرکت‌های خدماتی این صنف با نام ما تحویل می‌دهند، با پروتکل روشن و پرداخت سریع.", cta: "شریک شوید ←" },
    follow: { b: "نامهٔ هفتگی صنف", s: "یک ایمیل دوشنبه: آنچه در صنف و کشور شما تغییر کرد، هر کدام با یک نکتهٔ کلیدی.", cta: "دنبال کردن خبرها ←" },
    need: "نیاز",
    offer: "پیشنهاد",
  },
};

const COPY: Record<string, TradeCopy> = { en, it, de, fa };

export const tradeCopy = (lang: string): TradeCopy => COPY[lang] ?? en;
export const tradeLangs = () => Object.keys(COPY);
export const sectionWord = (lang: string) => tradeCopy(lang).section;
export const newsWord = (lang: string) => tradeCopy(lang).news;
/** every address word of the template, for the proxy (lang → section word) */
export const sectionWords = () => Object.fromEntries(Object.entries(COPY).map(([l, c]) => [l, c.section]));

/** Country and language names in the page language, from the browser/runtime's own data (never a list in code). */
export function regionName(country: string, lang: string) {
  try {
    return new Intl.DisplayNames([lang], { type: "region" }).of(country) ?? country;
  } catch {
    return country;
  }
}
export function languageName(l: string) {
  try {
    const n = new Intl.DisplayNames([l], { type: "language" }).of(l) ?? l;
    return n.charAt(0).toLocaleUpperCase(l) + n.slice(1);
  } catch {
    return l;
  }
}
