/*
 * Consulting & diagnosis (Javad 2026-12-18, approved structure): no hourly consulting. Three fixed offers that open
 * the door to the AI transformation path: a free 30-minute talk, a fixed-price AI diagnosis of the 12 core processes
 * (credited when the company starts the path; the dedicated-solution diagnosis is the same product for one problem),
 * and AI training for the team (EU AI Act Article 4). The searched terms (AI consulting, consulenza AI, KI-Beratung,
 * مشاوره هوش مصنوعی …) are named on purpose; every line under them names the customer's result.
 * Prices: none published until Javad confirms them (offers say "fixed price, quoted before you start").
 */

export type OfferId = "talk" | "diagnosis" | "training";
type Item = { t: string; d: string };
type Offer = { id: OfferId; tag: string; name: string; for: string; get: string[]; output: string; price: string; cta: string };

export type ConsultingCopy = {
  nav: string;
  meta: { title: string; description: string; keywords: string[] };
  hero: { kicker: string; title: [string, string]; lead: string; cta: string; cta2: string; proof: string[] };
  offers: { kicker: string; title: string; sub: string; items: Offer[]; outputLabel: string; custom: string; customCta: string };
  how: { kicker: string; title: string; sub: string; steps: Item[] };
  diff: { kicker: string; title: string; items: Item[]; path: string };
  faq: { kicker: string; title: string; items: { q: string; a: string }[] };
  end: { title: string; sub: string; cta: string };
  /** the strip on the transformation page */
  strip: { kicker: string; title: string; sub: string; cta: string };
};

const en: ConsultingCopy = {
  nav: "AI consulting",
  meta: {
    title: "AI consulting & diagnosis for small and mid-sized companies",
    description: "AI consulting for SMEs without hourly fees: a free 30-minute talk, a fixed-price AI diagnosis of your 12 core processes with a written roadmap, and AI training for your team under the EU AI Act. Independent of any provider; we can also carry out the plan.",
    keywords: ["AI consulting", "AI consultant for small business", "AI readiness assessment", "digital transformation consulting", "AI training for employees", "EU AI Act Article 4 training"],
  },
  hero: {
    kicker: "AI consulting & diagnosis",
    title: ["Clear advice on AI,", "with a plan you can act on."],
    lead: "No hourly fees and no slide decks. We look at how your company works, show where AI and automation would bring more revenue, more profit or more free time for the owner, and give you a written plan. You decide whether to carry it out yourself or with us.",
    cta: "Book a free 30-minute talk",
    cta2: "See the three offers",
    proof: ["Fixed prices, agreed before we start", "Independent of any software provider", "Diagnosis credited when you start the path", "In English, Italian, German and Persian"],
  },
  offers: {
    kicker: "Three offers",
    title: "Start where you are",
    sub: "Each offer has a fixed scope and a written result. None of them commits you to anything else.",
    outputLabel: "You receive",
    items: [
      {
        id: "talk",
        tag: "Free",
        name: "30-minute talk",
        for: "For owners who want a first, honest opinion.",
        get: ["Your questions on AI and automation answered in plain words", "Where your company could gain most, at first sight", "Which of the next steps makes sense, if any"],
        output: "A short written summary of the talk by email",
        price: "Free, no obligation",
        cta: "Book the talk",
      },
      {
        id: "diagnosis",
        tag: "Recommended",
        name: "AI diagnosis of your company",
        for: "For companies that want to know exactly where to start.",
        get: ["Review of your 12 core processes, from enquiry to invoice", "Automation score: how much of your work already runs on its own", "Three quick wins with their expected effect on revenue, profit or the owner's time", "Roadmap through the transformation path, with risks under the GDPR and the EU AI Act"],
        output: "A written report and a 45-minute review call",
        price: "Fixed price, credited in full when you start the path",
        cta: "Request the diagnosis",
      },
      {
        id: "training",
        tag: "EU AI Act",
        name: "AI training for your team",
        for: "For companies whose staff already use AI, or will soon.",
        get: ["What AI can and cannot do in your daily work", "Safe use with customer data and confidential documents", "Practical exercises with the tasks of your own trade", "A short company rule for using AI at work"],
        output: "Training material and an attendance record you can keep as evidence of AI literacy",
        price: "Fixed price per team",
        cta: "Request the training",
      },
    ],
    custom: "Have one specific problem rather than a general question?",
    customCta: "Describe it for a dedicated solution",
  },
  how: {
    kicker: "How it works",
    title: "From the first talk to results",
    sub: "Each step stands on its own. You can stop after any of them and keep what you received.",
    steps: [
      { t: "Talk", d: "Thirty minutes on your company, your goals and your questions. Free." },
      { t: "Diagnosis", d: "We review your 12 core processes, measure the automation score and find the quick wins." },
      { t: "Plan", d: "A written roadmap with priorities, expected results, costs and risks. It belongs to you." },
      { t: "Implementation", d: "If you wish, we carry out the plan along the transformation path and report the results every month." },
    ],
  },
  diff: {
    kicker: "What makes it different",
    title: "Advice from people who also deliver the result",
    path: "See the transformation path",
    items: [
      { t: "No hourly billing", d: "Every offer has a fixed scope and price, agreed in writing before we start." },
      { t: "Independent", d: "We do not sell any one software. We recommend what fits your processes and your budget." },
      { t: "Results, not reports", d: "Every recommendation names the result it should bring: more revenue, more profit or a company that depends less on the owner." },
      { t: "One partner from advice to execution", d: "The same team that diagnoses can set up, run and measure the solutions, for a fixed monthly fee." },
    ],
  },
  faq: {
    kicker: "Questions",
    title: "Frequently asked questions",
    items: [
      { q: "What does AI consulting for a small company include?", a: "We review how your company works, identify where AI and automation would bring the most revenue, profit or free time, and deliver a written plan with priorities, costs and risks. We can also carry out the plan." },
      { q: "Do you charge by the hour?", a: "No. The first talk is free. The diagnosis and the training have a fixed price, agreed in writing before we start." },
      { q: "What happens to the diagnosis fee if we continue with you?", a: "It is credited in full against your first months on the transformation path." },
      { q: "Is AI training mandatory for our staff?", a: "Under Article 4 of the EU AI Act, applicable since February 2025, companies that use AI systems must take measures to ensure a sufficient level of AI literacy of the staff who use them. Our training and its attendance record help you meet that duty." },
      { q: "Do we have to buy software afterwards?", a: "No. The plan is yours. Where software is needed, we compare providers and recommend the one that fits, independent of any vendor." },
      { q: "How quickly do you answer?", a: "Within one working day of your request." },
    ],
  },
  end: { title: "Get a clear answer on AI for your company", sub: "Start with a free 30-minute talk. No obligation, no sales pitch.", cta: "Book a free 30-minute talk" },
  strip: { kicker: "AI consulting & diagnosis", title: "Not sure where to start?", sub: "A free 30-minute talk, a fixed-price diagnosis of your 12 core processes, or AI training for your team.", cta: "See the consulting offers" },
};

const it: ConsultingCopy = {
  nav: "Consulenza AI",
  meta: {
    title: "Consulenza AI e diagnosi per piccole e medie imprese",
    description: "Consulenza sull'intelligenza artificiale per PMI senza tariffe orarie: un colloquio gratuito di 30 minuti, una diagnosi AI a prezzo fisso dei vostri 12 processi chiave con una roadmap scritta e la formazione AI per il personale secondo l'AI Act. Indipendenti da qualsiasi fornitore; possiamo anche realizzare il piano.",
    keywords: ["consulenza AI", "consulenza intelligenza artificiale per PMI", "consulente AI", "valutazione maturità AI", "consulenza trasformazione digitale", "formazione AI dipendenti AI Act"],
  },
  hero: {
    kicker: "Consulenza AI e diagnosi",
    title: ["Consigli chiari sull'AI,", "con un piano da mettere in pratica."],
    lead: "Niente tariffe orarie e niente presentazioni infinite. Analizziamo come lavora la vostra azienda, mostriamo dove l'AI e l'automazione portano più fatturato, più margine o più tempo libero per il titolare, e vi consegniamo un piano scritto. Decidete voi se realizzarlo da soli o con noi.",
    cta: "Prenotate un colloquio gratuito di 30 minuti",
    cta2: "Vedete le tre offerte",
    proof: ["Prezzi fissi, concordati prima di iniziare", "Indipendenti da qualsiasi fornitore di software", "Diagnosi scalata se iniziate il percorso", "In italiano, inglese, tedesco e persiano"],
  },
  offers: {
    kicker: "Tre offerte",
    title: "Partite da dove siete",
    sub: "Ogni offerta ha un perimetro definito e un risultato scritto. Nessuna vi impegna ad altro.",
    outputLabel: "Ricevete",
    items: [
      {
        id: "talk",
        tag: "Gratuito",
        name: "Colloquio di 30 minuti",
        for: "Per i titolari che vogliono un primo parere onesto.",
        get: ["Risposte chiare alle vostre domande su AI e automazione", "Dove la vostra azienda può guadagnare di più, a prima vista", "Quale passo successivo ha senso, se ce n'è uno"],
        output: "Un breve riepilogo scritto del colloquio via email",
        price: "Gratuito, senza impegno",
        cta: "Prenotate il colloquio",
      },
      {
        id: "diagnosis",
        tag: "Consigliata",
        name: "Diagnosi AI della vostra azienda",
        for: "Per le aziende che vogliono sapere esattamente da dove partire.",
        get: ["Analisi dei vostri 12 processi chiave, dalla richiesta alla fattura", "Indice di automazione: quanta parte del lavoro va già da sola", "Tre interventi rapidi con l'effetto atteso su fatturato, margine o tempo del titolare", "Roadmap lungo il percorso di trasformazione, con i rischi secondo GDPR e AI Act"],
        output: "Un report scritto e una call di revisione di 45 minuti",
        price: "Prezzo fisso, scalato per intero se iniziate il percorso",
        cta: "Richiedete la diagnosi",
      },
      {
        id: "training",
        tag: "AI Act",
        name: "Formazione AI per il vostro team",
        for: "Per le aziende il cui personale usa già l'AI, o la userà presto.",
        get: ["Cosa l'AI può e non può fare nel lavoro di ogni giorno", "Uso sicuro con dati dei clienti e documenti riservati", "Esercizi pratici con le attività del vostro settore", "Una breve regola aziendale per l'uso dell'AI sul lavoro"],
        output: "Materiale formativo e un registro delle presenze da conservare come prova di alfabetizzazione AI",
        price: "Prezzo fisso per team",
        cta: "Richiedete la formazione",
      },
    ],
    custom: "Avete un problema specifico più che una domanda generale?",
    customCta: "Descrivetelo per una soluzione dedicata",
  },
  how: {
    kicker: "Come funziona",
    title: "Dal primo colloquio ai risultati",
    sub: "Ogni passo sta in piedi da solo. Potete fermarvi dopo ognuno e tenere ciò che avete ricevuto.",
    steps: [
      { t: "Colloquio", d: "Trenta minuti sulla vostra azienda, i vostri obiettivi e le vostre domande. Gratuito." },
      { t: "Diagnosi", d: "Analizziamo i vostri 12 processi chiave, misuriamo l'indice di automazione e troviamo gli interventi rapidi." },
      { t: "Piano", d: "Una roadmap scritta con priorità, risultati attesi, costi e rischi. È vostra." },
      { t: "Realizzazione", d: "Se lo desiderate, realizziamo il piano lungo il percorso di trasformazione e riportiamo i risultati ogni mese." },
    ],
  },
  diff: {
    kicker: "Cosa ci distingue",
    title: "Consigli da chi poi realizza anche il risultato",
    path: "Vedete il percorso di trasformazione",
    items: [
      { t: "Nessuna tariffa oraria", d: "Ogni offerta ha perimetro e prezzo fissi, concordati per iscritto prima di iniziare." },
      { t: "Indipendenti", d: "Non vendiamo un software in particolare. Consigliamo ciò che si adatta ai vostri processi e al vostro budget." },
      { t: "Risultati, non report", d: "Ogni raccomandazione indica il risultato atteso: più fatturato, più margine o un'azienda che dipende meno dal titolare." },
      { t: "Un solo partner dal consiglio all'esecuzione", d: "Lo stesso team che fa la diagnosi può attivare, gestire e misurare le soluzioni, con un canone mensile fisso." },
    ],
  },
  faq: {
    kicker: "Domande",
    title: "Domande frequenti",
    items: [
      { q: "Cosa comprende la consulenza AI per una piccola impresa?", a: "Analizziamo come lavora la vostra azienda, individuiamo dove AI e automazione portano più fatturato, margine o tempo libero e consegniamo un piano scritto con priorità, costi e rischi. Possiamo anche realizzarlo." },
      { q: "Fatturate a ore?", a: "No. Il primo colloquio è gratuito. La diagnosi e la formazione hanno un prezzo fisso, concordato per iscritto prima di iniziare." },
      { q: "Cosa succede al costo della diagnosi se proseguiamo con voi?", a: "Viene scalato per intero dai primi mesi del percorso di trasformazione." },
      { q: "La formazione AI per il personale è obbligatoria?", a: "Secondo l'articolo 4 dell'AI Act europeo, in vigore da febbraio 2025, le aziende che usano sistemi di AI devono adottare misure per garantire un livello sufficiente di alfabetizzazione AI del personale che li utilizza. La nostra formazione e il registro delle presenze vi aiutano a rispettare questo obbligo." },
      { q: "Dobbiamo acquistare software dopo?", a: "No. Il piano è vostro. Dove serve un software, confrontiamo i fornitori e consigliamo quello adatto, indipendentemente dal marchio." },
      { q: "In quanto tempo rispondete?", a: "Entro un giorno lavorativo dalla vostra richiesta." },
    ],
  },
  end: { title: "Una risposta chiara sull'AI per la vostra azienda", sub: "Iniziate con un colloquio gratuito di 30 minuti. Senza impegno e senza pressioni commerciali.", cta: "Prenotate un colloquio gratuito di 30 minuti" },
  strip: { kicker: "Consulenza AI e diagnosi", title: "Non sapete da dove partire?", sub: "Un colloquio gratuito di 30 minuti, una diagnosi a prezzo fisso dei vostri 12 processi chiave o la formazione AI per il team.", cta: "Vedete le offerte di consulenza" },
};

const de: ConsultingCopy = {
  nav: "KI-Beratung",
  meta: {
    title: "KI-Beratung und Analyse für kleine und mittlere Unternehmen",
    description: "KI-Beratung für KMU ohne Stundensätze: ein kostenloses 30-Minuten-Gespräch, eine KI-Analyse Ihrer 12 Kernprozesse zum Festpreis mit schriftlicher Roadmap und KI-Schulungen für Ihr Team nach dem EU AI Act. Anbieterunabhängig; auf Wunsch setzen wir den Plan auch um.",
    keywords: ["KI-Beratung", "KI-Beratung für KMU", "KI-Berater Mittelstand", "KI-Readiness-Check", "Beratung digitale Transformation", "KI-Schulung Mitarbeiter AI Act"],
  },
  hero: {
    kicker: "KI-Beratung und Analyse",
    title: ["Klare Beratung zu KI,", "mit einem Plan, der sich umsetzen lässt."],
    lead: "Keine Stundensätze und keine Foliensätze. Wir sehen uns an, wie Ihr Unternehmen arbeitet, zeigen, wo KI und Automatisierung mehr Umsatz, mehr Gewinn oder mehr freie Zeit für die Inhaber bringen, und übergeben Ihnen einen schriftlichen Plan. Sie entscheiden, ob Sie ihn selbst oder mit uns umsetzen.",
    cta: "Kostenloses 30-Minuten-Gespräch buchen",
    cta2: "Die drei Angebote ansehen",
    proof: ["Festpreise, vor Beginn vereinbart", "Unabhängig von jedem Softwareanbieter", "Analyse wird beim Start des Pfads angerechnet", "Auf Deutsch, Englisch, Italienisch und Persisch"],
  },
  offers: {
    kicker: "Drei Angebote",
    title: "Beginnen Sie dort, wo Sie stehen",
    sub: "Jedes Angebot hat einen festen Umfang und ein schriftliches Ergebnis. Keines verpflichtet Sie zu mehr.",
    outputLabel: "Sie erhalten",
    items: [
      {
        id: "talk",
        tag: "Kostenlos",
        name: "30-Minuten-Gespräch",
        for: "Für Inhaber, die eine erste, ehrliche Einschätzung möchten.",
        get: ["Ihre Fragen zu KI und Automatisierung, verständlich beantwortet", "Wo Ihr Unternehmen auf den ersten Blick am meisten gewinnen kann", "Welcher nächste Schritt sinnvoll ist, falls überhaupt"],
        output: "Eine kurze schriftliche Zusammenfassung per E-Mail",
        price: "Kostenlos und unverbindlich",
        cta: "Gespräch buchen",
      },
      {
        id: "diagnosis",
        tag: "Empfohlen",
        name: "KI-Analyse Ihres Unternehmens",
        for: "Für Unternehmen, die genau wissen wollen, wo sie anfangen sollen.",
        get: ["Prüfung Ihrer 12 Kernprozesse, von der Anfrage bis zur Rechnung", "Automatisierungsgrad: wie viel Ihrer Arbeit schon von selbst läuft", "Drei schnelle Maßnahmen mit ihrer erwarteten Wirkung auf Umsatz, Gewinn oder die Zeit der Inhaber", "Roadmap entlang des Transformationspfads, mit Risiken nach DSGVO und EU AI Act"],
        output: "Ein schriftlicher Bericht und ein 45-minütiges Auswertungsgespräch",
        price: "Festpreis, voll angerechnet beim Start des Pfads",
        cta: "Analyse anfragen",
      },
      {
        id: "training",
        tag: "EU AI Act",
        name: "KI-Schulung für Ihr Team",
        for: "Für Unternehmen, deren Mitarbeitende KI schon nutzen oder bald nutzen werden.",
        get: ["Was KI im Arbeitsalltag kann und was nicht", "Sicherer Umgang mit Kundendaten und vertraulichen Dokumenten", "Praktische Übungen mit den Aufgaben Ihrer Branche", "Eine kurze Unternehmensregel für den KI-Einsatz bei der Arbeit"],
        output: "Schulungsunterlagen und ein Teilnahmenachweis, den Sie als Beleg der KI-Kompetenz aufbewahren können",
        price: "Festpreis pro Team",
        cta: "Schulung anfragen",
      },
    ],
    custom: "Sie haben eher ein konkretes Problem als eine allgemeine Frage?",
    customCta: "Beschreiben Sie es für eine individuelle Lösung",
  },
  how: {
    kicker: "So funktioniert es",
    title: "Vom ersten Gespräch zum Ergebnis",
    sub: "Jeder Schritt steht für sich. Sie können nach jedem aufhören und behalten, was Sie erhalten haben.",
    steps: [
      { t: "Gespräch", d: "Dreißig Minuten zu Ihrem Unternehmen, Ihren Zielen und Ihren Fragen. Kostenlos." },
      { t: "Analyse", d: "Wir prüfen Ihre 12 Kernprozesse, messen den Automatisierungsgrad und finden die schnellen Maßnahmen." },
      { t: "Plan", d: "Eine schriftliche Roadmap mit Prioritäten, erwarteten Ergebnissen, Kosten und Risiken. Sie gehört Ihnen." },
      { t: "Umsetzung", d: "Auf Wunsch setzen wir den Plan entlang des Transformationspfads um und berichten jeden Monat über die Ergebnisse." },
    ],
  },
  diff: {
    kicker: "Was uns unterscheidet",
    title: "Beratung von denen, die das Ergebnis auch liefern",
    path: "Den Transformationspfad ansehen",
    items: [
      { t: "Keine Stundenabrechnung", d: "Jedes Angebot hat festen Umfang und Festpreis, schriftlich vereinbart vor Beginn." },
      { t: "Unabhängig", d: "Wir verkaufen keine bestimmte Software. Wir empfehlen, was zu Ihren Prozessen und Ihrem Budget passt." },
      { t: "Ergebnisse statt Berichte", d: "Jede Empfehlung nennt das erwartete Ergebnis: mehr Umsatz, mehr Gewinn oder ein Unternehmen, das weniger von den Inhabern abhängt." },
      { t: "Ein Partner von der Beratung bis zur Umsetzung", d: "Dasselbe Team, das analysiert, kann die Lösungen einrichten, betreiben und messen, zu einer festen Monatsgebühr." },
    ],
  },
  faq: {
    kicker: "Fragen",
    title: "Häufige Fragen",
    items: [
      { q: "Was umfasst KI-Beratung für ein kleines Unternehmen?", a: "Wir prüfen, wie Ihr Unternehmen arbeitet, finden heraus, wo KI und Automatisierung den meisten Umsatz, Gewinn oder Zeitgewinn bringen, und liefern einen schriftlichen Plan mit Prioritäten, Kosten und Risiken. Auf Wunsch setzen wir ihn um." },
      { q: "Rechnen Sie nach Stunden ab?", a: "Nein. Das erste Gespräch ist kostenlos. Analyse und Schulung haben einen Festpreis, schriftlich vereinbart vor Beginn." },
      { q: "Was passiert mit der Analysegebühr, wenn wir mit Ihnen weitermachen?", a: "Sie wird voll auf Ihre ersten Monate im Transformationspfad angerechnet." },
      { q: "Ist eine KI-Schulung für unsere Mitarbeitenden Pflicht?", a: "Nach Artikel 4 des EU AI Act, anwendbar seit Februar 2025, müssen Unternehmen, die KI-Systeme einsetzen, Maßnahmen ergreifen, um ein ausreichendes Maß an KI-Kompetenz der Mitarbeitenden sicherzustellen, die diese Systeme nutzen. Unsere Schulung und der Teilnahmenachweis helfen Ihnen, diese Pflicht zu erfüllen." },
      { q: "Müssen wir danach Software kaufen?", a: "Nein. Der Plan gehört Ihnen. Wo Software nötig ist, vergleichen wir Anbieter und empfehlen den passenden, unabhängig von jedem Hersteller." },
      { q: "Wie schnell antworten Sie?", a: "Innerhalb eines Arbeitstages nach Ihrer Anfrage." },
    ],
  },
  end: { title: "Eine klare Antwort zu KI für Ihr Unternehmen", sub: "Beginnen Sie mit einem kostenlosen 30-Minuten-Gespräch. Unverbindlich und ohne Verkaufsdruck.", cta: "Kostenloses 30-Minuten-Gespräch buchen" },
  strip: { kicker: "KI-Beratung und Analyse", title: "Unsicher, wo Sie anfangen sollen?", sub: "Ein kostenloses 30-Minuten-Gespräch, eine Analyse Ihrer 12 Kernprozesse zum Festpreis oder eine KI-Schulung für Ihr Team.", cta: "Die Beratungsangebote ansehen" },
};

const fa: ConsultingCopy = {
  nav: "مشاوره هوش مصنوعی",
  meta: {
    title: "مشاوره و عارضه‌یابی هوش مصنوعی برای شرکت‌های کوچک و متوسط",
    description: "مشاوره هوش مصنوعی برای شرکت‌های کوچک و متوسط، بدون نرخ ساعتی: گفت‌وگوی رایگان ۳۰ دقیقه‌ای، عارضه‌یابی هوش مصنوعی ۱۲ فرایند اصلی شرکت با قیمت ثابت و نقشه‌ی راه مکتوب، و آموزش هوش مصنوعی برای کارکنان مطابق قانون هوش مصنوعی اروپا. مستقل از هر تأمین‌کننده؛ اجرای برنامه هم با ماست، اگر بخواهید.",
    keywords: ["مشاوره هوش مصنوعی", "مشاوره هوش مصنوعی برای کسب‌وکار", "عارضه‌یابی هوش مصنوعی", "مشاوره تحول دیجیتال", "آموزش هوش مصنوعی کارکنان", "ارزیابی آمادگی هوش مصنوعی"],
  },
  hero: {
    kicker: "مشاوره و عارضه‌یابی هوش مصنوعی",
    title: ["مشاوره‌ی روشن درباره‌ی هوش مصنوعی،", "با برنامه‌ای که بشود اجرا کرد."],
    lead: "بدون نرخ ساعتی و بدون اسلایدهای بی‌پایان. بررسی می‌کنیم شرکت شما چطور کار می‌کند، نشان می‌دهیم هوش مصنوعی و خودکارسازی کجا درآمد بیشتر، سود بیشتر یا وقت آزاد بیشتر برای مدیر می‌آورد، و برنامه‌ای مکتوب به شما می‌دهیم. تصمیم با شماست که آن را خودتان اجرا کنید یا با ما.",
    cta: "گفت‌وگوی رایگان ۳۰ دقیقه‌ای رزرو کنید",
    cta2: "سه پیشنهاد را ببینید",
    proof: ["قیمت ثابت، توافق‌شده پیش از شروع", "مستقل از هر تأمین‌کننده‌ی نرم‌افزار", "هزینه‌ی عارضه‌یابی با شروع مسیر برمی‌گردد", "به فارسی، انگلیسی، ایتالیایی و آلمانی"],
  },
  offers: {
    kicker: "سه پیشنهاد",
    title: "از همان جایی که هستید شروع کنید",
    sub: "هر پیشنهاد دامنه‌ی مشخص و نتیجه‌ی مکتوب دارد و شما را به هیچ چیز دیگری متعهد نمی‌کند.",
    outputLabel: "آنچه دریافت می‌کنید",
    items: [
      {
        id: "talk",
        tag: "رایگان",
        name: "گفت‌وگوی ۳۰ دقیقه‌ای",
        for: "برای مدیرانی که یک نظر اولیه و صادقانه می‌خواهند.",
        get: ["پاسخ روشن به پرسش‌های شما درباره‌ی هوش مصنوعی و خودکارسازی", "در نگاه اول، شرکت شما کجا بیشترین سود را می‌برد", "اگر قدم بعدی لازم است، کدام قدم"],
        output: "خلاصه‌ای کوتاه و مکتوب از گفت‌وگو با ایمیل",
        price: "رایگان و بدون تعهد",
        cta: "گفت‌وگو را رزرو کنید",
      },
      {
        id: "diagnosis",
        tag: "پیشنهاد ما",
        name: "عارضه‌یابی هوش مصنوعی شرکت",
        for: "برای شرکت‌هایی که می‌خواهند دقیقاً بدانند از کجا شروع کنند.",
        get: ["بررسی ۱۲ فرایند اصلی شرکت، از درخواست مشتری تا صدور فاکتور", "امتیاز خودکارسازی: چه سهمی از کار شما همین حالا خودکار انجام می‌شود", "سه اقدام سریع با اثر مورد انتظار بر درآمد، سود یا وقت مدیر", "نقشه‌ی راه در مسیر تحول، همراه با ریسک‌ها از نظر GDPR و قانون هوش مصنوعی اروپا"],
        output: "گزارش مکتوب و جلسه‌ی مرور ۴۵ دقیقه‌ای",
        price: "قیمت ثابت؛ اگر مسیر را شروع کنید، کامل از فاکتور کم می‌شود",
        cta: "درخواست عارضه‌یابی",
      },
      {
        id: "training",
        tag: "قانون AI اروپا",
        name: "آموزش هوش مصنوعی برای تیم شما",
        for: "برای شرکت‌هایی که کارکنانشان از هوش مصنوعی استفاده می‌کنند یا به‌زودی استفاده خواهند کرد.",
        get: ["هوش مصنوعی در کار روزانه چه می‌کند و چه نمی‌کند", "استفاده‌ی امن با داده‌ی مشتری و اسناد محرمانه", "تمرین عملی با کارهای واقعی صنعت شما", "یک قاعده‌ی کوتاه شرکتی برای استفاده از هوش مصنوعی در کار"],
        output: "جزوه‌ی آموزشی و گواهی حضور که می‌توانید به‌عنوان مدرک سواد هوش مصنوعی نگه دارید",
        price: "قیمت ثابت برای هر تیم",
        cta: "درخواست آموزش",
      },
    ],
    custom: "به‌جای یک پرسش کلی، یک مشکل مشخص دارید؟",
    customCta: "آن را برای راهکار اختصاصی شرح دهید",
  },
  how: {
    kicker: "روند کار",
    title: "از گفت‌وگوی اول تا نتیجه",
    sub: "هر قدم مستقل است. بعد از هر قدم می‌توانید بایستید و آنچه گرفته‌اید مال شماست.",
    steps: [
      { t: "گفت‌وگو", d: "سی دقیقه درباره‌ی شرکت، هدف‌ها و پرسش‌های شما. رایگان." },
      { t: "عارضه‌یابی", d: "۱۲ فرایند اصلی شما را بررسی می‌کنیم، امتیاز خودکارسازی را می‌سنجیم و اقدام‌های سریع را پیدا می‌کنیم." },
      { t: "برنامه", d: "نقشه‌ی راه مکتوب با اولویت‌ها، نتیجه‌های مورد انتظار، هزینه‌ها و ریسک‌ها. این برنامه مال شماست." },
      { t: "اجرا", d: "اگر بخواهید، برنامه را در مسیر تحول اجرا می‌کنیم و هر ماه نتیجه را گزارش می‌دهیم." },
    ],
  },
  diff: {
    kicker: "تفاوت ما",
    title: "مشاوره از کسانی که نتیجه را هم تحویل می‌دهند",
    path: "مسیر تحول را ببینید",
    items: [
      { t: "بدون صورت‌حساب ساعتی", d: "هر پیشنهاد دامنه و قیمت ثابت دارد که پیش از شروع، کتبی توافق می‌شود." },
      { t: "مستقل", d: "نرم‌افزار خاصی نمی‌فروشیم. چیزی را توصیه می‌کنیم که با فرایندها و بودجه‌ی شما جور باشد." },
      { t: "نتیجه، نه گزارش", d: "هر توصیه نتیجه‌ی مورد انتظارش را می‌گوید: درآمد بیشتر، سود بیشتر یا شرکتی که کمتر به مدیر وابسته است." },
      { t: "یک شریک، از مشاوره تا اجرا", d: "همان تیمی که عارضه‌یابی می‌کند، می‌تواند راهکارها را راه بیندازد، اداره کند و نتیجه را بسنجد؛ با هزینه‌ی ماهانه‌ی ثابت." },
    ],
  },
  faq: {
    kicker: "پرسش‌ها",
    title: "پرسش‌های پرتکرار",
    items: [
      { q: "مشاوره هوش مصنوعی برای یک شرکت کوچک شامل چه چیزی است؟", a: "بررسی می‌کنیم شرکت شما چطور کار می‌کند، پیدا می‌کنیم هوش مصنوعی و خودکارسازی کجا بیشترین درآمد، سود یا وقت آزاد را می‌آورد، و برنامه‌ای مکتوب با اولویت‌ها، هزینه‌ها و ریسک‌ها تحویل می‌دهیم. اجرای آن هم با ماست، اگر بخواهید." },
      { q: "ساعتی حساب می‌کنید؟", a: "نه. گفت‌وگوی اول رایگان است. عارضه‌یابی و آموزش قیمت ثابت دارند که پیش از شروع، کتبی توافق می‌شود." },
      { q: "اگر با شما ادامه دهیم، هزینه‌ی عارضه‌یابی چه می‌شود؟", a: "به‌طور کامل از ماه‌های اول مسیر تحول کم می‌شود." },
      { q: "آیا آموزش هوش مصنوعی برای کارکنان الزامی است؟", a: "طبق ماده‌ی ۴ قانون هوش مصنوعی اتحادیه‌ی اروپا که از فوریه‌ی ۲۰۲۵ اجرا می‌شود، شرکت‌هایی که از سامانه‌های هوش مصنوعی استفاده می‌کنند باید اقداماتی انجام دهند تا کارکنانی که با این سامانه‌ها کار می‌کنند سطح کافی از سواد هوش مصنوعی داشته باشند. آموزش ما و گواهی حضور به شما کمک می‌کند این الزام را رعایت کنید." },
      { q: "آیا بعد از آن باید نرم‌افزار بخریم؟", a: "نه. برنامه مال شماست. هر جا نرم‌افزار لازم باشد، تأمین‌کننده‌ها را مقایسه می‌کنیم و مناسب‌ترین را مستقل از هر برندی پیشنهاد می‌دهیم." },
      { q: "چقدر زود پاسخ می‌دهید؟", a: "ظرف یک روز کاری پس از درخواست شما." },
    ],
  },
  end: { title: "پاسخی روشن درباره‌ی هوش مصنوعی برای شرکت خودتان بگیرید", sub: "با یک گفت‌وگوی رایگان ۳۰ دقیقه‌ای شروع کنید. بدون تعهد و بدون فشار فروش.", cta: "گفت‌وگوی رایگان ۳۰ دقیقه‌ای رزرو کنید" },
  strip: { kicker: "مشاوره و عارضه‌یابی هوش مصنوعی", title: "نمی‌دانید از کجا شروع کنید؟", sub: "گفت‌وگوی رایگان ۳۰ دقیقه‌ای، عارضه‌یابی ۱۲ فرایند اصلی با قیمت ثابت، یا آموزش هوش مصنوعی برای تیم شما.", cta: "پیشنهادهای مشاوره را ببینید" },
};

const BY_LANG: Record<string, ConsultingCopy> = { en, it, de, fa };
export const consultingCopy = (locale: string): ConsultingCopy => BY_LANG[locale.slice(0, 2)] ?? en;

/** The chat tags a consulting request carries (lowercase letters only, as the chat API accepts). */
export const CONSULTING_NEEDS: Record<OfferId, string[]> = { talk: ["consulting", "talk"], diagnosis: ["consulting", "diagnosis"], training: ["consulting", "training"] };
