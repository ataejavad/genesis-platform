/*
 * Digital & AI transformation (Javad 2026-12-12, very important): one of our basic services, with its own section of
 * the site. The searched terms (digital transformation, AI transformation, trasformazione digitale, KI-Transformation,
 * تحول دیجیتال, تحول هوش مصنوعی …) are named on purpose so search engines and AI assistants find us; every line below
 * them still names the customer's result (sell results, not tools): no "AI agent", tokens or tool names.
 * The path stages are the levels L1–L4 (src/config/site-structure.ts LEVELS; L1 = free check-up, Persona = paid L5); industry content comes from the
 * industry × country rows (hub research), never from this file.
 */

type Item = { t: string; d: string };
type Stage = { id: "checkup" | "start" | "grow" | "autopilot"; get: string; measure: string };

export type TransformationCopy = {
  nav: string;
  meta: { title: string; description: string; keywords: string[] };
  hero: { kicker: string; title: [string, string]; lead: string; cta: string; cta2: string; proof: string[] };
  terms: { kicker: string; title: string; items: Item[] };
  outcomes: { kicker: string; title: string; sub: string; items: (Item & { k: string })[] };
  path: { kicker: string; title: string; sub: string; get: string; measure: string; stages: Stage[]; cta: string };
  areas: { kicker: string; title: string; sub: string };
  how: { kicker: string; title: string; items: Item[] };
  report: { kicker: string; title: string; sub: string; card: string; tag: string; kpis: { v: string; l: string }[]; note: string };
  industry: { kicker: string; title: string; sub: string };
  faq: { kicker: string; title: string; items: { q: string; a: string }[] };
  end: { title: string; sub: string; cta: string };
  /** a short band on the home page and the packages page */
  band: { kicker: string; title: string; sub: string; cta: string; pathNote: string };
  /** the block on every industry × country site, filled from that site's research row */
  hub: { kicker: string; title: string; sub: string; aiUse: string; losses: string; steps: string; step1: string; cta: string };
};

const en: TransformationCopy = {
  nav: "Transformation",
  meta: {
    title: "Digital & AI transformation for small and mid-sized companies",
    description: "Digital transformation and AI transformation for SMEs, done for you: more revenue, more profit and a company that runs without depending on the owner. Step by step, fixed monthly fee, results reported every month.",
    keywords: ["digital transformation", "AI transformation", "digital transformation for SMEs", "AI adoption", "business transformation", "digitalisation", "AI for small business"],
  },
  hero: {
    kicker: "Digital & AI transformation",
    title: ["Digital and AI transformation,", "measured in results."],
    lead: "We transform how your company sells, serves its customers and runs, one area at a time. No big project and no new software to learn: every month you see what changed in euros, hours and won jobs.",
    cta: "Get your free transformation map",
    cta2: "See the path",
    proof: ["Fixed monthly fee, no large upfront project", "Any provider, no lock-in", "Data stays in the EU", "You approve every change"],
  },
  terms: {
    kicker: "In plain words",
    title: "What transformation means for a company like yours",
    items: [
      { t: "Digital transformation", d: "Work that lives on paper, in phone calls and in people's heads moves into connected systems: every request, quote, deadline and invoice is recorded once and visible to the right person." },
      { t: "AI transformation", d: "Once the work is digital, the repetitive part is done automatically: calls answered, quotes prepared, documents checked, reminders sent. People keep the decisions." },
      { t: "Business transformation", d: "The result is a company that sells more, wastes less and no longer depends on one person being there every day." },
    ],
  },
  outcomes: {
    kicker: "What it changes",
    title: "Three results, nothing else",
    sub: "We judge every step of the transformation by one question: does it bring revenue, profit or independence?",
    items: [
      { k: "Revenue", t: "More revenue", d: "Every enquiry answered, quotes out the same day, open quotes followed up, tenders and incentives found for you." },
      { k: "Profit", t: "More profit", d: "Lower running costs, fewer hours on paperwork, no duplicate software, every incentive you are entitled to claimed." },
      { k: "Independence", t: "A company that runs without you", d: "Processes written down and running, deadlines watched, one page a month for the owner. Less risk, higher company value." },
    ],
  },
  path: {
    kicker: "The transformation path",
    title: "Four stages, at your pace",
    sub: "Our packages are the stages of your company's transformation. You move to the next stage only when the last one has paid off.",
    get: "What you get",
    measure: "How we measure it",
    stages: [
      { id: "checkup", get: "Your transformation map: where your company loses time and money today, what to change first and what it is worth.", measure: "Hours and euros at stake, per area" },
      { id: "start", get: "The first area runs on its own, for example enquiries and quotes. We set it up with the tools you already have.", measure: "Answered enquiries, quotes sent, jobs won" },
      { id: "grow", get: "Several areas work together: sales, customer service, costs and deadlines share one picture of your company.", measure: "Revenue added, costs removed, hours saved" },
      { id: "autopilot", get: "Daily operations run without you. You see exceptions and decisions only, with one fixed contact.", measure: "Decisions that still need the owner" },
    ],
    cta: "Start with stage 1, free",
  },
  areas: { kicker: "Where we start", title: "The five areas we transform", sub: "Every transformation starts with one concrete problem in one area. These are the areas and the results we deliver in each." },
  how: {
    kicker: "How we work",
    title: "We integrate and run; we do not sell you software",
    items: [
      { t: "Neutral", d: "We choose the best available solution for your problem from any provider, and we can switch it without changing what you bought." },
      { t: "Done for you", d: "We connect it to your phone, email, accounting and existing software, train your team and keep it running." },
      { t: "Fixed monthly fee", d: "One fee per area, no large upfront project. You can stop at the end of any month." },
      { t: "In your language and your law", d: "A fixed contact who knows your industry, your country's rules and its incentives." },
    ],
  },
  report: {
    kicker: "Every month",
    title: "Your transformation report",
    sub: "One page that shows what changed: not activity, but results.",
    card: "Monthly transformation report",
    tag: "Example",
    kpis: [{ v: "41 h", l: "hours saved" }, { v: "€2,350", l: "costs removed" }, { v: "€9,800", l: "revenue from won quotes" }, { v: "6", l: "decisions that still needed you" }],
    note: "Example figures. Your report shows your own numbers.",
  },
  industry: { kicker: "Your industry", title: "Transformation maps by industry and country", sub: "Every industry hub shows where companies in that trade lose time and money, the official figures on technology use, and the first steps that pay off." },
  faq: {
    kicker: "Questions",
    title: "Frequently asked questions",
    items: [
      { q: "What is digital transformation for a small company?", a: "It means moving everyday work (requests, quotes, orders, deadlines, invoices) from paper, phone and memory into connected systems, so nothing is lost and the right person sees it in time." },
      { q: "What is the difference between digital transformation and AI transformation?", a: "Digital transformation records the work; AI transformation then does the repetitive part automatically, such as answering, preparing quotes and checking documents, while your people keep the decisions." },
      { q: "Do we have to replace our software?", a: "Usually not. We start from what you already use and connect it. We only suggest a change when it clearly lowers cost or saves time." },
      { q: "How long does it take?", a: "The free transformation map takes minutes. The first area usually runs within a few weeks; each further area is added only once the previous one has shown its result." },
      { q: "How much does it cost?", a: "A fixed monthly fee per area, agreed before we start, with no large upfront project. We show the expected payback before you decide." },
      { q: "Is our data safe?", a: "Your data stays in the EU, is processed under the GDPR and is used only to deliver your results." },
    ],
  },
  end: { title: "Start your company's transformation today", sub: "Your free transformation map shows where to begin and what it is worth.", cta: "Get your free transformation map" },
  band: { kicker: "Digital & AI transformation", title: "Transform your company step by step, measured in results", sub: "More revenue, more profit and a company that runs without depending on you. One area at a time, fixed monthly fee.", cta: "How the transformation works", pathNote: "These levels are your company's digital and AI transformation path." },
  hub: { kicker: "Digital & AI transformation", title: "Digital and AI transformation for {trade}", sub: "Where companies in this trade lose time and money today, and the first steps that pay off.", aiUse: "of companies in this sector already use AI", losses: "Where time and money are lost", steps: "Your transformation path", step1: "Free transformation map of your company", cta: "How the transformation works" },
};

const it: TransformationCopy = {
  nav: "Trasformazione",
  meta: {
    title: "Trasformazione digitale e AI per PMI",
    description: "Trasformazione digitale e trasformazione AI per piccole e medie imprese, chiavi in mano: più fatturato, più margine e un'azienda che non dipende dal titolare. Un passo alla volta, canone mensile fisso, risultati ogni mese.",
    keywords: ["trasformazione digitale", "trasformazione AI", "trasformazione digitale PMI", "intelligenza artificiale per le imprese", "digitalizzazione PMI", "adozione dell'intelligenza artificiale"],
  },
  hero: {
    kicker: "Trasformazione digitale e AI",
    title: ["Trasformazione digitale e AI,", "misurata in risultati."],
    lead: "Trasformiamo il modo in cui la tua azienda vende, segue i clienti e lavora, un'area alla volta. Nessun grande progetto e nessun nuovo software da imparare: ogni mese vedi cosa è cambiato in euro, ore e commesse vinte.",
    cta: "Ricevi la tua mappa di trasformazione gratuita",
    cta2: "Vedi il percorso",
    proof: ["Canone mensile fisso, nessun grande progetto iniziale", "Qualsiasi fornitore, nessun vincolo", "Dati nell'UE", "Approvi ogni modifica"],
  },
  terms: {
    kicker: "In parole semplici",
    title: "Cosa significa trasformazione per un'azienda come la tua",
    items: [
      { t: "Trasformazione digitale", d: "Il lavoro che oggi vive su carta, al telefono e nella testa delle persone passa in sistemi collegati: ogni richiesta, preventivo, scadenza e fattura è registrata una volta e visibile a chi serve." },
      { t: "Trasformazione AI", d: "Quando il lavoro è digitale, la parte ripetitiva si fa da sola: chiamate gestite, preventivi preparati, documenti controllati, promemoria inviati. Le decisioni restano alle persone." },
      { t: "Trasformazione aziendale", d: "Il risultato è un'azienda che vende di più, spreca di meno e non dipende più dalla presenza quotidiana di una sola persona." },
    ],
  },
  outcomes: {
    kicker: "Cosa cambia",
    title: "Tre risultati, nient'altro",
    sub: "Valutiamo ogni passo della trasformazione con una sola domanda: porta fatturato, margine o indipendenza?",
    items: [
      { k: "Fatturato", t: "Più fatturato", d: "Ogni richiesta ha risposta, preventivi inviati in giornata, preventivi aperti seguiti, bandi e incentivi trovati per te." },
      { k: "Margine", t: "Più margine", d: "Costi fissi più bassi, meno ore di pratiche, nessun software doppio, ogni incentivo a cui hai diritto ottenuto." },
      { k: "Indipendenza", t: "Un'azienda che va avanti senza di te", d: "Processi scritti e operativi, scadenze sotto controllo, una pagina al mese per il titolare. Meno rischio, più valore dell'azienda." },
    ],
  },
  path: {
    kicker: "Il percorso di trasformazione",
    title: "Quattro tappe, al tuo ritmo",
    sub: "I nostri pacchetti sono le tappe della trasformazione della tua azienda. Passi alla tappa successiva solo quando la precedente ha reso.",
    get: "Cosa ottieni",
    measure: "Come lo misuriamo",
    stages: [
      { id: "checkup", get: "La tua mappa di trasformazione: dove l'azienda perde tempo e denaro oggi, cosa cambiare per primo e quanto vale.", measure: "Ore ed euro in gioco, per area" },
      { id: "start", get: "La prima area va avanti da sola, per esempio richieste e preventivi. La impostiamo con gli strumenti che già usi.", measure: "Richieste gestite, preventivi inviati, commesse vinte" },
      { id: "grow", get: "Più aree lavorano insieme: vendite, servizio clienti, costi e scadenze condividono un unico quadro dell'azienda.", measure: "Fatturato in più, costi tolti, ore risparmiate" },
      { id: "autopilot", get: "La gestione quotidiana va avanti senza di te. Vedi solo eccezioni e decisioni, con un referente fisso.", measure: "Decisioni che richiedono ancora il titolare" },
    ],
    cta: "Inizia dalla tappa 1, gratis",
  },
  areas: { kicker: "Da dove partiamo", title: "Le cinque aree che trasformiamo", sub: "Ogni trasformazione parte da un problema concreto in un'area. Ecco le aree e i risultati che portiamo in ciascuna." },
  how: {
    kicker: "Come lavoriamo",
    title: "Integriamo e gestiamo; non ti vendiamo software",
    items: [
      { t: "Neutrali", d: "Scegliamo la soluzione migliore per il tuo problema tra tutti i fornitori e possiamo cambiarla senza cambiare ciò che hai acquistato." },
      { t: "Chiavi in mano", d: "La colleghiamo a telefono, email, contabilità e software che già usi, formiamo il tuo team e la manteniamo in funzione." },
      { t: "Canone mensile fisso", d: "Un canone per area, nessun grande progetto iniziale. Puoi interrompere alla fine di ogni mese." },
      { t: "Nella tua lingua e secondo le tue regole", d: "Un referente fisso che conosce il tuo settore, le norme del tuo Paese e i suoi incentivi." },
    ],
  },
  report: {
    kicker: "Ogni mese",
    title: "Il tuo report di trasformazione",
    sub: "Una pagina che mostra cosa è cambiato: non attività, ma risultati.",
    card: "Report mensile di trasformazione",
    tag: "Esempio",
    kpis: [{ v: "41 h", l: "ore risparmiate" }, { v: "€2.350", l: "costi eliminati" }, { v: "€9.800", l: "fatturato da preventivi vinti" }, { v: "6", l: "decisioni che richiedevano ancora te" }],
    note: "Cifre di esempio. Il tuo report mostra i tuoi numeri.",
  },
  industry: { kicker: "Il tuo settore", title: "Mappe di trasformazione per settore e Paese", sub: "Ogni hub di settore mostra dove le imprese di quel mestiere perdono tempo e denaro, i dati ufficiali sull'uso della tecnologia e i primi passi che rendono." },
  faq: {
    kicker: "Domande",
    title: "Domande frequenti",
    items: [
      { q: "Cos'è la trasformazione digitale per una piccola impresa?", a: "Significa spostare il lavoro di ogni giorno (richieste, preventivi, ordini, scadenze, fatture) da carta, telefono e memoria a sistemi collegati, così nulla si perde e la persona giusta lo vede in tempo." },
      { q: "Che differenza c'è tra trasformazione digitale e trasformazione AI?", a: "La trasformazione digitale registra il lavoro; la trasformazione AI poi svolge da sola la parte ripetitiva, come rispondere, preparare preventivi e controllare documenti, mentre le decisioni restano alle tue persone." },
      { q: "Dobbiamo cambiare i nostri software?", a: "Di solito no. Partiamo da ciò che usi già e lo colleghiamo. Proponiamo un cambio solo quando riduce chiaramente i costi o fa risparmiare tempo." },
      { q: "Quanto tempo richiede?", a: "La mappa di trasformazione gratuita richiede pochi minuti. La prima area di solito è operativa in poche settimane; ogni area successiva si aggiunge solo quando la precedente ha mostrato il suo risultato." },
      { q: "Quanto costa?", a: "Un canone mensile fisso per area, concordato prima di iniziare, senza un grande progetto iniziale. Ti mostriamo il ritorno atteso prima che tu decida." },
      { q: "I nostri dati sono al sicuro?", a: "I tuoi dati restano nell'UE, sono trattati secondo il GDPR e usati solo per ottenere i tuoi risultati." },
    ],
  },
  end: { title: "Inizia oggi la trasformazione della tua azienda", sub: "La mappa di trasformazione gratuita ti mostra da dove partire e quanto vale.", cta: "Ricevi la tua mappa di trasformazione gratuita" },
  band: { kicker: "Trasformazione digitale e AI", title: "Trasforma la tua azienda passo dopo passo, misurando i risultati", sub: "Più fatturato, più margine e un'azienda che non dipende da te. Un'area alla volta, canone mensile fisso.", cta: "Come funziona la trasformazione", pathNote: "Questi livelli sono il percorso di trasformazione digitale e AI della tua azienda." },
  hub: { kicker: "Trasformazione digitale e AI", title: "Trasformazione digitale e AI per {trade}", sub: "Dove le imprese di questo settore perdono tempo e denaro oggi, e i primi passi che rendono.", aiUse: "delle imprese del settore usa già l'intelligenza artificiale", losses: "Dove si perdono tempo e denaro", steps: "Il tuo percorso di trasformazione", step1: "Mappa di trasformazione gratuita della tua azienda", cta: "Come funziona la trasformazione" },
};

const de: TransformationCopy = {
  nav: "Transformation",
  meta: {
    title: "Digitale Transformation und KI-Transformation für den Mittelstand",
    description: "Digitale Transformation und KI-Transformation für kleine und mittlere Unternehmen, komplett umgesetzt: mehr Umsatz, mehr Gewinn und ein Unternehmen, das nicht vom Inhaber abhängt. Schritt für Schritt, feste Monatsgebühr, Ergebnisse jeden Monat.",
    keywords: ["digitale Transformation", "KI-Transformation", "Digitalisierung im Mittelstand", "KI-Einführung", "künstliche Intelligenz für KMU", "Digitalisierung KMU"],
  },
  hero: {
    kicker: "Digitale & KI-Transformation",
    title: ["Digitale Transformation und KI,", "gemessen am Ergebnis."],
    lead: "Wir verändern, wie Ihr Unternehmen verkauft, Kunden betreut und arbeitet, Bereich für Bereich. Kein Großprojekt und keine neue Software zum Lernen: Jeden Monat sehen Sie, was sich verändert hat, in Euro, Stunden und gewonnenen Aufträgen.",
    cta: "Kostenlose Transformationskarte erhalten",
    cta2: "Den Weg ansehen",
    proof: ["Feste Monatsgebühr, kein Großprojekt vorab", "Jeder Anbieter, keine Bindung", "Daten bleiben in der EU", "Sie geben jede Änderung frei"],
  },
  terms: {
    kicker: "Einfach erklärt",
    title: "Was Transformation für ein Unternehmen wie Ihres bedeutet",
    items: [
      { t: "Digitale Transformation", d: "Arbeit, die heute auf Papier, am Telefon und in den Köpfen liegt, wandert in verbundene Systeme: Jede Anfrage, jedes Angebot, jede Frist und jede Rechnung wird einmal erfasst und ist für die richtige Person sichtbar." },
      { t: "KI-Transformation", d: "Ist die Arbeit digital, erledigt sich der wiederkehrende Teil von selbst: Anrufe beantwortet, Angebote vorbereitet, Unterlagen geprüft, Erinnerungen verschickt. Die Entscheidungen bleiben bei den Menschen." },
      { t: "Unternehmenstransformation", d: "Das Ergebnis ist ein Unternehmen, das mehr verkauft, weniger verschwendet und nicht mehr davon abhängt, dass eine Person jeden Tag da ist." },
    ],
  },
  outcomes: {
    kicker: "Was sich ändert",
    title: "Drei Ergebnisse, nichts anderes",
    sub: "Jeden Schritt der Transformation messen wir an einer Frage: Bringt er Umsatz, Gewinn oder Unabhängigkeit?",
    items: [
      { k: "Umsatz", t: "Mehr Umsatz", d: "Jede Anfrage beantwortet, Angebote am selben Tag raus, offene Angebote nachgefasst, Ausschreibungen und Förderungen für Sie gefunden." },
      { k: "Gewinn", t: "Mehr Gewinn", d: "Niedrigere laufende Kosten, weniger Stunden Papierkram, keine doppelte Software, jede Förderung genutzt, die Ihnen zusteht." },
      { k: "Unabhängigkeit", t: "Ein Unternehmen, das ohne Sie läuft", d: "Abläufe beschrieben und in Betrieb, Fristen überwacht, eine Seite im Monat für den Inhaber. Weniger Risiko, höherer Unternehmenswert." },
    ],
  },
  path: {
    kicker: "Der Transformationsweg",
    title: "Vier Stufen, in Ihrem Tempo",
    sub: "Unsere Pakete sind die Stufen der Transformation Ihres Unternehmens. Die nächste Stufe folgt erst, wenn sich die vorige gelohnt hat.",
    get: "Was Sie bekommen",
    measure: "Woran wir es messen",
    stages: [
      { id: "checkup", get: "Ihre Transformationskarte: wo Ihr Unternehmen heute Zeit und Geld verliert, was zuerst zu ändern ist und was es wert ist.", measure: "Stunden und Euro, die auf dem Spiel stehen, je Bereich" },
      { id: "start", get: "Der erste Bereich läuft von selbst, zum Beispiel Anfragen und Angebote. Wir richten ihn mit den Werkzeugen ein, die Sie schon haben.", measure: "Beantwortete Anfragen, versandte Angebote, gewonnene Aufträge" },
      { id: "grow", get: "Mehrere Bereiche arbeiten zusammen: Vertrieb, Kundenservice, Kosten und Fristen teilen ein Bild Ihres Unternehmens.", measure: "Mehr Umsatz, gesenkte Kosten, gesparte Stunden" },
      { id: "autopilot", get: "Der Alltag läuft ohne Sie. Sie sehen nur Ausnahmen und Entscheidungen, mit einem festen Ansprechpartner.", measure: "Entscheidungen, die noch den Inhaber brauchen" },
    ],
    cta: "Mit Stufe 1 beginnen, kostenlos",
  },
  areas: { kicker: "Wo wir anfangen", title: "Die fünf Bereiche, die wir transformieren", sub: "Jede Transformation beginnt mit einem konkreten Problem in einem Bereich. Das sind die Bereiche und die Ergebnisse, die wir dort liefern." },
  how: {
    kicker: "Wie wir arbeiten",
    title: "Wir integrieren und betreiben; wir verkaufen Ihnen keine Software",
    items: [
      { t: "Neutral", d: "Wir wählen die beste Lösung für Ihr Problem bei jedem Anbieter und können sie wechseln, ohne dass sich ändert, was Sie gekauft haben." },
      { t: "Komplett umgesetzt", d: "Wir verbinden sie mit Telefon, E-Mail, Buchhaltung und vorhandener Software, schulen Ihr Team und halten alles in Betrieb." },
      { t: "Feste Monatsgebühr", d: "Eine Gebühr je Bereich, kein Großprojekt vorab. Kündbar zum Ende jedes Monats." },
      { t: "In Ihrer Sprache und nach Ihrem Recht", d: "Ein fester Ansprechpartner, der Ihre Branche, die Regeln Ihres Landes und seine Förderungen kennt." },
    ],
  },
  report: {
    kicker: "Jeden Monat",
    title: "Ihr Transformationsbericht",
    sub: "Eine Seite, die zeigt, was sich verändert hat: keine Aktivitäten, sondern Ergebnisse.",
    card: "Monatlicher Transformationsbericht",
    tag: "Beispiel",
    kpis: [{ v: "41 Std.", l: "gesparte Stunden" }, { v: "2.350 €", l: "gesenkte Kosten" }, { v: "9.800 €", l: "Umsatz aus gewonnenen Angeboten" }, { v: "6", l: "Entscheidungen, die Sie noch brauchten" }],
    note: "Beispielzahlen. Ihr Bericht zeigt Ihre eigenen Zahlen.",
  },
  industry: { kicker: "Ihre Branche", title: "Transformationskarten nach Branche und Land", sub: "Jeder Branchen-Hub zeigt, wo Betriebe dieser Branche Zeit und Geld verlieren, die amtlichen Zahlen zur Technologienutzung und die ersten Schritte, die sich lohnen." },
  faq: {
    kicker: "Fragen",
    title: "Häufige Fragen",
    items: [
      { q: "Was bedeutet digitale Transformation für ein kleines Unternehmen?", a: "Die tägliche Arbeit (Anfragen, Angebote, Aufträge, Fristen, Rechnungen) wandert von Papier, Telefon und Gedächtnis in verbundene Systeme, damit nichts verloren geht und die richtige Person es rechtzeitig sieht." },
      { q: "Was ist der Unterschied zwischen digitaler Transformation und KI-Transformation?", a: "Die digitale Transformation erfasst die Arbeit; die KI-Transformation erledigt danach den wiederkehrenden Teil selbst, etwa Antworten, Angebotsentwürfe und Dokumentenprüfung, während Ihre Mitarbeitenden entscheiden." },
      { q: "Müssen wir unsere Software ersetzen?", a: "Meistens nicht. Wir starten mit dem, was Sie schon nutzen, und verbinden es. Einen Wechsel schlagen wir nur vor, wenn er klar Kosten senkt oder Zeit spart." },
      { q: "Wie lange dauert es?", a: "Die kostenlose Transformationskarte dauert wenige Minuten. Der erste Bereich läuft meist nach wenigen Wochen; jeder weitere kommt erst dazu, wenn der vorige sein Ergebnis gezeigt hat." },
      { q: "Was kostet es?", a: "Eine feste Monatsgebühr je Bereich, vor dem Start vereinbart, ohne Großprojekt vorab. Die erwartete Amortisation zeigen wir Ihnen, bevor Sie entscheiden." },
      { q: "Sind unsere Daten sicher?", a: "Ihre Daten bleiben in der EU, werden nach DSGVO verarbeitet und nur für Ihre Ergebnisse verwendet." },
    ],
  },
  end: { title: "Beginnen Sie heute mit der Transformation Ihres Unternehmens", sub: "Ihre kostenlose Transformationskarte zeigt, wo Sie anfangen und was es wert ist.", cta: "Kostenlose Transformationskarte erhalten" },
  band: { kicker: "Digitale Transformation & KI", title: "Transformieren Sie Ihr Unternehmen Schritt für Schritt, gemessen am Ergebnis", sub: "Mehr Umsatz, mehr Gewinn und ein Unternehmen, das nicht von Ihnen abhängt. Ein Bereich nach dem anderen, feste Monatsgebühr.", cta: "So funktioniert die Transformation", pathNote: "Diese Stufen sind der Weg Ihres Unternehmens durch die digitale und die KI-Transformation." },
  hub: { kicker: "Digitale Transformation & KI", title: "Digitale Transformation und KI für {trade}", sub: "Wo Betriebe dieser Branche heute Zeit und Geld verlieren, und die ersten Schritte, die sich lohnen.", aiUse: "der Unternehmen dieser Branche nutzen bereits KI", losses: "Wo Zeit und Geld verloren gehen", steps: "Ihr Transformationsweg", step1: "Kostenlose Transformationskarte Ihres Unternehmens", cta: "So funktioniert die Transformation" },
};

const fa: TransformationCopy = {
  nav: "تحول دیجیتال",
  meta: {
    title: "تحول دیجیتال و تحول هوش مصنوعی برای شرکت‌های کوچک و متوسط",
    description: "تحول دیجیتال و تحول هوش مصنوعی (AI) برای شرکت‌های کوچک و متوسط، از صفر تا اجرا: فروش بیشتر، سود بیشتر و شرکتی که به حضور مدیر وابسته نیست. گام‌به‌گام، با هزینه‌ی ماهانه‌ی ثابت و گزارش نتیجه در هر ماه.",
    keywords: ["تحول دیجیتال", "تحول هوش مصنوعی", "تحول AI", "تحول دیجیتال شرکت‌ها", "هوش مصنوعی برای کسب‌وکار", "دیجیتالی‌سازی"],
  },
  hero: {
    kicker: "تحول دیجیتال و تحول هوش مصنوعی",
    title: ["تحول دیجیتال و هوش مصنوعی،", "سنجیده با نتیجه."],
    lead: "شیوه‌ی فروش، خدمت به مشتری و اداره‌ی شرکت شما را بخش به بخش متحول می‌کنیم. نه پروژه‌ی سنگینی در کار است و نه نرم‌افزار تازه‌ای برای یادگرفتن: هر ماه می‌بینید چه چیزی به یورو، ساعت و سفارش برنده تغییر کرده است.",
    cta: "نقشه‌ی تحول رایگان خود را بگیرید",
    cta2: "مسیر را ببینید",
    proof: ["هزینه‌ی ماهانه‌ی ثابت، بدون پروژه‌ی سنگین اولیه", "هر تأمین‌کننده، بدون وابستگی", "داده در اتحادیه‌ی اروپا می‌ماند", "هر تغییری با تأیید شماست"],
  },
  terms: {
    kicker: "به زبان ساده",
    title: "تحول برای شرکتی مثل شما یعنی چه",
    items: [
      { t: "تحول دیجیتال", d: "کاری که امروز روی کاغذ، پشت تلفن و در ذهن افراد است به سیستم‌های به‌هم‌پیوسته منتقل می‌شود: هر درخواست، پیش‌فاکتور، مهلت و فاکتور یک بار ثبت می‌شود و فرد درست آن را می‌بیند." },
      { t: "تحول هوش مصنوعی (AI)", d: "وقتی کار دیجیتال شد، بخش تکراری آن خودکار انجام می‌شود: پاسخ به تماس‌ها، آماده‌کردن پیش‌فاکتور، بررسی مدارک و ارسال یادآوری. تصمیم‌ها با افراد می‌ماند." },
      { t: "تحول کسب‌وکار", d: "نتیجه، شرکتی است که بیشتر می‌فروشد، کمتر هدر می‌دهد و دیگر به حضور هرروزه‌ی یک نفر وابسته نیست." },
    ],
  },
  outcomes: {
    kicker: "چه چیزی تغییر می‌کند",
    title: "سه نتیجه، نه چیز دیگر",
    sub: "هر گام تحول را با یک پرسش می‌سنجیم: درآمد، سود یا استقلال می‌آورد؟",
    items: [
      { k: "درآمد", t: "درآمد بیشتر", d: "هر درخواست پاسخ می‌گیرد، پیش‌فاکتورها همان روز ارسال و پیگیری می‌شوند، مناقصه‌ها و مشوق‌ها برای شما پیدا می‌شوند." },
      { k: "سود", t: "سود بیشتر", d: "هزینه‌ی جاری کمتر، ساعت کمتر برای کاغذبازی، بدون نرم‌افزار تکراری و دریافت هر مشوقی که حق شماست." },
      { k: "استقلال", t: "شرکتی که بدون شما می‌چرخد", d: "فرایندها مکتوب و در جریان، مهلت‌ها زیر نظر، ماهی یک صفحه گزارش برای مدیر. ریسک کمتر و ارزش بیشتر برای شرکت." },
    ],
  },
  path: {
    kicker: "مسیر تحول",
    title: "چهار مرحله، با سرعت شما",
    sub: "بسته‌های ما همان مراحل تحول شرکت شما هستند. به مرحله‌ی بعد فقط وقتی می‌روید که مرحله‌ی قبل نتیجه داده باشد.",
    get: "آنچه می‌گیرید",
    measure: "چطور می‌سنجیم",
    stages: [
      { id: "checkup", get: "نقشه‌ی تحول شما: شرکت امروز کجا وقت و پول از دست می‌دهد، اول چه چیزی باید تغییر کند و ارزشش چقدر است.", measure: "ساعت و یوروی در خطر، به تفکیک هر بخش" },
      { id: "start", get: "اولین بخش خودش کار می‌کند، مثلاً درخواست‌ها و پیش‌فاکتورها. آن را با ابزارهایی که همین حالا دارید راه می‌اندازیم.", measure: "درخواست‌های پاسخ‌داده‌شده، پیش‌فاکتورهای ارسالی، سفارش‌های برنده" },
      { id: "grow", get: "چند بخش با هم کار می‌کنند: فروش، خدمت به مشتری، هزینه‌ها و مهلت‌ها یک تصویر مشترک از شرکت دارند.", measure: "درآمد افزوده، هزینه‌ی حذف‌شده، ساعت صرفه‌جویی‌شده" },
      { id: "autopilot", get: "کار روزمره بدون شما پیش می‌رود. فقط استثناها و تصمیم‌ها را می‌بینید، با یک مسئول ثابت.", measure: "تصمیم‌هایی که هنوز به مدیر نیاز دارند" },
    ],
    cta: "از مرحله‌ی ۱ رایگان شروع کنید",
  },
  areas: { kicker: "از کجا شروع می‌کنیم", title: "پنج بخشی که متحول می‌کنیم", sub: "هر تحول با یک مشکل مشخص در یک بخش شروع می‌شود. این بخش‌ها و نتیجه‌ای است که در هر کدام می‌دهیم." },
  how: {
    kicker: "روش کار ما",
    title: "یکپارچه می‌کنیم و اداره می‌کنیم؛ نرم‌افزار نمی‌فروشیم",
    items: [
      { t: "بی‌طرف", d: "بهترین راه‌حل موجود برای مشکل شما را از هر تأمین‌کننده‌ای انتخاب می‌کنیم و می‌توانیم آن را عوض کنیم، بی‌آنکه آنچه خریده‌اید تغییر کند." },
      { t: "اجرای کامل", d: "آن را به تلفن، ایمیل، حسابداری و نرم‌افزارهای فعلی شما وصل می‌کنیم، تیمتان را آموزش می‌دهیم و آن را سرپا نگه می‌داریم." },
      { t: "هزینه‌ی ماهانه‌ی ثابت", d: "برای هر بخش یک هزینه‌ی ماهانه، بدون پروژه‌ی سنگین اولیه. پایان هر ماه می‌توانید متوقف کنید." },
      { t: "به زبان و قانون شما", d: "یک مسئول ثابت که صنعت شما، قوانین کشورتان و مشوق‌های آن را می‌شناسد." },
    ],
  },
  report: {
    kicker: "هر ماه",
    title: "گزارش تحول شما",
    sub: "یک صفحه که نشان می‌دهد چه چیزی تغییر کرد: نه فعالیت، بلکه نتیجه.",
    card: "گزارش ماهانه‌ی تحول",
    tag: "نمونه",
    kpis: [{ v: "۴۱ ساعت", l: "صرفه‌جویی در زمان" }, { v: "€۲٬۳۵۰", l: "هزینه‌ی حذف‌شده" }, { v: "€۹٬۸۰۰", l: "درآمد از پیش‌فاکتورهای برنده" }, { v: "۶", l: "تصمیمی که هنوز به شما نیاز داشت" }],
    note: "اعداد نمونه هستند. گزارش شما اعداد خودتان را نشان می‌دهد.",
  },
  industry: { kicker: "صنعت شما", title: "نقشه‌ی تحول برای هر صنعت و کشور", sub: "هر هاب صنعت نشان می‌دهد شرکت‌های آن صنف کجا وقت و پول از دست می‌دهند، آمار رسمی استفاده از فناوری چیست و اولین گام‌های سودآور کدام‌اند." },
  faq: {
    kicker: "پرسش‌ها",
    title: "پرسش‌های پرتکرار",
    items: [
      { q: "تحول دیجیتال برای یک شرکت کوچک یعنی چه؟", a: "یعنی کار روزانه (درخواست، پیش‌فاکتور، سفارش، مهلت، فاکتور) از کاغذ، تلفن و حافظه به سیستم‌های به‌هم‌پیوسته منتقل شود تا چیزی گم نشود و فرد درست آن را به‌موقع ببیند." },
      { q: "تفاوت تحول دیجیتال و تحول هوش مصنوعی چیست؟", a: "تحول دیجیتال کار را ثبت می‌کند؛ تحول هوش مصنوعی سپس بخش تکراری آن را خودکار انجام می‌دهد، مثل پاسخ‌دادن، آماده‌کردن پیش‌فاکتور و بررسی مدارک، و تصمیم با افراد شما می‌ماند." },
      { q: "باید نرم‌افزارهایمان را عوض کنیم؟", a: "معمولاً نه. از همان چیزی که استفاده می‌کنید شروع می‌کنیم و آن را وصل می‌کنیم. تغییر را فقط وقتی پیشنهاد می‌دهیم که به‌روشنی هزینه را کم کند یا وقت را آزاد کند." },
      { q: "چقدر زمان می‌برد؟", a: "نقشه‌ی تحول رایگان چند دقیقه طول می‌کشد. اولین بخش معمولاً ظرف چند هفته راه می‌افتد و هر بخش بعدی فقط وقتی اضافه می‌شود که بخش قبلی نتیجه‌اش را نشان داده باشد." },
      { q: "هزینه‌اش چقدر است؟", a: "برای هر بخش یک هزینه‌ی ماهانه‌ی ثابت که پیش از شروع توافق می‌شود، بدون پروژه‌ی سنگین اولیه. بازگشت سرمایه‌ی مورد انتظار را پیش از تصمیم شما نشان می‌دهیم." },
      { q: "داده‌های ما امن است؟", a: "داده‌های شما در اتحادیه‌ی اروپا می‌ماند، طبق GDPR پردازش می‌شود و فقط برای رسیدن به نتیجه‌های شما به کار می‌رود." },
    ],
  },
  end: { title: "تحول شرکت خود را از امروز شروع کنید", sub: "نقشه‌ی تحول رایگان نشان می‌دهد از کجا شروع کنید و ارزشش چقدر است.", cta: "نقشه‌ی تحول رایگان خود را بگیرید" },
  band: { kicker: "تحول دیجیتال و هوش مصنوعی", title: "شرکت خود را گام‌به‌گام متحول کنید، سنجیده با نتیجه", sub: "درآمد بیشتر، سود بیشتر و شرکتی که به شما وابسته نیست. بخش به بخش، با هزینه‌ی ماهانه‌ی ثابت.", cta: "تحول چطور انجام می‌شود", pathNote: "این سطح‌ها همان مسیر تحول دیجیتال و هوش مصنوعی شرکت شما هستند." },
  hub: { kicker: "تحول دیجیتال و هوش مصنوعی", title: "تحول دیجیتال و هوش مصنوعی برای {trade}", sub: "شرکت‌های این صنف امروز کجا وقت و پول از دست می‌دهند و اولین گام‌های سودآور کدام‌اند.", aiUse: "از شرکت‌های این بخش همین حالا از هوش مصنوعی استفاده می‌کنند", losses: "جاهایی که وقت و پول از دست می‌رود", steps: "مسیر تحول شما", step1: "نقشه‌ی تحول رایگان شرکت شما", cta: "تحول چطور انجام می‌شود" },
};

const BY_LANG: Record<string, TransformationCopy> = { en, it, de, fa };
export const transformationCopy = (locale: string): TransformationCopy => BY_LANG[locale.slice(0, 2)] ?? en;
