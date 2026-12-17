/*
 * Packages from a company's Persona (Javad 2026-12-17): the chat questions, the card and the Face-tab section.
 * Customers and partners (suppliers) see the same words; only the "why" lines differ.
 */
export type OfferingsCopy = {
  ask: string;
  intro: string;
  first: string;
  q: { includes: string; outcome: string; forWhom: string; price: string };
  priceAgain: string;
  skip: string;
  done: { supplier: string; customer: string };
  card: { title: string; confirm: string; confirmed: string; remove: string; edit: string; missing: string; save: string; addNew: string };
  field: { title: string; includes: string; outcome: string; forWhom: string; price: string; days: string; model: string };
  model: Record<"fixed" | "monthly" | "hourly" | "quote", string>;
  status: Record<"draft" | "confirmed" | "review" | "live" | "rejected" | "hidden", string>;
  site: { outcome: string; includes: string; delivery: string; ours: string };
  pub: { on: string; off: string; hint: string; badge: string };
  section: { title: string; supplier: string; customer: string; make: string; chat: string; empty: string; note: string; made: string; nothing: string };
};

const en: OfferingsCopy = {
  ask: "Turn my services into packages",
  intro: "I found {n} services in your Persona and made a package card for each. A few short questions to complete them, one at a time.",
  first: "Tell me one service you offer, in one sentence (with price and days if you know them).",
  q: {
    includes: "«{t}»: what exactly is included? One item per line, or separated by commas.",
    outcome: "«{t}»: what result does the customer get? One sentence.",
    forWhom: "«{t}»: who is it for? (type of company, size, industry)",
    price: "«{t}»: your price and delivery time? For example: €600 fixed, 10 days, or €150 a month, 5 days.",
  },
  priceAgain: "I could not read a price and days. For example: €600 fixed, 10 days.",
  skip: "Skip",
  done: {
    supplier: "Your packages are ready. Check each one and press Confirm: after our check (1 working day) we offer it to our customers under our name, without your name, brand or contacts.",
    customer: "Your packages are ready. Check each one and press Confirm: they show what your company offers, and help us see where we can improve your processes.",
  },
  card: { title: "Your packages", confirm: "Confirm", confirmed: "Confirmed", remove: "Remove", edit: "Edit on the Persona page", missing: "Missing: {x}", save: "Save", addNew: "Add a package" },
  field: { title: "Name", includes: "What is included (one per line)", outcome: "Result for the customer", forWhom: "For whom", price: "Price (€)", days: "Delivery (days)", model: "Price type" },
  model: { fixed: "one-off", monthly: "per month", hourly: "per hour", quote: "on quote" },
  status: { draft: "Draft", confirmed: "Confirmed", review: "In our check", live: "Offered to our customers", rejected: "Not listed", hidden: "Paused" },
  site: { outcome: "Outcome:", includes: "What is included", delivery: "Delivery", ours: "Delivered and checked under our responsibility" },
  pub: { on: "Show to AI assistants", off: "Hide from AI assistants", hint: "Outside AI assistants looking for this service can find this package with your company name; requests reach you through us.", badge: "Visible to AI assistants" },
  section: {
    title: "Your packages",
    supplier: "Each service you offer as one clear package. Confirmed packages are offered to our customers under our name (white-label: your name, brand and contacts are never shown), after our check.",
    customer: "What your company offers, as clear packages. Only you and our team see them, unless you show one to AI assistants; they help us find where your processes can improve.",
    make: "Make packages from my Persona",
    chat: "Complete them in the chat",
    empty: "No packages yet.",
    note: "Our note",
    made: "{n} package cards made. Complete and confirm them below.",
    nothing: "Your Persona has no services yet. Add one below or tell the chat what you offer.",
  },
};

const it: OfferingsCopy = {
  ask: "Trasforma i miei servizi in pacchetti",
  intro: "Ho trovato {n} servizi nella vostra Persona e ho creato una scheda pacchetto per ciascuno. Qualche domanda breve per completarle, una alla volta.",
  first: "Ditemi un servizio che offrite, in una frase (con prezzo e giorni se li sapete).",
  q: {
    includes: "«{t}»: cosa è incluso esattamente? Una voce per riga, o separate da virgole.",
    outcome: "«{t}»: quale risultato ottiene il cliente? Una frase.",
    forWhom: "«{t}»: per chi è? (tipo di azienda, dimensione, settore)",
    price: "«{t}»: prezzo e tempi di consegna? Ad esempio: 600 € fisso, 10 giorni, oppure 150 € al mese, 5 giorni.",
  },
  priceAgain: "Non riesco a leggere prezzo e giorni. Ad esempio: 600 € fisso, 10 giorni.",
  skip: "Salta",
  done: {
    supplier: "I vostri pacchetti sono pronti. Controllateli e premete Conferma su ciascuno: dopo la nostra verifica (1 giorno lavorativo) li offriamo ai nostri clienti con il nostro nome, senza il vostro nome, marchio o contatti.",
    customer: "I vostri pacchetti sono pronti. Controllateli e premete Conferma: mostrano cosa offre la vostra azienda e ci aiutano a capire dove migliorare i vostri processi.",
  },
  card: { title: "I vostri pacchetti", confirm: "Conferma", confirmed: "Confermato", remove: "Rimuovi", edit: "Modifica nella pagina Persona", missing: "Manca: {x}", save: "Salva", addNew: "Aggiungi un pacchetto" },
  field: { title: "Nome", includes: "Cosa è incluso (una voce per riga)", outcome: "Risultato per il cliente", forWhom: "Per chi", price: "Prezzo (€)", days: "Consegna (giorni)", model: "Tipo di prezzo" },
  model: { fixed: "una tantum", monthly: "al mese", hourly: "all'ora", quote: "su preventivo" },
  status: { draft: "Bozza", confirmed: "Confermato", review: "In verifica da noi", live: "Offerto ai nostri clienti", rejected: "Non pubblicato", hidden: "In pausa" },
  site: { outcome: "Risultato:", includes: "Cosa è incluso", delivery: "Consegna", ours: "Consegnato e controllato sotto la nostra responsabilità" },
  pub: { on: "Mostra agli assistenti AI", off: "Nascondi agli assistenti AI", hint: "Gli assistenti AI esterni che cercano questo servizio possono trovare il pacchetto con il nome della vostra azienda; le richieste vi arrivano tramite noi.", badge: "Visibile agli assistenti AI" },
  section: {
    title: "I vostri pacchetti",
    supplier: "Ogni servizio che offrite come un pacchetto chiaro. I pacchetti confermati vengono offerti ai nostri clienti con il nostro nome (white-label: il vostro nome, marchio e contatti non compaiono mai), dopo la nostra verifica.",
    customer: "Cosa offre la vostra azienda, in pacchetti chiari. Li vedete solo voi e il nostro team, salvo quelli che mostrate agli assistenti AI; ci aiutano a capire dove i vostri processi possono migliorare.",
    make: "Crea pacchetti dalla mia Persona",
    chat: "Completali in chat",
    empty: "Nessun pacchetto per ora.",
    note: "Nostra nota",
    made: "{n} schede pacchetto create. Completatele e confermatele qui sotto.",
    nothing: "La vostra Persona non ha ancora servizi. Aggiungetene uno qui sotto o ditelo in chat.",
  },
};

const de: OfferingsCopy = {
  ask: "Meine Leistungen als Pakete anlegen",
  intro: "Ich habe {n} Leistungen in Ihrer Persona gefunden und für jede eine Paketkarte angelegt. Ein paar kurze Fragen, um sie zu vervollständigen, eine nach der anderen.",
  first: "Nennen Sie mir eine Leistung, die Sie anbieten, in einem Satz (mit Preis und Tagen, falls bekannt).",
  q: {
    includes: "«{t}»: Was genau ist enthalten? Ein Punkt pro Zeile oder durch Kommas getrennt.",
    outcome: "«{t}»: Welches Ergebnis bekommt der Kunde? Ein Satz.",
    forWhom: "«{t}»: Für wen ist es? (Art der Firma, Größe, Branche)",
    price: "«{t}»: Ihr Preis und die Lieferzeit? Zum Beispiel: 600 € fest, 10 Tage, oder 150 € im Monat, 5 Tage.",
  },
  priceAgain: "Ich konnte Preis und Tage nicht lesen. Zum Beispiel: 600 € fest, 10 Tage.",
  skip: "Überspringen",
  done: {
    supplier: "Ihre Pakete sind fertig. Prüfen Sie jedes und drücken Sie Bestätigen: nach unserer Prüfung (1 Werktag) bieten wir es unseren Kunden unter unserem Namen an, ohne Ihren Namen, Ihre Marke oder Kontakte.",
    customer: "Ihre Pakete sind fertig. Prüfen Sie jedes und drücken Sie Bestätigen: sie zeigen, was Ihre Firma anbietet, und helfen uns zu sehen, wo wir Ihre Abläufe verbessern können.",
  },
  card: { title: "Ihre Pakete", confirm: "Bestätigen", confirmed: "Bestätigt", remove: "Entfernen", edit: "Auf der Persona-Seite bearbeiten", missing: "Fehlt: {x}", save: "Speichern", addNew: "Paket hinzufügen" },
  field: { title: "Name", includes: "Was enthalten ist (ein Punkt pro Zeile)", outcome: "Ergebnis für den Kunden", forWhom: "Für wen", price: "Preis (€)", days: "Lieferung (Tage)", model: "Preisart" },
  model: { fixed: "einmalig", monthly: "pro Monat", hourly: "pro Stunde", quote: "auf Angebot" },
  status: { draft: "Entwurf", confirmed: "Bestätigt", review: "In unserer Prüfung", live: "Unseren Kunden angeboten", rejected: "Nicht gelistet", hidden: "Pausiert" },
  site: { outcome: "Ergebnis:", includes: "Was enthalten ist", delivery: "Lieferung", ours: "Geliefert und geprüft in unserer Verantwortung" },
  pub: { on: "Für KI-Assistenten sichtbar machen", off: "Vor KI-Assistenten verbergen", hint: "Externe KI-Assistenten, die diese Leistung suchen, finden das Paket mit Ihrem Firmennamen; Anfragen erreichen Sie über uns.", badge: "Für KI-Assistenten sichtbar" },
  section: {
    title: "Ihre Pakete",
    supplier: "Jede Leistung als ein klares Paket. Bestätigte Pakete bieten wir unseren Kunden unter unserem Namen an (White-Label: Ihr Name, Ihre Marke und Kontakte erscheinen nie), nach unserer Prüfung.",
    customer: "Was Ihre Firma anbietet, als klare Pakete. Nur Sie und unser Team sehen sie, außer Sie zeigen eines KI-Assistenten; sie helfen uns zu erkennen, wo Ihre Abläufe besser werden können.",
    make: "Pakete aus meiner Persona erstellen",
    chat: "Im Chat vervollständigen",
    empty: "Noch keine Pakete.",
    note: "Unsere Notiz",
    made: "{n} Paketkarten erstellt. Unten vervollständigen und bestätigen.",
    nothing: "Ihre Persona hat noch keine Leistungen. Fügen Sie unten eine hinzu oder sagen Sie es dem Chat.",
  },
};

const fa: OfferingsCopy = {
  ask: "خدماتم را به بسته تبدیل کن",
  intro: "{n} خدمت در پرسونای شما پیدا کردم و برای هر کدام یک کارت بسته ساختم. چند سؤال کوتاه برای کامل کردنشان، یکی‌یکی.",
  first: "یکی از خدماتی را که ارائه می‌دهید در یک جمله بگویید (اگر می‌دانید با قیمت و تعداد روز).",
  q: {
    includes: "«{t}»: دقیقاً چه چیزهایی شامل می‌شود؟ هر مورد در یک خط، یا با ویرگول جدا کنید.",
    outcome: "«{t}»: مشتری چه نتیجه‌ای می‌گیرد؟ در یک جمله.",
    forWhom: "«{t}»: برای چه کسانی است؟ (نوع شرکت، اندازه، صنعت)",
    price: "«{t}»: قیمت و زمان تحویل؟ مثلاً: ۶۰۰ یورو ثابت، ۱۰ روز، یا ۱۵۰ یورو در ماه، ۵ روز.",
  },
  priceAgain: "قیمت و تعداد روز را نتوانستم بخوانم. مثلاً: ۶۰۰ یورو ثابت، ۱۰ روز.",
  skip: "رد شو",
  done: {
    supplier: "بسته‌های شما آماده است. هر کدام را بررسی کنید و «تأیید» را بزنید: بعد از بررسی ما (۱ روز کاری) آن را با نام خودمان به مشتری‌هایمان عرضه می‌کنیم، بدون نام، برند یا راه تماس شما.",
    customer: "بسته‌های شما آماده است. هر کدام را بررسی کنید و «تأیید» را بزنید: نشان می‌دهند شرکت شما چه ارائه می‌دهد و به ما کمک می‌کنند ببینیم کجای فرآیندهایتان را می‌شود بهتر کرد.",
  },
  card: { title: "بسته‌های شما", confirm: "تأیید", confirmed: "تأیید شد", remove: "حذف", edit: "ویرایش در صفحه‌ی پرسونا", missing: "کم دارد: {x}", save: "ذخیره", addNew: "افزودن بسته" },
  field: { title: "نام", includes: "چه چیزهایی شامل است (هر مورد یک خط)", outcome: "نتیجه برای مشتری", forWhom: "برای چه کسانی", price: "قیمت (یورو)", days: "تحویل (روز)", model: "نوع قیمت" },
  model: { fixed: "یک‌باره", monthly: "ماهانه", hourly: "ساعتی", quote: "با استعلام" },
  status: { draft: "پیش‌نویس", confirmed: "تأیید شد", review: "در بررسی ما", live: "به مشتری‌های ما عرضه می‌شود", rejected: "منتشر نشد", hidden: "متوقف" },
  site: { outcome: "نتیجه:", includes: "چه چیزهایی شامل است", delivery: "تحویل", ours: "تحویل و کنترل کیفیت با مسئولیت ما" },
  pub: { on: "نمایش به دستیارهای هوش مصنوعی", off: "پنهان از دستیارهای هوش مصنوعی", hint: "دستیارهای هوش مصنوعی بیرونی که دنبال این خدمت هستند، این بسته را با نام شرکت شما پیدا می‌کنند؛ درخواست‌ها از طریق ما به شما می‌رسد.", badge: "قابل دیدن برای دستیارهای هوش مصنوعی" },
  section: {
    title: "بسته‌های شما",
    supplier: "هر خدمت شما به شکل یک بسته‌ی روشن. بسته‌های تأییدشده بعد از بررسی ما با نام خودمان به مشتری‌هایمان عرضه می‌شوند (وایت‌لیبل: نام، برند و راه تماس شما هرگز نشان داده نمی‌شود).",
    customer: "آنچه شرکت شما ارائه می‌دهد، به شکل بسته‌های روشن. فقط شما و تیم ما آن‌ها را می‌بینیم، مگر بسته‌ای را برای دستیارهای هوش مصنوعی نمایش دهید؛ به ما کمک می‌کنند ببینیم کجای فرآیندهایتان را می‌شود بهتر کرد.",
    make: "از پرسونای من بسته بساز",
    chat: "در چت کاملشان کن",
    empty: "هنوز بسته‌ای نیست.",
    note: "یادداشت ما",
    made: "{n} کارت بسته ساخته شد. پایین کامل و تأییدشان کنید.",
    nothing: "پرسونای شما هنوز خدمتی ندارد. پایین یکی اضافه کنید یا در چت بگویید چه ارائه می‌دهید.",
  },
};

const dictionaries: Record<string, OfferingsCopy> = { en, it, de, fa };
export const offeringsCopy = (lang: string): OfferingsCopy => dictionaries[lang.slice(0, 2)] ?? en;
