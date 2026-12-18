/*
 * Investors page, phase A (Javad 2026-12-17, approved 2026-12-18): vision, model, live numbers, roadmap, ways to work
 * with us and "register interest". LEGAL LINE (do not soften without a lawyer): nothing here is an offer of securities;
 * no amount, price, valuation, share percentage, return or "invest now" button; no money is collected. The long-term
 * internal vision (roll-up, doc 08) is shared only after a call and an NDA. Formal wording in every language.
 */

import type { InvestorKind } from "@/lib/investor-kinds";
import type { InvestorMetric } from "@/server/investors";

type Item = { t: string; d: string };

export type InvestorsCopy = {
  meta: { title: string; description: string; nav: string };
  /** main menu dropdown (Javad 2026-12-18): the page and its three key parts */
  menu: { label: string; concept: string; how: string; interest: string };
  how: { kicker: string; title: string; sub: string; steps: Item[] };
  hero: { kicker: string; title: [string, string]; lead: string; cta: string; cta2: string; stage: string };
  why: { kicker: string; title: string; items: Item[] };
  model: { kicker: string; title: string; sub: string; steps: (Item & { k: string })[]; revenue: { title: string; items: string[] } };
  numbers: { kicker: string; title: string; sub: string; labels: Record<InvestorMetric["id"], string>; note: string };
  roadmap: { kicker: string; title: string; now: string; items: (Item & { k: string })[] };
  vision: { kicker: string; title: string; body: string; more: string };
  team: { kicker: string; title: string; body: string; points: string[] };
  ways: { kicker: string; title: string; sub: string; items: Record<InvestorKind, Item & { when: string }> };
  intake: {
    title: string;
    sub: string;
    kind: string;
    name: string;
    email: string;
    company: string;
    message: string;
    messageHint: string;
    consent: string;
    send: string;
    sending: string;
    back: string;
    error: string;
    tooMany: string;
    done: { title: string; body: string };
  };
  legal: { title: string; body: string };
};

const en: InvestorsCopy = {
  meta: {
    title: "Investors",
    description: "Our vision, business model, live numbers and roadmap, and the ways companies and individuals can work with us as investors or strategic partners.",
    nav: "Investors",
  },  menu: { label: "Investors", concept: "Our concept & vision", how: "How to invest", interest: "Register your interest" },
  how: {
    kicker: "How to invest",
    title: "Four steps, from first contact to investment",
    sub: "Every step is personal. Nothing is sold through the website.",
    steps: [
      { t: "Register your interest", d: "Choose how you would like to work with us and leave your name and email. It takes two minutes and commits you to nothing." },
      { t: "First conversation", d: "We answer personally within two working days and arrange a call about the concept, the market and what you are looking for." },
      { t: "Documents under NDA", d: "After the call and a confidentiality agreement you receive the full plan, the financial model and the detailed roadmap." },
      { t: "Invest when the round opens", d: "Once the company is registered, a round opens for private investors, funds and strategic partners, with the official documents and contracts reviewed by lawyers. A wider public offer would run only through an authorised crowdfunding platform." },
    ],
  },

  hero: {
    kicker: "Investors & strategic partners",
    title: ["A technology team for every small company,", "run as one system."],
    lead: "Small and mid-sized companies are the backbone of Europe's economy, yet most cannot hire the people who make AI and digital tools pay off. We deliver those results for a fixed monthly fee, and every customer builds a digital twin of its company on our platform.",
    cta: "Register your interest",
    cta2: "See the numbers",
    stage: "Early stage: the platform runs end to end; we are now winning our first customers. This page is information only, not an offer of shares.",
  },
  why: {
    kicker: "Why now",
    title: "The gap we close",
    items: [
      { t: "Technology got cheap, using it did not", d: "AI and automation now cost a fraction of a salary, but a company of 20 people has no one to choose, connect and run them." },
      { t: "Small companies buy results, not software", d: "Owners want more revenue, more profit and a company that runs without them. We sell exactly that, with the result reported every month." },
      { t: "Companies are starting to trade through AI", d: "Buying and selling will increasingly run between software agents. A company that has a complete digital twin is ready for it." },
    ],
  },
  model: {
    kicker: "Business model",
    title: "From one solved problem to a company that runs on its own",
    sub: "Each step pays for itself and feeds the next one.",
    steps: [
      { k: "01", t: "Solutions", d: "One concrete problem of one trade in one country, solved with the best available tools and run by us. Fixed monthly fee." },
      { k: "02", t: "Transformation path", d: "Step by step, more of a company's core processes run on their own (levels L0 to L5), measured every month." },
      { k: "03", t: "Persona", d: "Everything we learn becomes the company's digital twin: its knowledge, numbers and offers, owned by the company." },
      { k: "04", t: "Persona Marketplace", d: "Personas find suppliers and customers and agree deals with each other and with outside AI assistants." },
    ],
    revenue: { title: "Revenue lines", items: ["Monthly fees per solution and per transformation level", "Success fees where the result is measurable (savings, incentives, new customers)", "Marketplace fees on deals between companies"] },
  },
  numbers: {
    kicker: "Live numbers",
    title: "Where we stand today",
    sub: "Read from our own system on every visit.",
    labels: {
      paying: "Paying customers",
      personas: "Companies with a Persona",
      subscribers: "Newsletter subscribers",
      hubs: "Industry hubs live",
      solutions: "Solutions in the catalogue",
      processes: "Company processes run by our own operating system",
      languages: "Languages, site and service",
    },
    note: "Demo and test data are excluded. A customer number appears here once it passes its first milestone.",
  },
  roadmap: {
    kicker: "Roadmap",
    title: "Milestones, not dates",
    now: "We are here",
    items: [
      { k: "Built", t: "The machine runs", d: "Public site, check-up, customer and supplier portals, contracts, finance and approvals, in four languages." },
      { k: "G1", t: "3 paying customers", d: "The first trade and country prove that companies pay a monthly fee for the result." },
      { k: "G2", t: "20 paying customers", d: "One in five uses a second solution; a new trade or country becomes a row in our system, not a project." },
      { k: "G3", t: "100 Personas, first deal between them", d: "The marketplace opens: companies trade with each other through their digital twins." },
    ],
  },
  vision: {
    kicker: "Vision",
    title: "Companies that run on their own",
    body: "We are building the operating layer that lets any small company work like a large one: its own digital twin, a team of specialists on call and, step by step, processes that run without the owner. When enough companies are on it, they start trading with each other directly.",
    more: "The full long-term plan and the financial model are shared after a first conversation and a confidentiality agreement.",
  },
  team: {
    kicker: "Team",
    title: "Small team, one system",
    body: "A founder with a background in business management and finance, working with our own operating system: every recurring task is a process with an owner, a measure and a budget, and a person approves everything that goes public.",
    points: ["Integrator, not a software house: we pick the best tool for each job", "Every supplier sits behind our own interface, so we can switch without the customer noticing", "Built for people and for AI agents from day one"],
  },
  ways: {
    kicker: "Ways to work with us",
    title: "Four ways in",
    sub: "Tell us which one fits you. We answer personally.",
    items: {
      strategic: { t: "Strategic partner", d: "A company that brings customers, a channel or a solution to our catalogue, with a shared interest in the result.", when: "Open now" },
      angel: { t: "Private investor", d: "An individual who wants to back the company early, with experience or contacts in our markets.", when: "Conversations now; a round only after the company is registered" },
      fund: { t: "Fund or corporate venture", d: "Venture funds and corporate investors who follow AI, SMEs or the agent economy.", when: "Conversations now; a round only after the company is registered" },
      crowd: { t: "Crowdfunding, later", d: "If we open the company to a wider group, it will happen only through an authorised crowdfunding platform. Join the list to hear first.", when: "Later" },
    },
  },
  intake: {
    title: "Register your interest",
    sub: "No commitment and no money: you tell us who you are, we answer within two working days.",
    kind: "How would you like to work with us?",
    name: "Your name",
    email: "Email",
    company: "Company or fund (optional)",
    message: "Anything you want us to know? (optional)",
    messageHint: "Your background, markets you know, what interests you…",
    consent: "I agree that {brand} stores my details to answer me about investing or partnering. I can ask for deletion at any time.",
    send: "Send",
    sending: "Sending…",
    back: "Back",
    error: "Something went wrong. Please check your details and try again.",
    tooMany: "Too many attempts. Please try again in an hour.",
    done: { title: "Thank you", body: "We will answer you personally within two working days. You will also receive a confirmation by email." },
  },
  legal: {
    title: "Important",
    body: "This page is for information only. It is not an offer to sell or a solicitation of an offer to buy shares or other securities, and it is not investment advice. We do not collect money through this page. Any future investment will be offered only in line with the applicable law, through the channels it requires and with the required documents.",
  },
};

const it: InvestorsCopy = {
  meta: {
    title: "Investitori",
    description: "La nostra visione, il modello di business, i numeri in tempo reale e la roadmap, e i modi in cui aziende e privati possono collaborare con noi come investitori o partner strategici.",
    nav: "Investitori",
  },  menu: { label: "Investitori", concept: "Il nostro concetto e la visione", how: "Come investire", interest: "Manifesta il tuo interesse" },
  how: {
    kicker: "Come investire",
    title: "Quattro passi, dal primo contatto all'investimento",
    sub: "Ogni passo è personale. Nulla viene venduto tramite il sito.",
    steps: [
      { t: "Manifesta il tuo interesse", d: "Scegliete come vorreste collaborare con noi e lasciate nome ed email. Richiede due minuti e non vi impegna a nulla." },
      { t: "Primo colloquio", d: "Rispondiamo personalmente entro due giorni lavorativi e fissiamo una chiamata sul concetto, sul mercato e su ciò che cercate." },
      { t: "Documenti sotto NDA", d: "Dopo il colloquio e un accordo di riservatezza ricevete il piano completo, il modello finanziario e la roadmap dettagliata." },
      { t: "Investire all'apertura del round", d: "Una volta costituita la società, si apre un round per investitori privati, fondi e partner strategici, con i documenti ufficiali e i contratti verificati da avvocati. Un'offerta al pubblico più ampio avverrebbe solo tramite una piattaforma di crowdfunding autorizzata." },
    ],
  },

  hero: {
    kicker: "Investitori e partner strategici",
    title: ["Un team tecnologico per ogni piccola impresa,", "gestito come un unico sistema."],
    lead: "Le piccole e medie imprese sono la spina dorsale dell'economia europea, ma la maggior parte non può assumere le persone che rendono redditizi l'intelligenza artificiale e gli strumenti digitali. Noi forniamo questi risultati a un canone mensile fisso, e ogni cliente costruisce sulla nostra piattaforma il gemello digitale della propria azienda.",
    cta: "Manifesta il tuo interesse",
    cta2: "Vedi i numeri",
    stage: "Fase iniziale: la piattaforma funziona dall'inizio alla fine; ora acquisiamo i primi clienti. Questa pagina è solo informativa e non costituisce un'offerta di quote.",
  },
  why: {
    kicker: "Perché ora",
    title: "Il divario che colmiamo",
    items: [
      { t: "La tecnologia costa poco, usarla no", d: "IA e automazione costano una frazione di uno stipendio, ma un'azienda di 20 persone non ha nessuno che le scelga, le colleghi e le gestisca." },
      { t: "Le piccole imprese comprano risultati, non software", d: "I titolari vogliono più fatturato, più utile e un'azienda che funzioni anche senza di loro. Vendiamo esattamente questo, con il risultato rendicontato ogni mese." },
      { t: "Le aziende iniziano a commerciare tramite l'IA", d: "Acquisti e vendite passeranno sempre più tra agenti software. Un'azienda con un gemello digitale completo è pronta." },
    ],
  },
  model: {
    kicker: "Modello di business",
    title: "Da un problema risolto a un'azienda che funziona da sola",
    sub: "Ogni passo si ripaga e alimenta il successivo.",
    steps: [
      { k: "01", t: "Soluzioni", d: "Un problema concreto di un settore in un paese, risolto con i migliori strumenti disponibili e gestito da noi. Canone mensile fisso." },
      { k: "02", t: "Percorso di trasformazione", d: "Passo dopo passo, una quota crescente dei processi chiave funziona da sola (livelli da L0 a L5), misurata ogni mese." },
      { k: "03", t: "Persona", d: "Tutto ciò che impariamo diventa il gemello digitale dell'azienda: conoscenze, numeri e offerte, di proprietà dell'azienda." },
      { k: "04", t: "Persona Marketplace", d: "Le Persona trovano fornitori e clienti e concludono accordi tra loro e con assistenti IA esterni." },
    ],
    revenue: { title: "Fonti di ricavo", items: ["Canoni mensili per soluzione e per livello di trasformazione", "Compensi a risultato dove il risultato è misurabile (risparmi, incentivi, nuovi clienti)", "Commissioni del marketplace sugli accordi tra aziende"] },
  },
  numbers: {
    kicker: "Numeri in tempo reale",
    title: "A che punto siamo oggi",
    sub: "Letti dal nostro sistema a ogni visita.",
    labels: {
      paying: "Clienti paganti",
      personas: "Aziende con una Persona",
      subscribers: "Iscritti alla newsletter",
      hubs: "Hub di settore attivi",
      solutions: "Soluzioni in catalogo",
      processes: "Processi aziendali gestiti dal nostro sistema operativo",
      languages: "Lingue, sito e servizio",
    },
    note: "Dati demo e di test esclusi. Il numero dei clienti compare qui quando supera il primo traguardo.",
  },
  roadmap: {
    kicker: "Roadmap",
    title: "Traguardi, non date",
    now: "Siamo qui",
    items: [
      { k: "Fatto", t: "La macchina funziona", d: "Sito pubblico, check-up, portali clienti e fornitori, contratti, finanza e approvazioni, in quattro lingue." },
      { k: "G1", t: "3 clienti paganti", d: "Il primo settore e paese dimostrano che le aziende pagano un canone mensile per il risultato." },
      { k: "G2", t: "20 clienti paganti", d: "Uno su cinque usa una seconda soluzione; un nuovo settore o paese diventa una riga del sistema, non un progetto." },
      { k: "G3", t: "100 Persona, primo accordo tra loro", d: "Si apre il marketplace: le aziende commerciano tra loro tramite i loro gemelli digitali." },
    ],
  },
  vision: {
    kicker: "Visione",
    title: "Aziende che funzionano da sole",
    body: "Costruiamo lo strato operativo che permette a qualsiasi piccola impresa di lavorare come una grande: il proprio gemello digitale, un team di specialisti a disposizione e, passo dopo passo, processi che funzionano senza il titolare. Quando le aziende sulla piattaforma saranno abbastanza, inizieranno a commerciare direttamente tra loro.",
    more: "Il piano completo di lungo periodo e il modello finanziario vengono condivisi dopo un primo colloquio e un accordo di riservatezza.",
  },
  team: {
    kicker: "Team",
    title: "Team piccolo, un unico sistema",
    body: "Un fondatore con formazione in gestione aziendale e finanza, che lavora con il nostro sistema operativo: ogni attività ricorrente è un processo con un responsabile, una misura e un budget, e una persona approva tutto ciò che diventa pubblico.",
    points: ["Integratori, non una software house: scegliamo lo strumento migliore per ogni compito", "Ogni fornitore passa dalla nostra interfaccia, così possiamo cambiarlo senza che il cliente se ne accorga", "Progettato per le persone e per gli agenti IA fin dal primo giorno"],
  },
  ways: {
    kicker: "Come collaborare con noi",
    title: "Quattro strade",
    sub: "Diteci quale fa per voi. Rispondiamo personalmente.",
    items: {
      strategic: { t: "Partner strategico", d: "Un'azienda che porta clienti, un canale o una soluzione al nostro catalogo, con un interesse comune nel risultato.", when: "Aperto ora" },
      angel: { t: "Investitore privato", d: "Una persona che vuole sostenere l'azienda fin dall'inizio, con esperienza o contatti nei nostri mercati.", when: "Colloqui ora; un round solo dopo la costituzione della società" },
      fund: { t: "Fondo o corporate venture", d: "Fondi di venture capital e investitori corporate che seguono IA, PMI o l'economia degli agenti.", when: "Colloqui ora; un round solo dopo la costituzione della società" },
      crowd: { t: "Crowdfunding, più avanti", d: "Se apriremo la società a un pubblico più ampio, avverrà solo tramite una piattaforma di crowdfunding autorizzata. Iscrivetevi per saperlo per primi.", when: "Più avanti" },
    },
  },
  intake: {
    title: "Manifesta il tuo interesse",
    sub: "Nessun impegno e nessun denaro: ci dite chi siete, rispondiamo entro due giorni lavorativi.",
    kind: "Come vorreste collaborare con noi?",
    name: "Nome e cognome",
    email: "Email",
    company: "Azienda o fondo (facoltativo)",
    message: "Qualcosa che dovremmo sapere? (facoltativo)",
    messageHint: "Il vostro profilo, i mercati che conoscete, cosa vi interessa…",
    consent: "Acconsento che {brand} conservi i miei dati per rispondermi in merito a investimenti o partnership. Posso chiederne la cancellazione in qualsiasi momento.",
    send: "Invia",
    sending: "Invio…",
    back: "Indietro",
    error: "Qualcosa non ha funzionato. Controllate i dati e riprovate.",
    tooMany: "Troppi tentativi. Riprovate tra un'ora.",
    done: { title: "Grazie", body: "Vi risponderemo personalmente entro due giorni lavorativi. Riceverete anche una conferma via email." },
  },
  legal: {
    title: "Importante",
    body: "Questa pagina ha scopo esclusivamente informativo. Non costituisce un'offerta di vendita né una sollecitazione all'acquisto di quote, azioni o altri strumenti finanziari, né una consulenza in materia di investimenti. Tramite questa pagina non raccogliamo denaro. Qualsiasi futuro investimento sarà offerto solo nel rispetto della normativa applicabile, attraverso i canali e con i documenti da essa richiesti.",
  },
};

const de: InvestorsCopy = {
  meta: {
    title: "Investoren",
    description: "Unsere Vision, unser Geschäftsmodell, Live-Zahlen und Roadmap, und wie Unternehmen und Privatpersonen als Investoren oder strategische Partner mit uns arbeiten können.",
    nav: "Investoren",
  },  menu: { label: "Investoren", concept: "Unser Konzept & unsere Vision", how: "So investieren Sie", interest: "Interesse bekunden" },
  how: {
    kicker: "So investieren Sie",
    title: "Vier Schritte vom ersten Kontakt zur Beteiligung",
    sub: "Jeder Schritt ist persönlich. Über die Website wird nichts verkauft.",
    steps: [
      { t: "Interesse bekunden", d: "Wählen Sie, wie Sie mit uns arbeiten möchten, und hinterlassen Sie Name und E-Mail. Das dauert zwei Minuten und verpflichtet zu nichts." },
      { t: "Erstes Gespräch", d: "Wir antworten persönlich innerhalb von zwei Werktagen und vereinbaren ein Gespräch über Konzept, Markt und Ihre Ziele." },
      { t: "Unterlagen unter NDA", d: "Nach dem Gespräch und einer Vertraulichkeitsvereinbarung erhalten Sie den vollständigen Plan, das Finanzmodell und die detaillierte Roadmap." },
      { t: "Beteiligen, wenn die Runde öffnet", d: "Sobald die Gesellschaft gegründet ist, öffnet eine Runde für Privatinvestoren, Fonds und strategische Partner, mit offiziellen Unterlagen und anwaltlich geprüften Verträgen. Ein Angebot an einen breiteren Kreis liefe nur über eine zugelassene Crowdfunding-Plattform." },
    ],
  },

  hero: {
    kicker: "Investoren & strategische Partner",
    title: ["Ein Technikteam für jedes kleine Unternehmen,", "betrieben als ein System."],
    lead: "Kleine und mittlere Unternehmen tragen Europas Wirtschaft, doch die meisten können die Leute nicht einstellen, die KI und digitale Werkzeuge rentabel machen. Wir liefern diese Ergebnisse zu einer festen Monatsgebühr, und jeder Kunde baut auf unserer Plattform den digitalen Zwilling seines Unternehmens auf.",
    cta: "Interesse bekunden",
    cta2: "Zahlen ansehen",
    stage: "Frühe Phase: Die Plattform läuft von Anfang bis Ende; jetzt gewinnen wir die ersten Kunden. Diese Seite dient nur der Information und ist kein Angebot von Anteilen.",
  },
  why: {
    kicker: "Warum jetzt",
    title: "Die Lücke, die wir schließen",
    items: [
      { t: "Technik wurde billig, ihr Einsatz nicht", d: "KI und Automatisierung kosten heute einen Bruchteil eines Gehalts, aber ein Betrieb mit 20 Leuten hat niemanden, der sie auswählt, verbindet und betreibt." },
      { t: "Kleine Unternehmen kaufen Ergebnisse, keine Software", d: "Inhaber wollen mehr Umsatz, mehr Gewinn und einen Betrieb, der ohne sie läuft. Genau das verkaufen wir, mit monatlich berichtetem Ergebnis." },
      { t: "Unternehmen beginnen, über KI zu handeln", d: "Einkauf und Verkauf laufen zunehmend zwischen Software-Agenten. Ein Unternehmen mit vollständigem digitalem Zwilling ist darauf vorbereitet." },
    ],
  },
  model: {
    kicker: "Geschäftsmodell",
    title: "Von einem gelösten Problem zum Unternehmen, das von selbst läuft",
    sub: "Jeder Schritt trägt sich selbst und speist den nächsten.",
    steps: [
      { k: "01", t: "Lösungen", d: "Ein konkretes Problem eines Gewerks in einem Land, gelöst mit den besten verfügbaren Werkzeugen und von uns betrieben. Feste Monatsgebühr." },
      { k: "02", t: "Transformationspfad", d: "Schritt für Schritt laufen mehr Kernprozesse von selbst (Stufen L0 bis L5), jeden Monat gemessen." },
      { k: "03", t: "Persona", d: "Alles, was wir lernen, wird zum digitalen Zwilling des Unternehmens: Wissen, Zahlen und Angebote, im Besitz des Unternehmens." },
      { k: "04", t: "Persona Marketplace", d: "Personas finden Lieferanten und Kunden und schließen Vereinbarungen untereinander und mit externen KI-Assistenten." },
    ],
    revenue: { title: "Umsatzquellen", items: ["Monatsgebühren pro Lösung und pro Transformationsstufe", "Erfolgshonorare, wo das Ergebnis messbar ist (Einsparungen, Förderungen, neue Kunden)", "Marketplace-Gebühren auf Geschäfte zwischen Unternehmen"] },
  },
  numbers: {
    kicker: "Live-Zahlen",
    title: "Wo wir heute stehen",
    sub: "Bei jedem Besuch aus unserem eigenen System gelesen.",
    labels: {
      paying: "Zahlende Kunden",
      personas: "Unternehmen mit einer Persona",
      subscribers: "Newsletter-Abonnenten",
      hubs: "Aktive Branchen-Hubs",
      solutions: "Lösungen im Katalog",
      processes: "Unternehmensprozesse, die unser eigenes Betriebssystem steuert",
      languages: "Sprachen, Website und Service",
    },
    note: "Demo- und Testdaten sind ausgeschlossen. Die Kundenzahl erscheint hier, sobald sie den ersten Meilenstein erreicht.",
  },
  roadmap: {
    kicker: "Roadmap",
    title: "Meilensteine statt Termine",
    now: "Hier stehen wir",
    items: [
      { k: "Gebaut", t: "Die Maschine läuft", d: "Öffentliche Website, Check, Kunden- und Lieferantenportale, Verträge, Finanzen und Freigaben, in vier Sprachen." },
      { k: "G1", t: "3 zahlende Kunden", d: "Das erste Gewerk und Land beweisen, dass Unternehmen für das Ergebnis eine Monatsgebühr zahlen." },
      { k: "G2", t: "20 zahlende Kunden", d: "Jeder Fünfte nutzt eine zweite Lösung; ein neues Gewerk oder Land ist eine Zeile in unserem System, kein Projekt." },
      { k: "G3", t: "100 Personas, erstes Geschäft untereinander", d: "Der Marketplace öffnet: Unternehmen handeln über ihre digitalen Zwillinge miteinander." },
    ],
  },
  vision: {
    kicker: "Vision",
    title: "Unternehmen, die von selbst laufen",
    body: "Wir bauen die Betriebsschicht, mit der jedes kleine Unternehmen wie ein großes arbeiten kann: ein eigener digitaler Zwilling, ein Team von Spezialisten auf Abruf und Schritt für Schritt Prozesse, die ohne den Inhaber laufen. Sobald genug Unternehmen dabei sind, handeln sie direkt miteinander.",
    more: "Den vollständigen langfristigen Plan und das Finanzmodell teilen wir nach einem ersten Gespräch und einer Vertraulichkeitsvereinbarung.",
  },
  team: {
    kicker: "Team",
    title: "Kleines Team, ein System",
    body: "Ein Gründer mit Hintergrund in Betriebswirtschaft und Finanzen, der mit unserem eigenen Betriebssystem arbeitet: Jede wiederkehrende Aufgabe ist ein Prozess mit Verantwortlichem, Kennzahl und Budget, und ein Mensch gibt alles frei, was öffentlich wird.",
    points: ["Integrator, kein Softwarehaus: Wir wählen für jede Aufgabe das beste Werkzeug", "Jeder Lieferant sitzt hinter unserer eigenen Schnittstelle, so können wir wechseln, ohne dass der Kunde es merkt", "Vom ersten Tag an für Menschen und KI-Agenten gebaut"],
  },
  ways: {
    kicker: "Wie Sie mit uns arbeiten",
    title: "Vier Wege",
    sub: "Sagen Sie uns, welcher passt. Wir antworten persönlich.",
    items: {
      strategic: { t: "Strategischer Partner", d: "Ein Unternehmen, das Kunden, einen Vertriebskanal oder eine Lösung für unseren Katalog einbringt, mit gemeinsamem Interesse am Ergebnis.", when: "Jetzt offen" },
      angel: { t: "Privatinvestor", d: "Eine Person, die das Unternehmen früh unterstützen möchte, mit Erfahrung oder Kontakten in unseren Märkten.", when: "Gespräche jetzt; eine Runde erst nach der Gründung der Gesellschaft" },
      fund: { t: "Fonds oder Corporate Venture", d: "Wagniskapitalfonds und Unternehmensinvestoren mit Fokus auf KI, KMU oder die Agenten-Wirtschaft.", when: "Gespräche jetzt; eine Runde erst nach der Gründung der Gesellschaft" },
      crowd: { t: "Crowdfunding, später", d: "Falls wir das Unternehmen für einen größeren Kreis öffnen, dann nur über eine zugelassene Crowdfunding-Plattform. Tragen Sie sich ein, um es zuerst zu erfahren.", when: "Später" },
    },
  },
  intake: {
    title: "Interesse bekunden",
    sub: "Keine Verpflichtung und kein Geld: Sie sagen uns, wer Sie sind, wir antworten innerhalb von zwei Werktagen.",
    kind: "Wie möchten Sie mit uns arbeiten?",
    name: "Ihr Name",
    email: "E-Mail",
    company: "Unternehmen oder Fonds (optional)",
    message: "Möchten Sie uns etwas mitteilen? (optional)",
    messageHint: "Ihr Hintergrund, Märkte, die Sie kennen, was Sie interessiert…",
    consent: "Ich bin einverstanden, dass {brand} meine Angaben speichert, um mir zu Investition oder Partnerschaft zu antworten. Ich kann jederzeit die Löschung verlangen.",
    send: "Senden",
    sending: "Wird gesendet…",
    back: "Zurück",
    error: "Etwas ist schiefgelaufen. Bitte prüfen Sie Ihre Angaben und versuchen Sie es erneut.",
    tooMany: "Zu viele Versuche. Bitte versuchen Sie es in einer Stunde erneut.",
    done: { title: "Vielen Dank", body: "Wir antworten Ihnen persönlich innerhalb von zwei Werktagen. Sie erhalten außerdem eine Bestätigung per E-Mail." },
  },
  legal: {
    title: "Wichtig",
    body: "Diese Seite dient ausschließlich der Information. Sie ist weder ein Angebot zum Verkauf noch eine Aufforderung zur Abgabe eines Angebots zum Kauf von Anteilen oder anderen Wertpapieren und keine Anlageberatung. Über diese Seite nehmen wir kein Geld entgegen. Eine künftige Beteiligung wird nur im Einklang mit dem geltenden Recht angeboten, über die vorgeschriebenen Wege und mit den erforderlichen Unterlagen.",
  },
};

const fa: InvestorsCopy = {
  meta: {
    title: "سرمایه‌گذاران",
    description: "چشم‌انداز، مدل کسب‌وکار، عددهای زنده و نقشه‌ی راه ما، و راه‌هایی که شرکت‌ها و افراد می‌توانند به‌عنوان سرمایه‌گذار یا شریک استراتژیک با ما همکاری کنند.",
    nav: "سرمایه‌گذاران",
  },  menu: { label: "سرمایه‌گذاری", concept: "مفهوم و چشم‌انداز ما", how: "چگونه سرمایه‌گذاری کنیم", interest: "اعلام علاقه" },
  how: {
    kicker: "چگونه سرمایه‌گذاری کنیم",
    title: "چهار گام، از نخستین تماس تا سرمایه‌گذاری",
    sub: "همه‌ی گام‌ها شخصی است. از طریق سایت چیزی فروخته نمی‌شود.",
    steps: [
      { t: "اعلام علاقه", d: "انتخاب کنید چگونه می‌خواهید با ما همکاری کنید و نام و ایمیل خود را بگذارید. دو دقیقه طول می‌کشد و هیچ تعهدی ندارد." },
      { t: "نخستین گفتگو", d: "ظرف دو روز کاری شخصاً پاسخ می‌دهیم و یک تماس درباره‌ی مفهوم کار، بازار و آنچه شما دنبالش هستید هماهنگ می‌کنیم." },
      { t: "اسناد با توافق محرمانگی", d: "پس از گفتگو و امضای توافق‌نامه‌ی محرمانگی، برنامه‌ی کامل، مدل مالی و نقشه‌ی راه دقیق را دریافت می‌کنید." },
      { t: "سرمایه‌گذاری با باز شدن دور", d: "پس از ثبت شرکت، یک دور سرمایه‌گذاری برای سرمایه‌گذاران شخصی، صندوق‌ها و شرکای استراتژیک باز می‌شود، با اسناد رسمی و قراردادهایی که وکیل بررسی کرده است. عرضه به جمع گسترده‌تر فقط از طریق یک پلتفرم مجاز تأمین مالی جمعی خواهد بود." },
    ],
  },

  hero: {
    kicker: "سرمایه‌گذاران و شرکای استراتژیک",
    title: ["یک تیم فناوری برای هر شرکت کوچک،", "اداره‌شده به‌صورت یک سیستم."],
    lead: "شرکت‌های کوچک و متوسط ستون اقتصاد اروپا هستند، اما بیشترشان نمی‌توانند افرادی را استخدام کنند که هوش مصنوعی و ابزارهای دیجیتال را سودآور می‌کنند. ما این نتیجه‌ها را با هزینه‌ی ماهانه‌ی ثابت تحویل می‌دهیم، و هر مشتری روی پلتفرم ما همزاد دیجیتال شرکت خود را می‌سازد.",
    cta: "اعلام علاقه",
    cta2: "دیدن عددها",
    stage: "مرحله‌ی آغازین: پلتفرم از ابتدا تا انتها کار می‌کند و اکنون در حال جذب نخستین مشتریان هستیم. این صفحه فقط اطلاع‌رسانی است و پیشنهاد فروش سهام نیست.",
  },
  why: {
    kicker: "چرا اکنون",
    title: "شکافی که پر می‌کنیم",
    items: [
      { t: "فناوری ارزان شد، به‌کارگیری‌اش نه", d: "هوش مصنوعی و اتوماسیون امروز کسری از یک حقوق هزینه دارند، اما شرکتی بیست‌نفره کسی را ندارد که آن‌ها را انتخاب کند، به هم وصل کند و اداره کند." },
      { t: "شرکت‌های کوچک نتیجه می‌خرند، نه نرم‌افزار", d: "مدیران درآمد بیشتر، سود بیشتر و شرکتی می‌خواهند که بدون آن‌ها هم بچرخد. ما دقیقاً همین را می‌فروشیم و نتیجه را هر ماه گزارش می‌کنیم." },
      { t: "شرکت‌ها دارند از طریق هوش مصنوعی داد و ستد می‌کنند", d: "خرید و فروش روزبه‌روز بیشتر میان عامل‌های نرم‌افزاری انجام می‌شود. شرکتی که همزاد دیجیتال کامل دارد برای آن آماده است." },
    ],
  },
  model: {
    kicker: "مدل کسب‌وکار",
    title: "از یک مشکل حل‌شده تا شرکتی که خودش می‌چرخد",
    sub: "هر گام هزینه‌ی خود را برمی‌گرداند و گام بعدی را تغذیه می‌کند.",
    steps: [
      { k: "01", t: "راه‌حل‌ها", d: "یک مشکل مشخص از یک صنف در یک کشور، حل‌شده با بهترین ابزارهای موجود و اداره‌شده توسط ما. هزینه‌ی ماهانه‌ی ثابت." },
      { k: "02", t: "مسیر تحول", d: "گام‌به‌گام، بخش بیشتری از فرایندهای اصلی شرکت خودکار می‌شود (سطح L0 تا L5) و هر ماه اندازه‌گیری می‌شود." },
      { k: "03", t: "Persona", d: "هر چه یاد می‌گیریم به همزاد دیجیتال شرکت تبدیل می‌شود: دانش، عددها و پیشنهادهایش، و مالکش خود شرکت است." },
      { k: "04", t: "بازار Persona", d: "Personaها تأمین‌کننده و مشتری پیدا می‌کنند و با یکدیگر و با دستیارهای هوش مصنوعی بیرونی به توافق می‌رسند." },
    ],
    revenue: { title: "منابع درآمد", items: ["هزینه‌ی ماهانه برای هر راه‌حل و هر سطح تحول", "کارمزد موفقیت هر جا نتیجه قابل اندازه‌گیری باشد (صرفه‌جویی، مشوق‌ها، مشتری تازه)", "کارمزد بازار روی معامله‌های میان شرکت‌ها"] },
  },
  numbers: {
    kicker: "عددهای زنده",
    title: "امروز کجا هستیم",
    sub: "در هر بازدید مستقیم از سیستم خودمان خوانده می‌شود.",
    labels: {
      paying: "مشتریان پرداخت‌کننده",
      personas: "شرکت‌های دارای Persona",
      subscribers: "مشترکان خبرنامه",
      hubs: "هاب‌های فعال صنعت",
      solutions: "راه‌حل‌های کاتالوگ",
      processes: "فرایندهای شرکت که سیستم‌عامل خودمان اداره می‌کند",
      languages: "زبان‌ها، سایت و خدمات",
    },
    note: "داده‌های نمایشی و آزمایشی حساب نمی‌شوند. تعداد مشتریان وقتی از نخستین نقطه‌ی عطف گذشت اینجا نشان داده می‌شود.",
  },
  roadmap: {
    kicker: "نقشه‌ی راه",
    title: "نقطه‌های عطف، نه تاریخ‌ها",
    now: "اینجا هستیم",
    items: [
      { k: "ساخته شد", t: "ماشین کار می‌کند", d: "سایت عمومی، چک‌آپ، پورتال مشتری و تأمین‌کننده، قرارداد، مالی و تأییدها، به چهار زبان." },
      { k: "G1", t: "۳ مشتری پرداخت‌کننده", d: "نخستین صنف و کشور نشان می‌دهند که شرکت‌ها برای نتیجه هزینه‌ی ماهانه می‌پردازند." },
      { k: "G2", t: "۲۰ مشتری پرداخت‌کننده", d: "از هر پنج مشتری یکی راه‌حل دوم را به کار می‌برد؛ صنف یا کشور تازه یک سطر در سیستم ماست، نه یک پروژه." },
      { k: "G3", t: "۱۰۰ Persona و نخستین معامله میان آن‌ها", d: "بازار باز می‌شود: شرکت‌ها از طریق همزادهای دیجیتال خود با هم داد و ستد می‌کنند." },
    ],
  },
  vision: {
    kicker: "چشم‌انداز",
    title: "شرکت‌هایی که خودشان می‌چرخند",
    body: "ما لایه‌ی عملیاتی‌ای می‌سازیم که به هر شرکت کوچک اجازه می‌دهد مثل یک شرکت بزرگ کار کند: همزاد دیجیتال خودش، تیمی از متخصصان در دسترس و، گام‌به‌گام، فرایندهایی که بدون مدیر اجرا می‌شوند. وقتی شرکت‌های کافی روی آن باشند، مستقیم با یکدیگر داد و ستد می‌کنند.",
    more: "برنامه‌ی کامل بلندمدت و مدل مالی پس از نخستین گفتگو و یک توافق‌نامه‌ی محرمانگی به اشتراک گذاشته می‌شود.",
  },
  team: {
    kicker: "تیم",
    title: "تیم کوچک، یک سیستم",
    body: "یک بنیان‌گذار با پیشینه‌ی مدیریت کسب‌وکار و مالی که با سیستم‌عامل خودمان کار می‌کند: هر کار تکراری یک فرایند با مسئول، شاخص و بودجه است، و هر چیزی که عمومی می‌شود را یک انسان تأیید می‌کند.",
    points: ["یکپارچه‌ساز، نه شرکت نرم‌افزاری: برای هر کار بهترین ابزار را انتخاب می‌کنیم", "هر تأمین‌کننده پشت رابط خودمان است، پس بدون اینکه مشتری متوجه شود عوضش می‌کنیم", "از روز اول برای انسان‌ها و عامل‌های هوش مصنوعی ساخته شده"],
  },
  ways: {
    kicker: "راه‌های همکاری با ما",
    title: "چهار راه",
    sub: "بگویید کدام مناسب شماست. شخصاً پاسخ می‌دهیم.",
    items: {
      strategic: { t: "شریک استراتژیک", d: "شرکتی که مشتری، کانال فروش یا راه‌حلی برای کاتالوگ ما می‌آورد و در نتیجه با ما شریک است.", when: "همین حالا باز است" },
      angel: { t: "سرمایه‌گذار شخصی", d: "فردی که می‌خواهد از همان ابتدا از شرکت حمایت کند و در بازارهای ما تجربه یا ارتباط دارد.", when: "گفتگو از همین حالا؛ دور سرمایه‌گذاری فقط پس از ثبت شرکت" },
      fund: { t: "صندوق یا سرمایه‌گذار شرکتی", d: "صندوق‌های جسورانه و سرمایه‌گذاران شرکتی که هوش مصنوعی، شرکت‌های کوچک و متوسط یا اقتصاد عامل‌ها را دنبال می‌کنند.", when: "گفتگو از همین حالا؛ دور سرمایه‌گذاری فقط پس از ثبت شرکت" },
      crowd: { t: "تأمین مالی جمعی، بعدها", d: "اگر شرکت را به روی جمع گسترده‌تری باز کنیم، فقط از طریق یک پلتفرم مجاز تأمین مالی جمعی خواهد بود. ثبت‌نام کنید تا اول از همه باخبر شوید.", when: "بعدها" },
    },
  },
  intake: {
    title: "اعلام علاقه",
    sub: "بدون تعهد و بدون پرداخت پول: بگویید چه کسی هستید، ظرف دو روز کاری پاسخ می‌دهیم.",
    kind: "دوست دارید چگونه با ما همکاری کنید؟",
    name: "نام شما",
    email: "ایمیل",
    company: "شرکت یا صندوق (اختیاری)",
    message: "چیزی هست که بخواهید بدانیم؟ (اختیاری)",
    messageHint: "پیشینه‌ی شما، بازارهایی که می‌شناسید، آنچه برایتان جالب است…",
    consent: "موافقم {brand} اطلاعاتم را برای پاسخ درباره‌ی سرمایه‌گذاری یا همکاری نگه دارد. هر زمان می‌توانم درخواست حذف بدهم.",
    send: "ارسال",
    sending: "در حال ارسال…",
    back: "قبلی",
    error: "مشکلی پیش آمد. اطلاعات را بررسی کنید و دوباره امتحان کنید.",
    tooMany: "تلاش‌ها بیش از حد بود. یک ساعت دیگر دوباره امتحان کنید.",
    done: { title: "سپاسگزاریم", body: "ظرف دو روز کاری شخصاً پاسخ می‌دهیم. یک تأییدیه هم با ایمیل دریافت می‌کنید." },
  },
  legal: {
    title: "مهم",
    body: "این صفحه فقط برای اطلاع‌رسانی است. پیشنهاد فروش یا درخواست خرید سهام یا هیچ اوراق بهادار دیگری نیست و مشاوره‌ی سرمایه‌گذاری هم نیست. از طریق این صفحه هیچ پولی دریافت نمی‌کنیم. هر سرمایه‌گذاری آینده فقط مطابق قانون حاکم، از راه‌هایی که قانون تعیین می‌کند و با اسناد لازم عرضه خواهد شد.",
  },
};

const BY_LANG: Record<string, InvestorsCopy> = { en, it, de, fa };
export const investorsCopy = (locale: string): InvestorsCopy => BY_LANG[locale.slice(0, 2)] ?? en;
