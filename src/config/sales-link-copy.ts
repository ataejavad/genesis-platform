/*
 * Supplier sales links (Javad 2026-12-25): the supplier's portal page, its chat answer, the message when its customer
 * orders, and the public page its customers open (/l/<slug>). Placeholders in {braces}.
 */
export type SalesLinkCopy = {
  nav: string;
  title: string;
  sub: string;
  copy: string;
  copyText: string;
  copied: string;
  open: string;
  status: Record<"active" | "paused" | "stopped", string>;
  pause: string;
  resume: string;
  stopped: string;
  notSigned: string;
  stats: { visits: string; orders: string; won: string; value: string };
  money: string;
  shown: string;
  shownEmpty: string;
  waiting: string;
  wait: Record<"draft" | "rejected" | "hidden", string>;
  share: string;
  shareText: string;
  pays: string;
  ask: string;
  chat: string;
  chatOff: string;
  ordered: string;
  month: string;
  yourCustomer: string;
  page: { by: string; how: string[]; packages: string; empty: string; days: string; once: string; perMonth: string; choose: string; chosen: string; from: string; off: string; legal: string };
};

const en: SalesLinkCopy = {
  nav: "Sales link",
  title: "Your sales link",
  sub: "Send your own customers to this link from your website, emails, social posts or invoices. They see your name and your checked packages, order here and get everything through us: contract, invoice, payment, quality check and support. You do the work.",
  copy: "Copy link",
  copyText: "Copy text",
  copied: "Copied",
  open: "Open my page",
  status: { active: "Active", paused: "Paused", stopped: "Stopped by our team" },
  pause: "Pause the link",
  resume: "Turn the link back on",
  stopped: "Our team stopped this link: {note}. Write to us in Messages.",
  notSigned: "Your page opens once your framework agreement is signed (Contract page).",
  stats: { visits: "Page opens", orders: "Orders", won: "Signed", value: "Order value" },
  money: "For customers you bring yourself, your customer pays your own price and we keep only {pct}% (for customers we bring: {normal}%).",
  shown: "Packages on your page",
  shownEmpty: "No package is on your page yet. Turn your services into packages in the chat; each one shows here after our check (1 working day).",
  waiting: "Not on your page yet",
  wait: { draft: "in our check", rejected: "not listed: see our note", hidden: "paused by our team" },
  share: "Text to send your customers",
  shareText: "You can now order {company}'s services online, with contract, invoice and a quality check: {url}",
  pays: "Your customer pays {price} · you receive {you}",
  ask: "My sales link",
  chat: "Your sales link: {url}\nSend it to your own customers: they order there and get everything through us. {n} packages on it, {visits} page opens, {orders} orders so far. Our share for these customers: {pct}%.",
  chatOff: "Your sales link is {status}: {url}. Turn it on again on the Sales link page.",
  ordered: "🔗 {company} ordered «{title}» through your sales link ({price}). Our share: {pct}%. The job comes to you once the contract is signed and the deposit is paid.",
  month: "month",
  yourCustomer: "Your customer",
  page: {
    by: "{name} delivers its services through Legend Partner.",
    how: ["Order here in a few short steps.", "Contract and invoice come from Legend Partner; you pay by SEPA transfer.", "We check the work before it is delivered and stay your contact if anything goes wrong."],
    packages: "Services",
    empty: "{name} has no services ready to order online yet.",
    days: "{n} working days",
    once: "one-off",
    perMonth: "per month",
    choose: "Choose",
    chosen: "Chosen",
    from: "Based in {country}",
    off: "This page is not available.",
    legal: "Terms and privacy",
  },
};

const it: SalesLinkCopy = {
  nav: "Link di vendita",
  title: "Il vostro link di vendita",
  sub: "Mandate i vostri clienti a questo link dal sito, dalle email, dai social o dalle fatture. Vedono il vostro nome e i vostri pacchetti verificati, ordinano qui e ricevono tutto tramite noi: contratto, fattura, pagamento, controllo qualità e assistenza. Il lavoro lo fate voi.",
  copy: "Copia link",
  copyText: "Copia testo",
  copied: "Copiato",
  open: "Apri la mia pagina",
  status: { active: "Attivo", paused: "In pausa", stopped: "Fermato dal nostro team" },
  pause: "Metti in pausa",
  resume: "Riattiva il link",
  stopped: "Il nostro team ha fermato questo link: {note}. Scriveteci in Messaggi.",
  notSigned: "La pagina si apre quando l'accordo quadro è firmato (pagina Contratto).",
  stats: { visits: "Aperture", orders: "Ordini", won: "Firmati", value: "Valore ordini" },
  money: "Per i clienti che portate voi, il cliente paga il vostro prezzo e noi tratteniamo solo il {pct}% (per i clienti che portiamo noi: {normal}%).",
  shown: "Pacchetti sulla vostra pagina",
  shownEmpty: "Nessun pacchetto ancora sulla pagina. Trasformate i vostri servizi in pacchetti nella chat; ognuno appare qui dopo il nostro controllo (1 giorno lavorativo).",
  waiting: "Non ancora sulla pagina",
  wait: { draft: "in controllo", rejected: "non pubblicato: vedi la nostra nota", hidden: "in pausa dal nostro team" },
  share: "Testo da mandare ai clienti",
  shareText: "Ora potete ordinare online i servizi di {company}, con contratto, fattura e controllo qualità: {url}",
  pays: "Il cliente paga {price} · voi ricevete {you}",
  ask: "Il mio link di vendita",
  chat: "Il vostro link di vendita: {url}\nMandatelo ai vostri clienti: ordinano lì e ricevono tutto tramite noi. {n} pacchetti, {visits} aperture, {orders} ordini finora. La nostra quota per questi clienti: {pct}%.",
  chatOff: "Il vostro link di vendita è {status}: {url}. Riattivatelo nella pagina Link di vendita.",
  ordered: "🔗 {company} ha ordinato «{title}» tramite il vostro link ({price}). La nostra quota: {pct}%. Il lavoro arriva a voi dopo la firma del contratto e il pagamento dell'acconto.",
  month: "mese",
  yourCustomer: "Un vostro cliente",
  page: {
    by: "{name} offre i suoi servizi tramite Legend Partner.",
    how: ["Ordinate qui in pochi passi.", "Contratto e fattura arrivano da Legend Partner; pagate con bonifico SEPA.", "Controlliamo il lavoro prima della consegna e restiamo il vostro riferimento se qualcosa non va."],
    packages: "Servizi",
    empty: "{name} non ha ancora servizi ordinabili online.",
    days: "{n} giorni lavorativi",
    once: "una tantum",
    perMonth: "al mese",
    choose: "Scegli",
    chosen: "Scelto",
    from: "Sede: {country}",
    off: "Questa pagina non è disponibile.",
    legal: "Condizioni e privacy",
  },
};

const de: SalesLinkCopy = {
  nav: "Verkaufslink",
  title: "Ihr Verkaufslink",
  sub: "Schicken Sie Ihre eigenen Kunden über Website, E-Mails, Social Media oder Rechnungen zu diesem Link. Sie sehen Ihren Namen und Ihre geprüften Pakete, bestellen hier und bekommen alles über uns: Vertrag, Rechnung, Zahlung, Qualitätsprüfung und Support. Die Arbeit machen Sie.",
  copy: "Link kopieren",
  copyText: "Text kopieren",
  copied: "Kopiert",
  open: "Meine Seite öffnen",
  status: { active: "Aktiv", paused: "Pausiert", stopped: "Von unserem Team gestoppt" },
  pause: "Link pausieren",
  resume: "Link wieder einschalten",
  stopped: "Unser Team hat diesen Link gestoppt: {note}. Schreiben Sie uns unter Nachrichten.",
  notSigned: "Ihre Seite öffnet, sobald Ihr Rahmenvertrag unterschrieben ist (Seite Vertrag).",
  stats: { visits: "Seitenaufrufe", orders: "Bestellungen", won: "Unterschrieben", value: "Bestellwert" },
  money: "Bei Kunden, die Sie selbst bringen, zahlt der Kunde Ihren eigenen Preis und wir behalten nur {pct} % (bei Kunden, die wir bringen: {normal} %).",
  shown: "Pakete auf Ihrer Seite",
  shownEmpty: "Noch kein Paket auf Ihrer Seite. Machen Sie im Chat Pakete aus Ihren Leistungen; jedes erscheint nach unserer Prüfung (1 Werktag).",
  waiting: "Noch nicht auf Ihrer Seite",
  wait: { draft: "in Prüfung", rejected: "nicht gelistet: siehe unsere Notiz", hidden: "von unserem Team pausiert" },
  share: "Text für Ihre Kunden",
  shareText: "Sie können die Leistungen von {company} jetzt online bestellen, mit Vertrag, Rechnung und Qualitätsprüfung: {url}",
  pays: "Ihr Kunde zahlt {price} · Sie erhalten {you}",
  ask: "Mein Verkaufslink",
  chat: "Ihr Verkaufslink: {url}\nSchicken Sie ihn Ihren eigenen Kunden: Sie bestellen dort und bekommen alles über uns. {n} Pakete, {visits} Aufrufe, {orders} Bestellungen bisher. Unser Anteil bei diesen Kunden: {pct} %.",
  chatOff: "Ihr Verkaufslink ist {status}: {url}. Schalten Sie ihn auf der Seite Verkaufslink wieder ein.",
  ordered: "🔗 {company} hat «{title}» über Ihren Verkaufslink bestellt ({price}). Unser Anteil: {pct} %. Der Auftrag kommt zu Ihnen, sobald der Vertrag unterschrieben und die Anzahlung bezahlt ist.",
  month: "Monat",
  yourCustomer: "Ihr Kunde",
  page: {
    by: "{name} bietet seine Leistungen über Legend Partner an.",
    how: ["Bestellen Sie hier in wenigen kurzen Schritten.", "Vertrag und Rechnung kommen von Legend Partner; Zahlung per SEPA-Überweisung.", "Wir prüfen die Arbeit vor der Lieferung und bleiben Ihr Ansprechpartner, wenn etwas schiefgeht."],
    packages: "Leistungen",
    empty: "{name} hat noch keine online bestellbaren Leistungen.",
    days: "{n} Werktage",
    once: "einmalig",
    perMonth: "pro Monat",
    choose: "Auswählen",
    chosen: "Ausgewählt",
    from: "Sitz: {country}",
    off: "Diese Seite ist nicht verfügbar.",
    legal: "AGB und Datenschutz",
  },
};

const fa: SalesLinkCopy = {
  nav: "لینک فروش",
  title: "لینک فروش شما",
  sub: "مشتری‌های خودتان را از سایت، ایمیل، شبکه‌های اجتماعی یا فاکتورها به این لینک بفرستید. نام شما و بسته‌های بررسی‌شده‌تان را می‌بینند، همین‌جا سفارش می‌دهند و همه‌چیز را از طریق ما می‌گیرند: قرارداد، فاکتور، پرداخت، کنترل کیفیت و پشتیبانی. کار را شما انجام می‌دهید.",
  copy: "کپی لینک",
  copyText: "کپی متن",
  copied: "کپی شد",
  open: "باز کردن صفحه‌ی من",
  status: { active: "فعال", paused: "متوقف موقت", stopped: "متوقف‌شده توسط تیم ما" },
  pause: "توقف موقت لینک",
  resume: "روشن کردن دوباره‌ی لینک",
  stopped: "تیم ما این لینک را متوقف کرده است: {note}. در «پیام‌ها» به ما بنویسید.",
  notSigned: "صفحه‌ی شما بعد از امضای قرارداد همکاری باز می‌شود (صفحه‌ی قرارداد).",
  stats: { visits: "بازدید صفحه", orders: "سفارش", won: "امضاشده", value: "ارزش سفارش‌ها" },
  money: "برای مشتری‌هایی که خودتان می‌آورید، مشتری قیمت خود شما را می‌پردازد و ما فقط {pct}٪ برمی‌داریم (برای مشتری‌هایی که ما می‌آوریم: {normal}٪).",
  shown: "بسته‌های روی صفحه‌ی شما",
  shownEmpty: "هنوز بسته‌ای روی صفحه‌ی شما نیست. در چت خدماتتان را به بسته تبدیل کنید؛ هر بسته بعد از بررسی ما (۱ روز کاری) اینجا می‌آید.",
  waiting: "هنوز روی صفحه نیست",
  wait: { draft: "در حال بررسی ما", rejected: "منتشر نشد: یادداشت ما را ببینید", hidden: "متوقف‌شده توسط تیم ما" },
  share: "متن آماده برای مشتری‌ها",
  shareText: "حالا می‌توانید خدمات {company} را آنلاین سفارش دهید، با قرارداد، فاکتور و کنترل کیفیت: {url}",
  pays: "مشتری می‌پردازد {price} · شما دریافت می‌کنید {you}",
  ask: "لینک فروش من",
  chat: "لینک فروش شما: {url}\nآن را برای مشتری‌های خودتان بفرستید: آنجا سفارش می‌دهند و همه‌چیز را از طریق ما می‌گیرند. {n} بسته روی آن است، {visits} بازدید و {orders} سفارش تا امروز. سهم ما برای این مشتری‌ها: {pct}٪.",
  chatOff: "لینک فروش شما {status} است: {url}. در صفحه‌ی «لینک فروش» دوباره روشنش کنید.",
  ordered: "🔗 {company} «{title}» را از طریق لینک فروش شما سفارش داد ({price}). سهم ما: {pct}٪. کار بعد از امضای قرارداد و پرداخت پیش‌پرداخت به شما می‌رسد.",
  month: "ماه",
  yourCustomer: "مشتری شما",
  page: {
    by: "{name} خدماتش را از طریق Legend Partner ارائه می‌دهد.",
    how: ["همین‌جا در چند قدم کوتاه سفارش دهید.", "قرارداد و فاکتور از Legend Partner می‌آید؛ پرداخت با انتقال SEPA.", "کار را پیش از تحویل بررسی می‌کنیم و اگر مشکلی پیش آمد طرف حساب شما هستیم."],
    packages: "خدمات",
    empty: "{name} هنوز خدمتی برای سفارش آنلاین ندارد.",
    days: "{n} روز کاری",
    once: "یک‌باره",
    perMonth: "ماهانه",
    choose: "انتخاب",
    chosen: "انتخاب شد",
    from: "محل فعالیت: {country}",
    off: "این صفحه در دسترس نیست.",
    legal: "شرایط و حریم خصوصی",
  },
};

const ALL: Record<string, SalesLinkCopy> = { en, it, de, fa };
export const salesLinkCopy = (lang: string) => ALL[lang.slice(0, 2)] ?? en;
export const fill = (s: string, v: Record<string, string | number>) => s.replace(/\{(\w+)\}/g, (m, k) => (k in v ? String(v[k]) : m));
