// Chat workspace text (Javad 2026-12-15): the Claude-style home of the customer dashboard and the partner portal.
// One dictionary per language; customer and partner words side by side. Results, never tools.

type Tile = { icon: string; title: string; ask: string };

const en = {
  greet: { morning: "Good morning, {name}", afternoon: "Good afternoon, {name}", evening: "Good evening, {name}" },
  sub: {
    portal: "Ask anything, send us files, see your contract and pay: all in this conversation.",
    partner: "Your work with us in one conversation: offers, files, contract and payments.",
  },
  tiles: {
    portal: [
      { icon: "✋", title: "What is waiting for me?", ask: "What is waiting for me?" },
      { icon: "📈", title: "Our results", ask: "How much did we get back this month?" },
      { icon: "🧾", title: "Invoices and payments", ask: "Show my invoices and how to pay" },
      { icon: "📝", title: "My contract", ask: "Show my contract" },
      { icon: "📁", title: "Files between us", ask: "Show the files between us" },
      { icon: "💡", title: "What can you do for us?", ask: "What can you do for a company like ours?" },
    ] as Tile[],
    partner: [
      { icon: "☀️", title: "What should I do today?", ask: "What should I do today?" },
      { icon: "🤝", title: "How we work together", ask: "How can we work together?" },
      { icon: "📥", title: "New offers", ask: "Are there new offers?" },
      { icon: "💶", title: "Payments", ask: "How much have I earned this month?" },
      { icon: "📝", title: "My contract", ask: "Show my contract" },
      { icon: "📁", title: "Files between us", ask: "Show the files between us" },
    ] as Tile[],
  },
  waiting: "Waiting for you",
  placeholder: { portal: "Message us: a question, a problem, or drop a file", partner: "Message us: a question, an offer, or drop a file" },
  attach: "Add a file",
  drop: "Drop the file to send it to the team",
  newChat: "New conversation",
  fold: { menuHide: "Collapse the menu", menuShow: "Expand the menu", chatsHide: "Hide conversations", chatsShow: "Show conversations", personaHide: "Hide the Persona panel", personaShow: "Show the Persona panel" },
  recent: "Recent",
  you: "You",
  disclosure: { portal: "AI assistant: it can make mistakes. Contracts, payments and anything that changes your service always wait for your button, and our team sees every request.", partner: "AI assistant: it can make mistakes. Offers, contracts and payouts always wait for your button, and our team sees every request." },
  fileGot: "Received «{name}». Our team is told now and answers within one working day.",
  fileBad: "This file is not accepted: PDF, image, Word, Excel or text, up to 10 MB.",
  files: { title: "Files between us", in: "You sent", out: "From us", none: "No files yet. Drop one here or press + to send it.", open: "Open" },
  filesReply: "Here are the files between us. Drop a new one into the chat to send it.",
  filesNone: "No files between us yet. Drop a file into the chat or press + and our team gets it at once.",
  contracts: { reply: "Your contract:", none: "There is no contract yet. It is sent here as soon as you order a result.", sign: "Read and sign", open: "Open", signed: "Signed on {d}", toSign: "Waiting for your signature" },
  invoices: { reply: "Your payments:", none: "Nothing to pay right now. Each payment request appears here with the bank details.", pay: "Pay by bank transfer", paid: "Paid", copy: "Copy", copied: "Copied" },
  about: "We are {name}: we find the right solution for a problem of your company, have it set up by vetted specialists and stay responsible for the result, for a fixed monthly fee. Tell me what costs you time or money and I will show what fits.",
  teach: { title: "Teach your Persona from this file?", sub: "We read it and suggest facts for your company file (offers, customers, costs, contracts, deadlines). Nothing is saved until you keep it.", go: "Read it for my Persona", done: "{n} facts suggested. Check them and keep what is right:", none: "Nothing new found in this file. The team still has it.", team: "Our team reads this file and adds the facts within one working day; you confirm them in your company file.", open: "Check the suggestions" },
  partner: {
    collaborate: "This is how we work together, and what we still need from you:",
    profile: { title: "Your partner profile", skills: "Skills", services: "Your services", capacity: "Parallel jobs", contract: "Framework agreement", iban: "Bank account for payouts", docs: "Documents", ok: "done", missing: "Still missing", none: "Nothing missing: you get offers that match your skills.", add: "Tell me" },
    asks: { contract: "Sign the framework agreement", iban: "Add my bank account", services: "I want to add a service I offer", docs: "Add my documents" } as Record<string, string>,
    serviceCheck: "Here is the service as I understood it. Check it and add it to your profile:",
    serviceAsk: "Tell me the service in one sentence: what you deliver, the price and in how many days. For example: \"Website contact form to CRM, fixed €300, 5 days\".",
    service: { title: "Add this service to your profile?", add: "Add service", added: "Added. Matching offers now consider it.", price: { fixed: "fixed", hourly: "per hour", monthly: "per month" } as Record<string, string>, days: "{n} days" },
    payouts: "Payouts go by bank transfer once a delivery is accepted.",
  },
};

export type WorkspaceCopy = typeof en;

const it: WorkspaceCopy = {
  greet: { morning: "Buongiorno, {name}", afternoon: "Buon pomeriggio, {name}", evening: "Buonasera, {name}" },
  sub: {
    portal: "Chiedete qualsiasi cosa, inviateci file, vedete il contratto e pagate: tutto in questa conversazione.",
    partner: "Il tuo lavoro con noi in un'unica conversazione: offerte, file, contratto e pagamenti.",
  },
  tiles: {
    portal: [
      { icon: "✋", title: "Cosa aspetta una mia risposta?", ask: "Cosa aspetta una mia risposta?" },
      { icon: "📈", title: "I nostri risultati", ask: "Quanto abbiamo recuperato questo mese?" },
      { icon: "🧾", title: "Fatture e pagamenti", ask: "Mostrami le fatture e come pagare" },
      { icon: "📝", title: "Il mio contratto", ask: "Mostrami il contratto" },
      { icon: "📁", title: "File condivisi", ask: "Mostrami i file condivisi" },
      { icon: "💡", title: "Cosa potete fare per noi?", ask: "Cosa potete fare per un'azienda come la nostra?" },
    ],
    partner: [
      { icon: "☀️", title: "Cosa devo fare oggi?", ask: "Cosa devo fare oggi?" },
      { icon: "🤝", title: "Come lavoriamo insieme", ask: "Come possiamo collaborare?" },
      { icon: "📥", title: "Nuove offerte", ask: "Ci sono nuove offerte?" },
      { icon: "💶", title: "Pagamenti", ask: "Quanto ho guadagnato questo mese?" },
      { icon: "📝", title: "Il mio contratto", ask: "Mostrami il contratto" },
      { icon: "📁", title: "File condivisi", ask: "Mostrami i file condivisi" },
    ],
  },
  waiting: "Da fare",
  placeholder: { portal: "Scriveteci: una domanda, un problema, oppure trascinate un file", partner: "Scrivici: una domanda, un'offerta, oppure trascina un file" },
  attach: "Aggiungi un file",
  drop: "Rilascia il file per inviarlo al team",
  newChat: "Nuova conversazione",
  fold: { menuHide: "Riduci il menu", menuShow: "Espandi il menu", chatsHide: "Nascondi le conversazioni", chatsShow: "Mostra le conversazioni", personaHide: "Nascondi il pannello Persona", personaShow: "Mostra il pannello Persona" },
  recent: "Recenti",
  you: "Voi",
  disclosure: { portal: "Assistente AI: può sbagliare. Contratti, pagamenti e ogni modifica al servizio aspettano sempre il vostro clic, e il nostro team vede ogni richiesta.", partner: "Assistente AI: può sbagliare. Offerte, contratti e pagamenti aspettano sempre il tuo clic, e il nostro team vede ogni richiesta." },
  fileGot: "Ricevuto «{name}». Il team viene avvisato subito e risponde entro un giorno lavorativo.",
  fileBad: "Questo file non è accettato: PDF, immagine, Word, Excel o testo, fino a 10 MB.",
  files: { title: "File condivisi", in: "Inviato da voi", out: "Da noi", none: "Ancora nessun file. Trascinatene uno qui o premete + per inviarlo.", open: "Apri" },
  filesReply: "Ecco i file condivisi. Trascinatene uno nuovo nella chat per inviarlo.",
  filesNone: "Ancora nessun file condiviso. Trascinate un file nella chat o premete + e il team lo riceve subito.",
  contracts: { reply: "Il vostro contratto:", none: "Non c'è ancora un contratto. Arriva qui non appena ordinate un risultato.", sign: "Leggi e firma", open: "Apri", signed: "Firmato il {d}", toSign: "In attesa della vostra firma" },
  invoices: { reply: "I vostri pagamenti:", none: "Nulla da pagare in questo momento. Ogni richiesta di pagamento compare qui con i dati bancari.", pay: "Paga con bonifico", paid: "Pagata", copy: "Copia", copied: "Copiato" },
  about: "Siamo {name}: troviamo la soluzione giusta per un problema della vostra azienda, la facciamo realizzare da specialisti selezionati e rispondiamo del risultato, con un canone mensile fisso. Ditemi cosa vi costa tempo o denaro e vi mostro cosa fa al caso vostro.",
  teach: { title: "Insegnare questo file alla vostra Persona?", sub: "Lo leggiamo e proponiamo i fatti per il fascicolo aziendale (offerte, clienti, costi, contratti, scadenze). Nulla viene salvato finché non lo confermate.", go: "Leggilo per la mia Persona", done: "{n} fatti proposti. Controllateli e tenete quelli giusti:", none: "Nessun fatto nuovo in questo file. Il team lo ha comunque.", team: "Il team legge il file e aggiunge i fatti entro un giorno lavorativo; voi li confermate nel fascicolo.", open: "Controlla le proposte" },
  partner: {
    collaborate: "Ecco come lavoriamo insieme e cosa ci serve ancora da te:",
    profile: { title: "Il tuo profilo partner", skills: "Competenze", services: "I tuoi servizi", capacity: "Lavori in parallelo", contract: "Contratto quadro", iban: "Conto per i pagamenti", docs: "Documenti", ok: "fatto", missing: "Manca ancora", none: "Non manca nulla: ricevi le offerte adatte alle tue competenze.", add: "Dimmelo" },
    asks: { contract: "Firma il contratto quadro", iban: "Aggiungi il mio conto bancario", services: "Voglio aggiungere un servizio che offro", docs: "Aggiungi i miei documenti" },
    serviceCheck: "Ecco il servizio come l'ho capito. Controllalo e aggiungilo al profilo:",
    serviceAsk: "Descrivi il servizio in una frase: cosa consegni, il prezzo e in quanti giorni. Per esempio: \"Modulo contatti del sito collegato al CRM, 300 € fisso, 5 giorni\".",
    service: { title: "Aggiungere questo servizio al tuo profilo?", add: "Aggiungi servizio", added: "Aggiunto. Le offerte ora ne tengono conto.", price: { fixed: "fisso", hourly: "all'ora", monthly: "al mese" }, days: "{n} giorni" },
    payouts: "I pagamenti partono con bonifico quando la consegna è accettata.",
  },
};

const de: WorkspaceCopy = {
  greet: { morning: "Guten Morgen, {name}", afternoon: "Guten Tag, {name}", evening: "Guten Abend, {name}" },
  sub: {
    portal: "Fragen Sie alles, senden Sie uns Dateien, sehen Sie Ihren Vertrag und zahlen Sie: alles in diesem Gespräch.",
    partner: "Ihre Arbeit mit uns in einem Gespräch: Angebote, Dateien, Vertrag und Zahlungen.",
  },
  tiles: {
    portal: [
      { icon: "✋", title: "Was wartet auf mich?", ask: "Was wartet auf mich?" },
      { icon: "📈", title: "Unsere Ergebnisse", ask: "Wie viel haben wir diesen Monat zurückgewonnen?" },
      { icon: "🧾", title: "Rechnungen und Zahlungen", ask: "Zeig mir meine Rechnungen und wie ich zahle" },
      { icon: "📝", title: "Mein Vertrag", ask: "Zeig mir meinen Vertrag" },
      { icon: "📁", title: "Gemeinsame Dateien", ask: "Zeig mir die gemeinsamen Dateien" },
      { icon: "💡", title: "Was können Sie für uns tun?", ask: "Was können Sie für ein Unternehmen wie unseres tun?" },
    ],
    partner: [
      { icon: "☀️", title: "Was steht heute an?", ask: "Was steht heute an?" },
      { icon: "🤝", title: "So arbeiten wir zusammen", ask: "Wie können wir zusammenarbeiten?" },
      { icon: "📥", title: "Neue Angebote", ask: "Gibt es neue Angebote?" },
      { icon: "💶", title: "Zahlungen", ask: "Wie viel habe ich diesen Monat verdient?" },
      { icon: "📝", title: "Mein Vertrag", ask: "Zeig mir meinen Vertrag" },
      { icon: "📁", title: "Gemeinsame Dateien", ask: "Zeig mir die gemeinsamen Dateien" },
    ],
  },
  waiting: "Wartet auf Sie",
  placeholder: { portal: "Schreiben Sie uns: eine Frage, ein Problem, oder ziehen Sie eine Datei hierher", partner: "Schreiben Sie uns: eine Frage, ein Angebot, oder ziehen Sie eine Datei hierher" },
  attach: "Datei hinzufügen",
  drop: "Datei loslassen, um sie an das Team zu senden",
  newChat: "Neues Gespräch",
  fold: { menuHide: "Menü einklappen", menuShow: "Menü ausklappen", chatsHide: "Gespräche ausblenden", chatsShow: "Gespräche einblenden", personaHide: "Persona-Bereich ausblenden", personaShow: "Persona-Bereich einblenden" },
  recent: "Zuletzt",
  you: "Sie",
  disclosure: { portal: "KI-Assistent: Er kann sich irren. Verträge, Zahlungen und jede Änderung an Ihrem Service warten immer auf Ihren Klick, und unser Team sieht jede Anfrage.", partner: "KI-Assistent: Er kann sich irren. Angebote, Verträge und Auszahlungen warten immer auf Ihren Klick, und unser Team sieht jede Anfrage." },
  fileGot: "«{name}» erhalten. Unser Team wird sofort informiert und antwortet innerhalb eines Werktags.",
  fileBad: "Diese Datei wird nicht angenommen: PDF, Bild, Word, Excel oder Text, bis 10 MB.",
  files: { title: "Gemeinsame Dateien", in: "Von Ihnen", out: "Von uns", none: "Noch keine Dateien. Ziehen Sie eine hierher oder drücken Sie +.", open: "Öffnen" },
  filesReply: "Hier sind die gemeinsamen Dateien. Ziehen Sie eine neue in den Chat, um sie zu senden.",
  filesNone: "Noch keine gemeinsamen Dateien. Ziehen Sie eine Datei in den Chat oder drücken Sie +, und unser Team erhält sie sofort.",
  contracts: { reply: "Ihr Vertrag:", none: "Noch kein Vertrag. Er kommt hierher, sobald Sie ein Ergebnis bestellen.", sign: "Lesen und unterschreiben", open: "Öffnen", signed: "Unterschrieben am {d}", toSign: "Wartet auf Ihre Unterschrift" },
  invoices: { reply: "Ihre Zahlungen:", none: "Derzeit ist nichts zu zahlen. Jede Zahlungsaufforderung erscheint hier mit den Bankdaten.", pay: "Per Überweisung zahlen", paid: "Bezahlt", copy: "Kopieren", copied: "Kopiert" },
  about: "Wir sind {name}: Wir finden die passende Lösung für ein Problem Ihres Unternehmens, lassen sie von geprüften Spezialisten umsetzen und stehen für das Ergebnis ein, zu einer festen Monatsgebühr. Sagen Sie mir, was Sie Zeit oder Geld kostet, und ich zeige Ihnen, was passt.",
  teach: { title: "Ihrer Persona diese Datei beibringen?", sub: "Wir lesen sie und schlagen Fakten für Ihre Firmenakte vor (Angebote, Kunden, Kosten, Verträge, Fristen). Nichts wird gespeichert, bevor Sie es bestätigen.", go: "Für meine Persona lesen", done: "{n} Fakten vorgeschlagen. Prüfen Sie sie und behalten Sie die richtigen:", none: "Keine neuen Fakten in dieser Datei. Das Team hat sie trotzdem.", team: "Unser Team liest die Datei und ergänzt die Fakten innerhalb eines Werktags; Sie bestätigen sie in Ihrer Firmenakte.", open: "Vorschläge prüfen" },
  partner: {
    collaborate: "So arbeiten wir zusammen, und das brauchen wir noch von Ihnen:",
    profile: { title: "Ihr Partnerprofil", skills: "Fähigkeiten", services: "Ihre Leistungen", capacity: "Parallele Aufträge", contract: "Rahmenvertrag", iban: "Konto für Auszahlungen", docs: "Dokumente", ok: "erledigt", missing: "Fehlt noch", none: "Es fehlt nichts: Sie erhalten passende Angebote.", add: "Sagen Sie es mir" },
    asks: { contract: "Rahmenvertrag unterschreiben", iban: "Mein Bankkonto hinzufügen", services: "Ich möchte eine Leistung hinzufügen", docs: "Meine Dokumente hinzufügen" },
    serviceCheck: "So habe ich die Leistung verstanden. Prüfen Sie sie und fügen Sie sie Ihrem Profil hinzu:",
    serviceAsk: "Beschreiben Sie die Leistung in einem Satz: was Sie liefern, den Preis und in wie vielen Tagen. Zum Beispiel: „Kontaktformular der Website ans CRM anbinden, 300 € fest, 5 Tage“.",
    service: { title: "Diese Leistung Ihrem Profil hinzufügen?", add: "Leistung hinzufügen", added: "Hinzugefügt. Angebote berücksichtigen sie jetzt.", price: { fixed: "fest", hourly: "pro Stunde", monthly: "pro Monat" }, days: "{n} Tage" },
    payouts: "Auszahlungen gehen per Überweisung, sobald eine Lieferung angenommen ist.",
  },
};

const fa: WorkspaceCopy = {
  greet: { morning: "صبح بخیر، {name}", afternoon: "عصر بخیر، {name}", evening: "شب بخیر، {name}" },
  sub: {
    portal: "هر سؤالی دارید بپرسید، فایل بفرستید، قرارداد را ببینید و پرداخت کنید: همه در همین گفتگو.",
    partner: "همهٔ کار شما با ما در یک گفتگو: پیشنهادها، فایل‌ها، قرارداد و پرداخت‌ها.",
  },
  tiles: {
    portal: [
      { icon: "✋", title: "چه چیزی منتظر من است؟", ask: "چه چیزی منتظر تأیید من است؟" },
      { icon: "📈", title: "نتایج ما", ask: "این ماه چقدر برگشت؟" },
      { icon: "🧾", title: "فاکتورها و پرداخت", ask: "فاکتورهایم و روش پرداخت را نشان بده" },
      { icon: "📝", title: "قرارداد من", ask: "قراردادم را نشان بده" },
      { icon: "📁", title: "فایل‌های مشترک", ask: "فایل‌های مشترک را نشان بده" },
      { icon: "💡", title: "برای ما چه کاری می‌کنید؟", ask: "برای شرکتی مثل ما چه کاری می‌توانید بکنید؟" },
    ],
    partner: [
      { icon: "☀️", title: "امروز چه کار کنم؟", ask: "امروز چه کار کنم؟" },
      { icon: "🤝", title: "چطور با هم کار می‌کنیم", ask: "چطور می‌توانیم با هم همکاری کنیم؟" },
      { icon: "📥", title: "پیشنهادهای تازه", ask: "پیشنهاد تازه‌ای هست؟" },
      { icon: "💶", title: "پرداخت‌ها", ask: "این ماه چقدر درآمد داشتم؟" },
      { icon: "📝", title: "قرارداد من", ask: "قراردادم را نشان بده" },
      { icon: "📁", title: "فایل‌های مشترک", ask: "فایل‌های مشترک را نشان بده" },
    ],
  },
  waiting: "منتظر شما",
  placeholder: { portal: "برای ما بنویسید: سؤال، مشکل، یا فایلی را اینجا بکشید", partner: "برای ما بنویسید: سؤال، پیشنهاد، یا فایلی را اینجا بکشید" },
  attach: "افزودن فایل",
  drop: "فایل را رها کنید تا برای تیم فرستاده شود",
  newChat: "گفتگوی تازه",
  fold: { menuHide: "جمع کردن منو", menuShow: "باز کردن منو", chatsHide: "پنهان کردن گفتگوها", chatsShow: "نمایش گفتگوها", personaHide: "پنهان کردن پنل پرسونا", personaShow: "نمایش پنل پرسونا" },
  recent: "اخیر",
  you: "شما",
  disclosure: { portal: "دستیار هوش مصنوعی: ممکن است اشتباه کند. قرارداد، پرداخت و هر تغییری در سرویس شما همیشه منتظر کلیک خود شماست و تیم ما هر درخواست را می‌بیند.", partner: "دستیار هوش مصنوعی: ممکن است اشتباه کند. پیشنهادها، قرارداد و پرداخت‌ها همیشه منتظر کلیک خود شماست و تیم ما هر درخواست را می‌بیند." },
  fileGot: "«{name}» رسید. تیم ما همین حالا خبردار می‌شود و تا یک روز کاری پاسخ می‌دهد.",
  fileBad: "این فایل پذیرفته نمی‌شود: PDF، تصویر، Word، Excel یا متن، تا ۱۰ مگابایت.",
  files: { title: "فایل‌های مشترک", in: "از طرف شما", out: "از طرف ما", none: "هنوز فایلی نیست. فایلی را اینجا بکشید یا + را بزنید.", open: "باز کردن" },
  filesReply: "این‌ها فایل‌های مشترک ما هستند. برای فرستادن فایل تازه، آن را در گفتگو بکشید.",
  filesNone: "هنوز فایل مشترکی نداریم. فایلی را در گفتگو بکشید یا + را بزنید تا تیم ما فوراً آن را بگیرد.",
  contracts: { reply: "قرارداد شما:", none: "هنوز قراردادی نیست. به محض سفارش یک نتیجه، قرارداد اینجا می‌آید.", sign: "خواندن و امضا", open: "باز کردن", signed: "امضاشده در {d}", toSign: "منتظر امضای شما" },
  invoices: { reply: "پرداخت‌های شما:", none: "فعلاً پرداختی لازم نیست. هر درخواست پرداخت با مشخصات بانکی اینجا نمایش داده می‌شود.", pay: "پرداخت با حواله بانکی", paid: "پرداخت‌شده", copy: "کپی", copied: "کپی شد" },
  about: "ما {name} هستیم: برای مشکل شرکت شما راه‌حل درست را پیدا می‌کنیم، آن را با متخصصان بررسی‌شده اجرا می‌کنیم و مسئولیت نتیجه را با یک هزینهٔ ماهانهٔ ثابت می‌پذیریم. بگویید چه چیزی برایتان وقت یا پول هزینه دارد تا راه‌حل مناسب را نشان دهم.",
  teach: { title: "این فایل به پرسونای شما یاد داده شود؟", sub: "آن را می‌خوانیم و واقعیت‌هایی برای پروندهٔ شرکت پیشنهاد می‌کنیم (پیشنهادها، مشتریان، هزینه‌ها، قراردادها، مهلت‌ها). تا شما تأیید نکنید چیزی ذخیره نمی‌شود.", go: "برای پرسونای من بخوان", done: "{n} واقعیت پیشنهاد شد. بررسی کنید و موارد درست را نگه دارید:", none: "در این فایل چیز تازه‌ای پیدا نشد. فایل به هر حال نزد تیم است.", team: "تیم ما فایل را می‌خواند و تا یک روز کاری واقعیت‌ها را اضافه می‌کند؛ شما در پروندهٔ شرکت تأییدشان می‌کنید.", open: "بررسی پیشنهادها" },
  partner: {
    collaborate: "روش همکاری ما این است و این موارد را هنوز از شما لازم داریم:",
    profile: { title: "پروفایل همکاری شما", skills: "مهارت‌ها", services: "خدمات شما", capacity: "کار هم‌زمان", contract: "قرارداد چارچوب", iban: "حساب بانکی برای پرداخت", docs: "مدارک", ok: "انجام شد", missing: "هنوز لازم است", none: "چیزی کم نیست: پیشنهادهای متناسب با مهارت‌هایتان را می‌گیرید.", add: "بگویم" },
    asks: { contract: "امضای قرارداد چارچوب", iban: "افزودن حساب بانکی", services: "می‌خواهم خدمتی را که ارائه می‌دهم اضافه کنم", docs: "افزودن مدارک" },
    serviceCheck: "خدمت را این‌طور فهمیدم. بررسی کنید و به پروفایل اضافه کنید:",
    serviceAsk: "خدمت را در یک جمله بگویید: چه چیزی تحویل می‌دهید، قیمت و در چند روز. مثلاً: «اتصال فرم تماس سایت به CRM، ۳۰۰ یورو ثابت، ۵ روز».",
    service: { title: "این خدمت به پروفایل شما اضافه شود؟", add: "افزودن خدمت", added: "اضافه شد. از این پس در پیشنهادها در نظر گرفته می‌شود.", price: { fixed: "ثابت", hourly: "ساعتی", monthly: "ماهانه" }, days: "{n} روز" },
    payouts: "پرداخت‌ها پس از پذیرش تحویل، با حوالهٔ بانکی انجام می‌شود.",
  },
};

const ALL: Record<string, WorkspaceCopy> = { en, it, de, fa };
export const workspaceCopy = (lang: string): WorkspaceCopy => ALL[lang] ?? en;

/** Morning before 12, afternoon before 18, evening after (Europe/Rome, where the team is). */
export function greeting(lang: string, name: string, now = new Date()) {
  const h = Number(new Intl.DateTimeFormat("en-GB", { hour: "numeric", hour12: false, timeZone: "Europe/Rome" }).format(now));
  const g = workspaceCopy(lang).greet;
  return (h < 12 ? g.morning : h < 18 ? g.afternoon : g.evening).replace("{name}", name);
}
