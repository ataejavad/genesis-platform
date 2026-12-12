/*
 * "A dedicated solution for your company" (Javad 2026-12-12): the entry for problems we do not list. It lives inside
 * the Digital & AI transformation section (not a separate "we build anything" section: we are an integrator), at the
 * end of the solutions page and in the site chat. Formal wording; results, not tools; no price figures (the
 * diagnosis price is agreed per request). Searched terms are named for search engines: custom / bespoke solution,
 * soluzione su misura, maßgeschneiderte Lösung, راهکار اختصاصی.
 */

import type { Outcome, Size, Timing } from "@/lib/custom-fit";

type Step = { t: string; d: string };

export type CustomCopy = {
  kicker: string;
  title: string;
  sub: string;
  steps: Step[];
  take: { title: string; items: string[] };
  notTake: { title: string; items: string[] };
  cta: string;
  intake: {
    title: string;
    progress: string;
    area: string;
    areaOther: string;
    problem: string;
    problemHint: string;
    outcome: string;
    outcomes: Record<Outcome, string>;
    size: string;
    sizes: Record<Size, string>;
    trade: string;
    tradeOther: string;
    tradeOtherHint: string;
    timing: string;
    timings: Record<Timing, string>;
    contact: string;
    email: string;
    company: string;
    consent: string;
    next: string;
    back: string;
    send: string;
    sending: string;
    error: string;
    tooMany: string;
  };
  done: { title: string; body: string; matched: string; matchedCta: string; again: string };
  market: { title: string; sub: string; cta: string };
  chat: string;
  /** our answer, filled in by the cockpit (the person answering can add a note) */
  replies: { diagnosis: string; matched: string; declined: string };
  faq: { q: string; a: string };
  keywords: string[];
};

const en: CustomCopy = {
  kicker: "Dedicated solution",
  title: "A dedicated solution for your company",
  sub: "Is your problem not in our list? Describe it. We design a dedicated solution, deliver it with proven providers and run it for a fixed monthly fee, with results reported every month.",
  steps: [
    { t: "Describe the problem", d: "Six short questions, about two minutes. No call needed." },
    { t: "Answer within one working day", d: "We check whether it fits and whether a listed solution already covers it." },
    { t: "Diagnosis at a fixed price", d: "We map the process, the options and the expected return. The price is agreed in advance and credited to the project." },
    { t: "Delivery and monthly operation", d: "Set up with proven providers, connected to your systems and run for a fixed monthly fee." },
  ],
  take: {
    title: "We take on",
    items: ["Problems that bring more revenue, more profit or less dependence on the owner", "Work that can be delivered online, with the systems you already use", "Companies with roughly 10 to 250 employees"],
  },
  notTake: {
    title: "We do not take on",
    items: ["Manual work on site", "Building new software when a proven product already does the job", "Projects without a measurable result"],
  },
  cta: "Describe your problem",
  intake: {
    title: "Request a dedicated solution",
    progress: "Step {n} of {total}",
    area: "Which part of your company is it about?",
    areaOther: "Another area",
    problem: "Describe the problem in your own words: what happens today, and what it costs you.",
    problemHint: "For example: our technicians write reports on paper, the office types them again and invoices go out two weeks late.",
    outcome: "What should change first?",
    outcomes: { revenue: "More revenue", profit: "More profit", independence: "Less dependence on the owner" },
    size: "How many people work in your company?",
    sizes: { "1-9": "1–9", "10-49": "10–49", "50-249": "50–249", "250+": "250 or more" },
    trade: "What is your trade?",
    tradeOther: "Another trade",
    tradeOtherHint: "Your trade, e.g. logistics",
    timing: "When should it be solved?",
    timings: { now: "Within a month", quarter: "Within three months", exploring: "We are exploring options" },
    contact: "Where should we send our answer?",
    email: "Business email",
    company: "Company (optional)",
    consent: "I agree that {brand} stores this request and contacts me about it. Details in the privacy notice.",
    next: "Next",
    back: "Back",
    send: "Send request",
    sending: "Sending…",
    error: "The request could not be sent. Please check your details and try again.",
    tooMany: "Too many requests from this connection. Please try again in an hour.",
  },
  done: {
    title: "Request received",
    body: "You will receive our answer by email within one working day: a fixed-price diagnosis offer, the listed solution that already covers your problem, or a clear explanation if it is outside what we do.",
    matched: "One of our listed solutions already addresses this. You can see it now; we will still answer your request.",
    matchedCta: "See the solution",
    again: "Describe another problem",
  },
  market: { title: "Your problem is not in this list?", sub: "Describe it and receive an answer within one working day: a dedicated solution, delivered and run for a fixed monthly fee.", cta: "Request a dedicated solution" },
  chat: "Not in our list? Request a dedicated solution",
  replies: {
    diagnosis: "Thank you for your request. It fits what we do. The next step is a diagnosis at a fixed price of {price}: we map the process, the options and the expected return, and you receive a written proposal with a fixed monthly fee. The diagnosis price is credited to the project if you go ahead. Reply to this email to schedule it.",
    matched: "Thank you for your request. One of our listed solutions already addresses it: {link}. It starts at a fixed monthly fee, without a large upfront project. Reply to this email if you would like us to set it up for you.",
    declined: "Thank you for your request. After reviewing it, we are not the right partner for this problem, because it falls outside what we deliver (online solutions that bring more revenue, more profit or less dependence on the owner). We prefer to tell you this now rather than sell you something that does not pay off.",
  },
  faq: { q: "Can you solve a problem that is not in your list?", a: "Yes, if it brings more revenue, more profit or less dependence on the owner and can be delivered online. Describe it on this page: within one working day you receive a fixed-price diagnosis offer, or the listed solution that already covers it." },
  keywords: ["custom AI solution", "bespoke digital solution", "custom business automation", "tailored digital transformation"],
};

const it: CustomCopy = {
  kicker: "Soluzione su misura",
  title: "Una soluzione dedicata per la tua azienda",
  sub: "Il tuo problema non è nel nostro elenco? Descrivilo. Progettiamo una soluzione dedicata, la realizziamo con fornitori collaudati e la gestiamo a canone mensile fisso, con i risultati rendicontati ogni mese.",
  steps: [
    { t: "Descrivi il problema", d: "Sei domande brevi, circa due minuti. Nessuna telefonata necessaria." },
    { t: "Risposta entro un giorno lavorativo", d: "Verifichiamo se rientra nel nostro ambito e se una soluzione in elenco lo risolve già." },
    { t: "Diagnosi a prezzo fisso", d: "Analizziamo il processo, le opzioni e il ritorno atteso. Il prezzo è concordato prima e scalato dal progetto." },
    { t: "Realizzazione e gestione mensile", d: "Avviata con fornitori collaudati, collegata ai tuoi sistemi e gestita a canone mensile fisso." },
  ],
  take: {
    title: "Cosa accettiamo",
    items: ["Problemi che portano più fatturato, più margine o meno dipendenza dal titolare", "Interventi realizzabili da remoto, con i sistemi che già usi", "Aziende tra circa 10 e 250 dipendenti"],
  },
  notTake: {
    title: "Cosa non accettiamo",
    items: ["Lavori manuali in loco", "Sviluppo di nuovo software quando un prodotto collaudato fa già il lavoro", "Progetti senza un risultato misurabile"],
  },
  cta: "Descrivi il tuo problema",
  intake: {
    title: "Richiedi una soluzione dedicata",
    progress: "Passo {n} di {total}",
    area: "Quale area della tua azienda riguarda?",
    areaOther: "Un'altra area",
    problem: "Descrivi il problema con parole tue: cosa succede oggi e quanto ti costa.",
    problemHint: "Ad esempio: i tecnici compilano i rapportini a mano, l'ufficio li ricopia e le fatture partono con due settimane di ritardo.",
    outcome: "Cosa deve cambiare per primo?",
    outcomes: { revenue: "Più fatturato", profit: "Più margine", independence: "Meno dipendenza dal titolare" },
    size: "Quante persone lavorano nella tua azienda?",
    sizes: { "1-9": "1–9", "10-49": "10–49", "50-249": "50–249", "250+": "250 o più" },
    trade: "Qual è il tuo settore?",
    tradeOther: "Un altro settore",
    tradeOtherHint: "Il tuo settore, ad es. logistica",
    timing: "Entro quando va risolto?",
    timings: { now: "Entro un mese", quarter: "Entro tre mesi", exploring: "Stiamo valutando le opzioni" },
    contact: "Dove inviamo la nostra risposta?",
    email: "Email aziendale",
    company: "Azienda (facoltativo)",
    consent: "Acconsento che {brand} conservi questa richiesta e mi contatti in merito. Dettagli nell'informativa privacy.",
    next: "Avanti",
    back: "Indietro",
    send: "Invia la richiesta",
    sending: "Invio in corso…",
    error: "Non è stato possibile inviare la richiesta. Controlla i dati e riprova.",
    tooMany: "Troppe richieste da questa connessione. Riprova tra un'ora.",
  },
  done: {
    title: "Richiesta ricevuta",
    body: "Riceverai la nostra risposta via email entro un giorno lavorativo: un'offerta di diagnosi a prezzo fisso, la soluzione in elenco che risolve già il problema, oppure una spiegazione chiara se non rientra nel nostro ambito.",
    matched: "Una delle nostre soluzioni in elenco affronta già questo problema. Puoi vederla subito; risponderemo comunque alla tua richiesta.",
    matchedCta: "Vedi la soluzione",
    again: "Descrivi un altro problema",
  },
  market: { title: "Il tuo problema non è in questo elenco?", sub: "Descrivilo e ricevi una risposta entro un giorno lavorativo: una soluzione dedicata, realizzata e gestita a canone mensile fisso.", cta: "Richiedi una soluzione dedicata" },
  chat: "Non è nel nostro elenco? Richiedi una soluzione dedicata",
  replies: {
    diagnosis: "Grazie per la richiesta. Rientra nel nostro ambito. Il passo successivo è una diagnosi a prezzo fisso di {price}: analizziamo il processo, le opzioni e il ritorno atteso, e ricevete una proposta scritta con canone mensile fisso. Il prezzo della diagnosi viene scalato dal progetto se procedete. Rispondete a questa email per fissarla.",
    matched: "Grazie per la richiesta. Una delle nostre soluzioni in elenco la affronta già: {link}. Parte con un canone mensile fisso, senza un grande progetto iniziale. Rispondete a questa email se desiderate che la attiviamo per voi.",
    declined: "Grazie per la richiesta. Dopo averla esaminata, riteniamo di non essere il partner giusto per questo problema, perché non rientra in ciò che realizziamo (soluzioni da remoto che portano più fatturato, più margine o meno dipendenza dal titolare). Preferiamo dirvelo subito piuttosto che proporvi qualcosa che non ripaga.",
  },
  faq: { q: "Potete risolvere un problema che non è nel vostro elenco?", a: "Sì, se porta più fatturato, più margine o meno dipendenza dal titolare e si può realizzare da remoto. Descrivilo in questa pagina: entro un giorno lavorativo ricevi un'offerta di diagnosi a prezzo fisso, oppure la soluzione in elenco che lo risolve già." },
  keywords: ["soluzione su misura", "soluzioni AI su misura", "automazione su misura per PMI", "trasformazione digitale su misura"],
};

const de: CustomCopy = {
  kicker: "Maßgeschneiderte Lösung",
  title: "Eine eigene Lösung für Ihr Unternehmen",
  sub: "Ihr Problem steht nicht in unserer Liste? Beschreiben Sie es. Wir entwerfen eine eigene Lösung, setzen sie mit bewährten Anbietern um und betreiben sie zu einer festen Monatsgebühr, mit monatlichem Ergebnisbericht.",
  steps: [
    { t: "Problem beschreiben", d: "Sechs kurze Fragen, etwa zwei Minuten. Kein Anruf nötig." },
    { t: "Antwort innerhalb eines Werktags", d: "Wir prüfen, ob es zu uns passt und ob eine gelistete Lösung es bereits abdeckt." },
    { t: "Analyse zum Festpreis", d: "Wir erfassen Ablauf, Optionen und erwarteten Nutzen. Der Preis wird vorab vereinbart und auf das Projekt angerechnet." },
    { t: "Umsetzung und laufender Betrieb", d: "Mit bewährten Anbietern eingerichtet, an Ihre Systeme angebunden und zu einer festen Monatsgebühr betrieben." },
  ],
  take: {
    title: "Was wir übernehmen",
    items: ["Probleme, die mehr Umsatz, mehr Gewinn oder weniger Abhängigkeit vom Inhaber bringen", "Aufgaben, die sich online umsetzen lassen, mit den Systemen, die Sie bereits nutzen", "Unternehmen mit etwa 10 bis 250 Beschäftigten"],
  },
  notTake: {
    title: "Was wir nicht übernehmen",
    items: ["Handwerkliche Arbeiten vor Ort", "Neue Software, wenn ein bewährtes Produkt die Aufgabe bereits erfüllt", "Projekte ohne messbares Ergebnis"],
  },
  cta: "Problem beschreiben",
  intake: {
    title: "Eigene Lösung anfragen",
    progress: "Schritt {n} von {total}",
    area: "Welchen Bereich Ihres Unternehmens betrifft es?",
    areaOther: "Einen anderen Bereich",
    problem: "Beschreiben Sie das Problem in eigenen Worten: was heute passiert und was es Sie kostet.",
    problemHint: "Zum Beispiel: Unsere Techniker schreiben Berichte auf Papier, das Büro tippt sie ab und die Rechnungen gehen zwei Wochen zu spät raus.",
    outcome: "Was soll sich zuerst ändern?",
    outcomes: { revenue: "Mehr Umsatz", profit: "Mehr Gewinn", independence: "Weniger Abhängigkeit vom Inhaber" },
    size: "Wie viele Personen arbeiten in Ihrem Unternehmen?",
    sizes: { "1-9": "1–9", "10-49": "10–49", "50-249": "50–249", "250+": "250 oder mehr" },
    trade: "In welcher Branche sind Sie tätig?",
    tradeOther: "Eine andere Branche",
    tradeOtherHint: "Ihre Branche, z. B. Logistik",
    timing: "Bis wann soll es gelöst sein?",
    timings: { now: "Innerhalb eines Monats", quarter: "Innerhalb von drei Monaten", exploring: "Wir prüfen Optionen" },
    contact: "Wohin dürfen wir unsere Antwort senden?",
    email: "Geschäftliche E-Mail",
    company: "Unternehmen (optional)",
    consent: "Ich bin einverstanden, dass {brand} diese Anfrage speichert und mich dazu kontaktiert. Einzelheiten in der Datenschutzerklärung.",
    next: "Weiter",
    back: "Zurück",
    send: "Anfrage senden",
    sending: "Wird gesendet…",
    error: "Die Anfrage konnte nicht gesendet werden. Bitte prüfen Sie Ihre Angaben und versuchen Sie es erneut.",
    tooMany: "Zu viele Anfragen von dieser Verbindung. Bitte versuchen Sie es in einer Stunde erneut.",
  },
  done: {
    title: "Anfrage erhalten",
    body: "Sie erhalten unsere Antwort innerhalb eines Werktags per E-Mail: ein Angebot für eine Analyse zum Festpreis, die gelistete Lösung, die Ihr Problem bereits abdeckt, oder eine klare Begründung, falls es außerhalb unseres Leistungsbereichs liegt.",
    matched: "Eine unserer gelisteten Lösungen deckt dieses Problem bereits ab. Sie können sie jetzt ansehen; Ihre Anfrage beantworten wir trotzdem.",
    matchedCta: "Lösung ansehen",
    again: "Weiteres Problem beschreiben",
  },
  market: { title: "Ihr Problem steht nicht in dieser Liste?", sub: "Beschreiben Sie es und erhalten Sie innerhalb eines Werktags eine Antwort: eine eigene Lösung, umgesetzt und betrieben zu einer festen Monatsgebühr.", cta: "Eigene Lösung anfragen" },
  chat: "Nicht in unserer Liste? Eigene Lösung anfragen",
  replies: {
    diagnosis: "Vielen Dank für Ihre Anfrage. Sie passt zu unserem Leistungsbereich. Der nächste Schritt ist eine Analyse zum Festpreis von {price}: Wir erfassen Ablauf, Optionen und erwarteten Nutzen, und Sie erhalten ein schriftliches Angebot mit fester Monatsgebühr. Der Analysepreis wird bei Beauftragung auf das Projekt angerechnet. Antworten Sie auf diese E-Mail, um einen Termin zu vereinbaren.",
    matched: "Vielen Dank für Ihre Anfrage. Eine unserer gelisteten Lösungen deckt sie bereits ab: {link}. Sie startet zu einer festen Monatsgebühr, ohne großes Vorabprojekt. Antworten Sie auf diese E-Mail, wenn wir sie für Sie einrichten sollen.",
    declined: "Vielen Dank für Ihre Anfrage. Nach Prüfung sind wir für dieses Problem nicht der richtige Partner, da es außerhalb unseres Leistungsbereichs liegt (Online-Lösungen, die mehr Umsatz, mehr Gewinn oder weniger Abhängigkeit vom Inhaber bringen). Wir sagen Ihnen das lieber jetzt, als Ihnen etwas zu verkaufen, das sich nicht rechnet.",
  },
  faq: { q: "Lösen Sie auch Probleme, die nicht in Ihrer Liste stehen?", a: "Ja, wenn es mehr Umsatz, mehr Gewinn oder weniger Abhängigkeit vom Inhaber bringt und sich online umsetzen lässt. Beschreiben Sie es auf dieser Seite: Innerhalb eines Werktags erhalten Sie ein Angebot für eine Analyse zum Festpreis oder die gelistete Lösung, die es bereits abdeckt." },
  keywords: ["maßgeschneiderte Lösung", "individuelle KI-Lösung", "maßgeschneiderte Automatisierung für KMU", "individuelle digitale Transformation"],
};

const fa: CustomCopy = {
  kicker: "راهکار اختصاصی",
  title: "راهکار اختصاصی برای شرکت شما",
  sub: "مشکل شما در فهرست ما نیست؟ آن را شرح دهید. یک راهکار اختصاصی طراحی می‌کنیم، آن را با تأمین‌کنندگان معتبر اجرا می‌کنیم و با هزینه‌ی ماهانه‌ی ثابت اداره می‌کنیم؛ نتیجه‌ها هر ماه گزارش می‌شود.",
  steps: [
    { t: "شرح مشکل", d: "شش پرسش کوتاه، حدود دو دقیقه. نیازی به تماس تلفنی نیست." },
    { t: "پاسخ ظرف یک روز کاری", d: "بررسی می‌کنیم که در حوزه‌ی کار ما هست یا نه و آیا یکی از راهکارهای فهرست آن را حل می‌کند." },
    { t: "ارزیابی با قیمت ثابت", d: "فرایند، گزینه‌ها و بازده مورد انتظار را بررسی می‌کنیم. قیمت از پیش توافق می‌شود و از هزینه‌ی پروژه کسر می‌شود." },
    { t: "اجرا و اداره‌ی ماهانه", d: "با تأمین‌کنندگان معتبر راه‌اندازی، به سیستم‌های شما وصل و با هزینه‌ی ماهانه‌ی ثابت اداره می‌شود." },
  ],
  take: {
    title: "آنچه می‌پذیریم",
    items: ["مشکلاتی که درآمد بیشتر، سود بیشتر یا وابستگی کمتر به مدیر را به همراه دارند", "کارهایی که به‌صورت آنلاین و با سیستم‌های فعلی شما انجام‌شدنی‌اند", "شرکت‌هایی با حدود ۱۰ تا ۲۵۰ کارمند"],
  },
  notTake: {
    title: "آنچه نمی‌پذیریم",
    items: ["کار فیزیکی در محل", "ساخت نرم‌افزار تازه وقتی محصولی معتبر همین کار را انجام می‌دهد", "پروژه‌های بدون نتیجه‌ی قابل اندازه‌گیری"],
  },
  cta: "مشکل خود را شرح دهید",
  intake: {
    title: "درخواست راهکار اختصاصی",
    progress: "مرحله‌ی {n} از {total}",
    area: "این مشکل به کدام بخش شرکت شما مربوط است؟",
    areaOther: "بخشی دیگر",
    problem: "مشکل را با کلمات خودتان شرح دهید: امروز چه اتفاقی می‌افتد و چه هزینه‌ای برایتان دارد.",
    problemHint: "برای نمونه: تکنسین‌ها گزارش کار را روی کاغذ می‌نویسند، دفتر دوباره آن را تایپ می‌کند و فاکتورها دو هفته دیرتر صادر می‌شوند.",
    outcome: "اولویت اول کدام است؟",
    outcomes: { revenue: "درآمد بیشتر", profit: "سود بیشتر", independence: "وابستگی کمتر به مدیر" },
    size: "شرکت شما چند نفر کارمند دارد؟",
    sizes: { "1-9": "۱ تا ۹", "10-49": "۱۰ تا ۴۹", "50-249": "۵۰ تا ۲۴۹", "250+": "۲۵۰ یا بیشتر" },
    trade: "در چه صنفی فعالیت می‌کنید؟",
    tradeOther: "صنفی دیگر",
    tradeOtherHint: "صنف شما، برای نمونه لجستیک",
    timing: "تا چه زمانی باید حل شود؟",
    timings: { now: "ظرف یک ماه", quarter: "ظرف سه ماه", exploring: "در حال بررسی گزینه‌ها هستیم" },
    contact: "پاسخ ما به کجا ارسال شود؟",
    email: "ایمیل کاری",
    company: "نام شرکت (اختیاری)",
    consent: "موافقم که {brand} این درخواست را نگه دارد و درباره‌ی آن با من تماس بگیرد. جزئیات در اطلاعیه‌ی حریم خصوصی.",
    next: "ادامه",
    back: "بازگشت",
    send: "ارسال درخواست",
    sending: "در حال ارسال…",
    error: "ارسال درخواست ممکن نشد. لطفاً اطلاعات را بررسی کنید و دوباره تلاش کنید.",
    tooMany: "از این اتصال درخواست‌های زیادی ارسال شده است. لطفاً یک ساعت دیگر دوباره تلاش کنید.",
  },
  done: {
    title: "درخواست دریافت شد",
    body: "پاسخ ما ظرف یک روز کاری به ایمیل شما می‌رسد: پیشنهاد ارزیابی با قیمت ثابت، راهکاری از فهرست که همین حالا مشکل شما را حل می‌کند، یا توضیحی روشن اگر خارج از حوزه‌ی کار ما باشد.",
    matched: "یکی از راهکارهای فهرست ما همین حالا به این مشکل می‌پردازد. می‌توانید آن را ببینید؛ به درخواست شما هم پاسخ می‌دهیم.",
    matchedCta: "دیدن راهکار",
    again: "شرح مشکلی دیگر",
  },
  market: { title: "مشکل شما در این فهرست نیست؟", sub: "آن را شرح دهید و ظرف یک روز کاری پاسخ بگیرید: راهکاری اختصاصی که با هزینه‌ی ماهانه‌ی ثابت اجرا و اداره می‌شود.", cta: "درخواست راهکار اختصاصی" },
  chat: "در فهرست ما نیست؟ راهکار اختصاصی بخواهید",
  replies: {
    diagnosis: "از درخواست شما سپاسگزاریم. این درخواست در حوزه‌ی کار ما است. گام بعدی یک ارزیابی با قیمت ثابت {price} است: فرایند، گزینه‌ها و بازده مورد انتظار را بررسی می‌کنیم و پیشنهادی مکتوب با هزینه‌ی ماهانه‌ی ثابت دریافت می‌کنید. اگر ادامه دهید، هزینه‌ی ارزیابی از هزینه‌ی پروژه کسر می‌شود. برای تعیین زمان، به همین ایمیل پاسخ دهید.",
    matched: "از درخواست شما سپاسگزاریم. یکی از راهکارهای فهرست ما همین حالا به آن می‌پردازد: {link}. این راهکار با هزینه‌ی ماهانه‌ی ثابت و بدون پروژه‌ی سنگین اولیه شروع می‌شود. اگر مایلید آن را برایتان راه‌اندازی کنیم، به همین ایمیل پاسخ دهید.",
    declined: "از درخواست شما سپاسگزاریم. پس از بررسی، ما شریک مناسبی برای این مشکل نیستیم، چون خارج از حوزه‌ی کار ما است (راهکارهای آنلاین که درآمد بیشتر، سود بیشتر یا وابستگی کمتر به مدیر به همراه دارند). ترجیح می‌دهیم همین حالا این را بگوییم تا اینکه چیزی بفروشیم که بازده ندارد.",
  },
  faq: { q: "مشکلی را که در فهرست شما نیست هم حل می‌کنید؟", a: "بله، اگر درآمد بیشتر، سود بیشتر یا وابستگی کمتر به مدیر به همراه داشته باشد و به‌صورت آنلاین انجام‌شدنی باشد. آن را در همین صفحه شرح دهید: ظرف یک روز کاری پیشنهاد ارزیابی با قیمت ثابت، یا راهکاری از فهرست که آن را حل می‌کند، دریافت می‌کنید." },
  keywords: ["راهکار اختصاصی", "راهکار هوش مصنوعی اختصاصی", "اتوماسیون اختصاصی کسب‌وکار", "تحول دیجیتال اختصاصی"],
};

const BY_LANG: Record<string, CustomCopy> = { en, it, de, fa };
export const customCopy = (locale: string): CustomCopy => BY_LANG[locale.slice(0, 2)] ?? en;
