/*
 * Words of the Persona inside the chat workspace (Javad 2026-12-15): one Persona with two tabs, Operations (the Brain:
 * everything the company works with, private) and Face (what the outside sees, the paid level 5); the guided build in
 * the chat; facts learned from the conversation; connected apps. Customer and partner portals, 4 languages.
 */

type Copy = {
  /** the outward name in this language (Javad 2026-12-10: Persona; Persian پرسونا) */
  name: string;
  /** partners are often one person, not a company (dashboard review 2026-12-17) */
  partner: { tile: string; title: string };
  tabs: { ops: string; face: string; opsSub: string; faceSub: string };
  panel: { title: string; complete: string; build: string; open: string; fresh: string; from: Record<string, string> };
  build: {
    tile: string;
    ask: string;
    site: string;
    noSite: string;
    read: string;
    readNone: string;
    sell: string;
    sellPartner: string;
    customers: string;
    customerOpts: string[];
    size: string;
    sizeOpts: string[];
    sites: string;
    siteOpts: string[];
    done: string;
    open: string;
  };
  learned: { title: string; undo: string; undone: string; review: string };
  fresh: { title: string; sub: string; keep: string; drop: string; keepAll: string; kept: string };
  vis: { label: string; owner: string; company: string; private: string; public: string };
  linked: { title: string; sub: string; invoices: string; contracts: string; projects: string; files: string; items: string; services: string; documents: string; jobs: string; none: string };
  work: { title: string; sub: string; services: string; fee: string; projects: string; files: string; paid: string; jobs: string; payouts: string };
  conn: {
    title: string;
    sub: string;
    mailbox: string;
    mailboxSub: string;
    teamChat: string;
    teamChatSub: string;
    webhook: string;
    webhookSub: string;
    api: string;
    apiSub: string;
    connect: string;
    disconnect: string;
    soon: string;
    connected: string;
    error: string;
    lastSync: string;
    never: string;
    save: string;
    urlPh: string;
    newKey: string;
    keyOnce: string;
    revoke: string;
    zapier: string;
    privacy: string;
  };
  face: { title: string; sub: string; none: string; partnerSub: string; partnerFree: string };
  team: string;
};

const en: Copy = {
  tabs: { ops: "Operations", face: "Face", opsSub: "Everything your company works with: only you and our team see it. It fills itself as we work together.", faceSub: "What other companies and AI assistants may see about you. Nothing goes here without your yes." },
  name: "Persona",
  partner: { tile: "Build your Persona", title: "Your Persona" },
  panel: { title: "Your company's Persona", complete: "complete", build: "Complete your Persona", open: "Open Persona", fresh: "{n} new facts to check", from: { company_page: "our research", intake: "your website", chat: "conversation", build: "you", api: "your apps", sync: "your apps", user: "you", customer: "you", team: "our team", checkup: "check-up", work: "work" } },
  build: {
    tile: "Build your company's Persona",
    ask: "Build my company's Persona",
    site: "Let's build your Persona. First I read what is already public. What is your website (or your VAT number)?",
    noSite: "We have no website",
    read: "I read your website and drafted {n} facts. Check them below, then a few quick questions.",
    readNone: "Noted. A few quick questions, one tap each.",
    sell: "In one sentence: what do you mainly sell, and to whom?",
    sellPartner: "In one sentence: what work do you do best?",
    customers: "Who are your customers?",
    customerOpts: ["Companies", "Consumers", "Public sector", "A mix"],
    size: "How many people work with you?",
    sizeOpts: ["1–9", "10–49", "50–249", "250+"],
    sites: "How many sites or plants do you have?",
    siteOpts: ["1", "2–3", "4 or more"],
    done: "Your Persona is {n}% complete. Everything stays private until you decide what to show outside. It keeps growing from our work together.",
    open: "Open your Persona",
  },
  learned: { title: "Noted in your Persona (private). You can undo it.", undo: "Undo", undone: "Removed from your Persona.", review: "Review" },
  fresh: { title: "New facts for your Persona", sub: "From your work, your website and our conversations. Keep what is right; choose who may see it.", keep: "Keep", drop: "Drop", keepAll: "Keep all", kept: "Saved." },
  vis: { label: "Who sees it", owner: "Managers only", company: "Our company", private: "Company + our team", public: "Public (Face)" },
  linked: { title: "Linked from your work", sub: "Connected, not copied: each item stays in its place, your Persona knows it is there.", invoices: "Invoices", contracts: "Contracts", projects: "Projects", files: "Files", items: "From your apps", services: "Services", documents: "Documents", jobs: "Jobs", none: "Nothing yet." },
  work: { title: "Patterns from your work", sub: "Summaries, never the documents themselves.", services: "Active services", fee: "Monthly fee", projects: "Projects", files: "Files exchanged", paid: "Invoices paid", jobs: "Jobs done", payouts: "Paid to you" },
  conn: {
    title: "Connected apps",
    sub: "Connect your Persona with the software you already use, both ways: your apps teach it, it tells your apps what it learned.",
    mailbox: "Email (Gmail)",
    mailboxSub: "Reads senders and subjects only, never the text, to learn who you work with.",
    teamChat: "Team chat (Slack)",
    teamChatSub: "One channel feeds your Persona; it posts what it learned and what waits for you.",
    webhook: "Send to any app (webhook)",
    webhookSub: "Every new fact is sent to this address. Slack, Google Chat, Zapier, Make and n8n accept it.",
    api: "Persona API",
    apiSub: "Your other software reads your Persona and adds facts and records to it with this key.",
    connect: "Connect",
    disconnect: "Disconnect",
    soon: "Our team switches this on for you: ask in the chat",
    connected: "Connected",
    error: "Needs attention",
    lastSync: "last read",
    never: "not yet",
    save: "Save",
    urlPh: "https://…",
    newKey: "Create key",
    keyOnce: "Copy it now: it is shown only once.",
    revoke: "Revoke",
    zapier: "No direct link for your app? Zapier, Make or n8n connect it through the webhook and the API.",
    privacy: "You can disconnect any app at any time; what it brought in stays private.",
  },
  face: { title: "What the outside sees", sub: "Facts you marked public. Your Persona answers other companies and AI assistants only from these.", none: "Nothing public yet: mark facts as Public in Operations.", partnerSub: "When we match you to a customer's work, this is what they see about you (without your name and contacts).", partnerFree: "Free for partners." },
  team: "Our team",
};

const it: Copy = {
  tabs: { ops: "Operatività", face: "Volto", opsSub: "Tutto ciò con cui lavora la vostra azienda: lo vedete solo voi e il nostro team. Si riempie da sé mentre lavoriamo insieme.", faceSub: "Cosa possono vedere di voi altre aziende e assistenti AI. Qui non entra nulla senza il vostro sì." },
  name: "Persona",
  partner: { tile: "Costruisci la tua Persona", title: "La tua Persona" },
  panel: { title: "La Persona della vostra azienda", complete: "completa", build: "Completate la Persona", open: "Apri la Persona", fresh: "{n} nuovi dati da controllare", from: { company_page: "nostra ricerca", intake: "il vostro sito", chat: "conversazione", build: "voi", api: "le vostre app", sync: "le vostre app", user: "voi", customer: "voi", team: "nostro team", checkup: "check-up", work: "lavoro" } },
  build: {
    tile: "Costruite la Persona della vostra azienda",
    ask: "Costruisci la Persona della mia azienda",
    site: "Costruiamo la vostra Persona. Prima leggo ciò che è già pubblico. Qual è il vostro sito (o la Partita IVA)?",
    noSite: "Non abbiamo un sito",
    read: "Ho letto il vostro sito e preparato {n} dati. Controllateli qui sotto, poi qualche domanda veloce.",
    readNone: "Annotato. Qualche domanda veloce, un tocco ciascuna.",
    sell: "In una frase: cosa vendete soprattutto, e a chi?",
    sellPartner: "In una frase: quale lavoro fate meglio?",
    customers: "Chi sono i vostri clienti?",
    customerOpts: ["Aziende", "Privati", "Pubblica amministrazione", "Un mix"],
    size: "Quante persone lavorano con voi?",
    sizeOpts: ["1–9", "10–49", "50–249", "250+"],
    sites: "Quante sedi o stabilimenti avete?",
    siteOpts: ["1", "2–3", "4 o più"],
    done: "La vostra Persona è completa al {n}%. Resta tutto privato finché non decidete cosa mostrare fuori. Continua a crescere dal lavoro insieme.",
    open: "Apri la vostra Persona",
  },
  learned: { title: "Annotato nella vostra Persona (privato). Potete annullarlo.", undo: "Annulla", undone: "Tolto dalla Persona.", review: "Rivedi" },
  fresh: { title: "Nuovi dati per la Persona", sub: "Dal vostro lavoro, dal sito e dalle conversazioni. Tenete ciò che è giusto e scegliete chi può vederlo.", keep: "Tieni", drop: "Scarta", keepAll: "Tieni tutti", kept: "Salvato." },
  vis: { label: "Chi lo vede", owner: "Solo i responsabili", company: "La nostra azienda", private: "Azienda + nostro team", public: "Pubblico (Volto)" },
  linked: { title: "Collegato dal vostro lavoro", sub: "Collegato, non copiato: ogni elemento resta al suo posto, la Persona sa che c'è.", invoices: "Fatture", contracts: "Contratti", projects: "Progetti", files: "File", items: "Dalle vostre app", services: "Servizi", documents: "Documenti", jobs: "Lavori", none: "Ancora niente." },
  work: { title: "Andamenti dal vostro lavoro", sub: "Sintesi, mai i documenti stessi.", services: "Servizi attivi", fee: "Canone mensile", projects: "Progetti", files: "File scambiati", paid: "Fatture pagate", jobs: "Lavori completati", payouts: "Pagato a voi" },
  conn: {
    title: "App collegate",
    sub: "Collegate la Persona ai software che già usate, nei due sensi: le app le insegnano, lei dice alle app cosa ha imparato.",
    mailbox: "Email (Gmail)",
    mailboxSub: "Legge solo mittenti e oggetti, mai il testo, per capire con chi lavorate.",
    teamChat: "Chat del team (Slack)",
    teamChatSub: "Un canale alimenta la Persona; lei vi scrive cosa ha imparato e cosa vi aspetta.",
    webhook: "Invia a qualsiasi app (webhook)",
    webhookSub: "Ogni nuovo dato viene inviato a questo indirizzo. Slack, Google Chat, Zapier, Make e n8n lo accettano.",
    api: "API della Persona",
    apiSub: "Gli altri vostri software leggono la Persona e le aggiungono dati e record con questa chiave.",
    connect: "Collega",
    disconnect: "Scollega",
    soon: "Lo attiva il nostro team: chiedetelo in chat",
    connected: "Collegato",
    error: "Da controllare",
    lastSync: "ultima lettura",
    never: "non ancora",
    save: "Salva",
    urlPh: "https://…",
    newKey: "Crea chiave",
    keyOnce: "Copiatela ora: si vede una sola volta.",
    revoke: "Revoca",
    zapier: "La vostra app non ha un collegamento diretto? Zapier, Make o n8n la collegano tramite webhook e API.",
    privacy: "Potete scollegare ogni app in qualsiasi momento; ciò che ha portato resta privato.",
  },
  face: { title: "Cosa vede l'esterno", sub: "I dati che avete reso pubblici. La Persona risponde ad altre aziende e assistenti AI solo da questi.", none: "Ancora niente di pubblico: segnate i dati come Pubblico in Operatività.", partnerSub: "Quando vi abbiniamo al lavoro di un cliente, questo è ciò che vede di voi (senza nome e contatti).", partnerFree: "Gratis per i partner." },
  team: "Il nostro team",
};

const de: Copy = {
  tabs: { ops: "Betrieb", face: "Gesicht", opsSub: "Alles, womit Ihr Unternehmen arbeitet: nur Sie und unser Team sehen es. Es füllt sich, während wir zusammenarbeiten.", faceSub: "Was andere Firmen und KI-Assistenten über Sie sehen dürfen. Nichts kommt hierher ohne Ihr Ja." },
  name: "Persona",
  partner: { tile: "Ihre Persona aufbauen", title: "Ihre Persona" },
  panel: { title: "Die Persona Ihres Unternehmens", complete: "vollständig", build: "Persona vervollständigen", open: "Persona öffnen", fresh: "{n} neue Angaben zu prüfen", from: { company_page: "unsere Recherche", intake: "Ihre Website", chat: "Gespräch", build: "Sie", api: "Ihre Apps", sync: "Ihre Apps", user: "Sie", customer: "Sie", team: "unser Team", checkup: "Check-up", work: "Arbeit" } },
  build: {
    tile: "Persona Ihres Unternehmens aufbauen",
    ask: "Baue die Persona meines Unternehmens auf",
    site: "Bauen wir Ihre Persona auf. Zuerst lese ich, was schon öffentlich ist. Wie lautet Ihre Website (oder USt-IdNr.)?",
    noSite: "Wir haben keine Website",
    read: "Ich habe Ihre Website gelesen und {n} Angaben vorbereitet. Prüfen Sie sie unten, dann ein paar kurze Fragen.",
    readNone: "Notiert. Ein paar kurze Fragen, je ein Klick.",
    sell: "In einem Satz: Was verkaufen Sie hauptsächlich, und an wen?",
    sellPartner: "In einem Satz: Welche Arbeit können Sie am besten?",
    customers: "Wer sind Ihre Kunden?",
    customerOpts: ["Firmen", "Privatkunden", "Öffentliche Hand", "Gemischt"],
    size: "Wie viele Menschen arbeiten bei Ihnen?",
    sizeOpts: ["1–9", "10–49", "50–249", "250+"],
    sites: "Wie viele Standorte oder Werke haben Sie?",
    siteOpts: ["1", "2–3", "4 oder mehr"],
    done: "Ihre Persona ist zu {n}% vollständig. Alles bleibt privat, bis Sie entscheiden, was nach außen geht. Sie wächst mit unserer Zusammenarbeit weiter.",
    open: "Ihre Persona öffnen",
  },
  learned: { title: "In Ihrer Persona notiert (privat). Sie können es rückgängig machen.", undo: "Rückgängig", undone: "Aus der Persona entfernt.", review: "Prüfen" },
  fresh: { title: "Neue Angaben für Ihre Persona", sub: "Aus Ihrer Arbeit, Ihrer Website und unseren Gesprächen. Behalten Sie, was stimmt; wählen Sie, wer es sieht.", keep: "Behalten", drop: "Verwerfen", keepAll: "Alle behalten", kept: "Gespeichert." },
  vis: { label: "Wer es sieht", owner: "Nur Leitung", company: "Unser Unternehmen", private: "Unternehmen + unser Team", public: "Öffentlich (Gesicht)" },
  linked: { title: "Verknüpft aus Ihrer Arbeit", sub: "Verknüpft, nicht kopiert: Jedes Element bleibt an seinem Platz, Ihre Persona weiß davon.", invoices: "Rechnungen", contracts: "Verträge", projects: "Projekte", files: "Dateien", items: "Aus Ihren Apps", services: "Leistungen", documents: "Dokumente", jobs: "Aufträge", none: "Noch nichts." },
  work: { title: "Muster aus Ihrer Arbeit", sub: "Zusammenfassungen, nie die Dokumente selbst.", services: "Aktive Leistungen", fee: "Monatsgebühr", projects: "Projekte", files: "Ausgetauschte Dateien", paid: "Bezahlte Rechnungen", jobs: "Erledigte Aufträge", payouts: "An Sie gezahlt" },
  conn: {
    title: "Verbundene Apps",
    sub: "Verbinden Sie Ihre Persona mit der Software, die Sie schon nutzen, in beide Richtungen: Ihre Apps lehren sie, sie sagt Ihren Apps, was sie gelernt hat.",
    mailbox: "E-Mail (Gmail)",
    mailboxSub: "Liest nur Absender und Betreff, nie den Text, um zu lernen, mit wem Sie arbeiten.",
    teamChat: "Team-Chat (Slack)",
    teamChatSub: "Ein Kanal speist Ihre Persona; sie meldet dort, was sie gelernt hat und was auf Sie wartet.",
    webhook: "An jede App senden (Webhook)",
    webhookSub: "Jede neue Angabe geht an diese Adresse. Slack, Google Chat, Zapier, Make und n8n nehmen sie an.",
    api: "Persona-API",
    apiSub: "Ihre andere Software liest Ihre Persona und fügt mit diesem Schlüssel Angaben und Datensätze hinzu.",
    connect: "Verbinden",
    disconnect: "Trennen",
    soon: "Unser Team schaltet das für Sie frei: fragen Sie im Chat",
    connected: "Verbunden",
    error: "Prüfen",
    lastSync: "zuletzt gelesen",
    never: "noch nicht",
    save: "Speichern",
    urlPh: "https://…",
    newKey: "Schlüssel erstellen",
    keyOnce: "Jetzt kopieren: Er wird nur einmal angezeigt.",
    revoke: "Widerrufen",
    zapier: "Keine direkte Verbindung für Ihre App? Zapier, Make oder n8n verbinden sie über Webhook und API.",
    privacy: "Sie können jede App jederzeit trennen; was sie gebracht hat, bleibt privat.",
  },
  face: { title: "Was andere sehen", sub: "Angaben, die Sie öffentlich gemacht haben. Ihre Persona antwortet anderen Firmen und KI-Assistenten nur daraus.", none: "Noch nichts öffentlich: markieren Sie Angaben im Betrieb als Öffentlich.", partnerSub: "Wenn wir Sie einem Kundenauftrag zuordnen, sieht der Kunde das über Sie (ohne Namen und Kontakte).", partnerFree: "Für Partner kostenlos." },
  team: "Unser Team",
};

const fa: Copy = {
  tabs: { ops: "عملیات", face: "چهره", opsSub: "همه‌ی چیزهایی که شرکت شما با آن کار می‌کند: فقط شما و تیم ما آن را می‌بینیم. با کار مشترک ما خودش پر می‌شود.", faceSub: "آنچه شرکت‌های دیگر و دستیارهای هوش مصنوعی می‌توانند درباره‌ی شما ببینند. هیچ چیز بدون تأیید شما اینجا نمی‌آید." },
  name: "پرسونا",
  partner: { tile: "پرسونای خودتان را بسازید", title: "پرسونای شما" },
  panel: { title: "پرسونا شرکت شما", complete: "کامل", build: "پرسونا را کامل کنید", open: "باز کردن پرسونا", fresh: "{n} نکته‌ی تازه برای بررسی", from: { company_page: "تحقیق ما", intake: "سایت شما", chat: "گفتگو", build: "شما", api: "برنامه‌های شما", sync: "برنامه‌های شما", user: "شما", customer: "شما", team: "تیم ما", checkup: "بررسی اولیه", work: "کار" } },
  build: {
    tile: "پرسونا شرکتتان را بسازید",
    ask: "پرسونا شرکت من را بساز",
    site: "بیایید پرسونا شما را بسازیم. اول آنچه را که عمومی است می‌خوانم. آدرس سایت شما (یا شماره‌ی مالیاتی) چیست؟",
    noSite: "سایت نداریم",
    read: "سایت شما را خواندم و {n} نکته آماده کردم. پایین بررسی‌شان کنید، بعد چند سؤال کوتاه.",
    readNone: "ثبت شد. چند سؤال کوتاه، هر کدام با یک کلیک.",
    sell: "در یک جمله: بیشتر چه می‌فروشید و به چه کسی؟",
    sellPartner: "در یک جمله: چه کاری را از همه بهتر انجام می‌دهید؟",
    customers: "مشتری‌های شما چه کسانی هستند؟",
    customerOpts: ["شرکت‌ها", "مصرف‌کننده‌ها", "بخش دولتی", "ترکیبی"],
    size: "چند نفر با شما کار می‌کنند؟",
    sizeOpts: ["۱ تا ۹", "۱۰ تا ۴۹", "۵۰ تا ۲۴۹", "۲۵۰ و بیشتر"],
    sites: "چند محل کار یا کارخانه دارید؟",
    siteOpts: ["۱", "۲ تا ۳", "۴ یا بیشتر"],
    done: "پرسونا شما {n}٪ کامل است. همه چیز خصوصی می‌ماند تا خودتان تصمیم بگیرید چه چیزی بیرون دیده شود. با کار مشترک ما باز هم کامل‌تر می‌شود.",
    open: "باز کردن پرسونا",
  },
  learned: { title: "در پرسونا شما ثبت شد (خصوصی). می‌توانید برش گردانید.", undo: "برگردان", undone: "از پرسونا برداشته شد.", review: "بررسی" },
  fresh: { title: "نکته‌های تازه برای پرسونا", sub: "از کار شما، سایتتان و گفتگوهای ما. هر چه درست است نگه دارید و تعیین کنید چه کسی ببیند.", keep: "نگه دار", drop: "حذف", keepAll: "همه را نگه دار", kept: "ذخیره شد." },
  vis: { label: "چه کسی می‌بیند", owner: "فقط مدیران", company: "شرکت ما", private: "شرکت + تیم ما", public: "عمومی (چهره)" },
  linked: { title: "وصل از کار شما", sub: "وصل، نه کپی: هر چیز سر جای خودش می‌ماند و پرسونا می‌داند کجاست.", invoices: "فاکتورها", contracts: "قراردادها", projects: "پروژه‌ها", files: "فایل‌ها", items: "از برنامه‌های شما", services: "خدمات", documents: "مدارک", jobs: "کارها", none: "هنوز چیزی نیست." },
  work: { title: "الگوهای کار شما", sub: "خلاصه، نه خود اسناد.", services: "خدمات فعال", fee: "هزینه‌ی ماهانه", projects: "پروژه‌ها", files: "فایل‌های ردوبدل‌شده", paid: "فاکتورهای پرداخت‌شده", jobs: "کارهای انجام‌شده", payouts: "پرداخت‌شده به شما" },
  conn: {
    title: "برنامه‌های وصل‌شده",
    sub: "پرسونا را به نرم‌افزارهایی که الان استفاده می‌کنید وصل کنید، در دو جهت: برنامه‌ها به آن یاد می‌دهند و پرسونا آنچه یاد گرفته را به برنامه‌ها خبر می‌دهد.",
    mailbox: "ایمیل (Gmail)",
    mailboxSub: "فقط فرستنده و موضوع را می‌خواند، نه متن نامه را، تا بفهمد با چه کسانی کار می‌کنید.",
    teamChat: "چت تیم (Slack)",
    teamChatSub: "یک کانال به پرسونا خوراک می‌دهد؛ پرسونا آنچه یاد گرفته و کارهای منتظر شما را همان‌جا می‌نویسد.",
    webhook: "ارسال به هر برنامه (Webhook)",
    webhookSub: "هر نکته‌ی تازه به این آدرس فرستاده می‌شود. Slack، Google Chat، Zapier، Make و n8n آن را می‌پذیرند.",
    api: "API پرسونا",
    apiSub: "نرم‌افزارهای دیگر شما با این کلید پرسونا را می‌خوانند و به آن نکته و رکورد اضافه می‌کنند.",
    connect: "وصل کن",
    disconnect: "قطع کن",
    soon: "تیم ما این را برایتان فعال می‌کند: در چت بپرسید",
    connected: "وصل است",
    error: "نیاز به بررسی",
    lastSync: "آخرین خواندن",
    never: "هنوز نه",
    save: "ذخیره",
    urlPh: "https://…",
    newKey: "ساخت کلید",
    keyOnce: "همین حالا کپی کنید: فقط یک بار نشان داده می‌شود.",
    revoke: "باطل کن",
    zapier: "برنامه‌ی شما اتصال مستقیم ندارد؟ Zapier، Make یا n8n آن را از راه Webhook و API وصل می‌کنند.",
    privacy: "هر برنامه را هر وقت بخواهید می‌توانید قطع کنید؛ آنچه آورده خصوصی می‌ماند.",
  },
  face: { title: "آنچه بیرون می‌بیند", sub: "نکته‌هایی که عمومی کرده‌اید. پرسونا شما فقط از همین‌ها به شرکت‌های دیگر و دستیارهای هوش مصنوعی جواب می‌دهد.", none: "هنوز چیزی عمومی نیست: در «عملیات» نکته‌ها را عمومی کنید.", partnerSub: "وقتی شما را به کار یک مشتری وصل می‌کنیم، مشتری این را درباره‌ی شما می‌بیند (بدون نام و راه تماس).", partnerFree: "برای همکاران رایگان است." },
  team: "تیم ما",
};

const ALL: Record<string, Copy> = { en, it, de, fa };
export const brainCopy = (lang: string): Copy => ALL[lang] ?? en;
export type BrainCopy = Copy;
