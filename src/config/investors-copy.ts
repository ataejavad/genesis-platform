/*
 * Investor relations page, phase A (Javad 2026-12-17; main menu + professional pass 2026-12-18): investment thesis,
 * business model, live numbers, milestones, how to invest, engagement options and "register interest".
 * LEGAL LINE (do not soften without a lawyer): nothing here is an offer of securities; no amount, price, valuation,
 * share percentage, return or "invest now" button; no money is collected. The long-term internal vision (roll-up,
 * doc 08) is shared only after a call and an NDA. Formal investor-relations wording in every language.
 */

import type { InvestorKind } from "@/lib/investor-kinds";
import type { InvestorMetric } from "@/server/investors";

type Item = { t: string; d: string };

export type InvestorsCopy = {
  meta: { title: string; description: string; nav: string };
  /** main menu dropdown: the page and its three key parts */
  menu: { label: string; concept: string; how: string; interest: string };
  hero: { kicker: string; title: [string, string]; lead: string; cta: string; facts: { k: string; v: string }[] };
  why: { kicker: string; title: string; items: Item[] };
  model: { kicker: string; title: string; sub: string; steps: (Item & { k: string })[]; revenue: { title: string; items: string[] } };
  numbers: { kicker: string; title: string; sub: string; labels: Record<InvestorMetric["id"], string>; note: string };
  roadmap: { kicker: string; title: string; now: string; items: (Item & { k: string })[] };
  vision: { kicker: string; title: string; body: string; more: string };
  team: { kicker: string; title: string; body: string; points: string[] };
  how: { kicker: string; title: string; sub: string; steps: Item[] };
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
    title: "Investor Relations",
    description: "Investment thesis, business model, live operating figures, milestones and the engagement options for investors and strategic partners of Legend Partner.",
    nav: "Investor Relations",
  },
  menu: { label: "Investors", concept: "Investment thesis & model", how: "How to invest", interest: "Register your interest" },
  hero: {
    kicker: "Investor Relations",
    title: ["The operating layer for", "Europe's small and mid-sized companies."],
    lead: "Legend Partner gives growing companies what only large corporations could afford: a dedicated technology and AI team, delivered as measurable results for a fixed monthly fee. Every client relationship builds a digital twin of the company, the foundation of a network in which companies will trade directly with one another.",
    cta: "Register your interest",
    facts: [
      { k: "Stage", v: "Pre-seed, platform in operation" },
      { k: "Market", v: "Small and mid-sized companies in Europe, starting with Italy" },
      { k: "Revenue model", v: "Recurring monthly fees, success fees, marketplace fees" },
      { k: "Currently", v: "Open to strategic partners and investor conversations" },
    ],
  },
  why: {
    kicker: "Investment thesis",
    title: "Why this market, why now",
    items: [
      { t: "A structural capability gap", d: "AI and automation now cost a fraction of a salary, yet the typical company with 20 to 200 employees has no one to select, integrate and operate them. The technology exists; the capability to use it does not." },
      { t: "Demand for outcomes, not software", d: "Owners buy higher revenue, better margins and a business that runs without them. We contract on exactly those outcomes and report them monthly, which creates recurring, defensible revenue." },
      { t: "The shift to agent-to-agent commerce", d: "Procurement and sales are moving to software agents acting for companies. A complete, trusted digital twin of each company is the prerequisite, and we build it as a by-product of every engagement." },
    ],
  },
  model: {
    kicker: "Business model",
    title: "One engagement, four compounding layers",
    sub: "Each layer is revenue-generating on its own and increases the value of the next.",
    steps: [
      { k: "01", t: "Solutions", d: "A defined business problem of one industry in one country, solved with best-in-class third-party technology and operated by us for a fixed monthly fee." },
      { k: "02", t: "Transformation path", d: "A structured programme (levels L0 to L5) that brings an increasing share of a company's core processes into automated operation, measured every month." },
      { k: "03", t: "Persona", d: "The company's digital twin: its knowledge, figures and offering, built from every engagement and owned by the client. High switching costs, growing data value." },
      { k: "04", t: "Persona Marketplace", d: "A network in which Personas source suppliers, find customers and agree transactions with each other and with external AI assistants." },
    ],
    revenue: { title: "Revenue streams", items: ["Recurring fees per solution and transformation level", "Success fees where results are measurable (savings, incentives, new customers)", "Transaction fees on the marketplace"] },
  },
  numbers: {
    kicker: "Operating figures",
    title: "Live from our platform",
    sub: "Read directly from our production system on every visit, without manual reporting.",
    labels: {
      paying: "Paying clients",
      personas: "Companies with a Persona",
      subscribers: "Newsletter subscribers",
      hubs: "Industry hubs live",
      solutions: "Solutions in the catalogue",
      processes: "Business processes run on our own operating system",
      languages: "Languages, platform and service",
    },
    note: "Demonstration and test data are excluded. Client figures are published once they pass the first milestone.",
  },
  roadmap: {
    kicker: "Milestones",
    title: "Progress is measured in milestones, not dates",
    now: "Current stage",
    items: [
      { k: "Built", t: "Operating platform", d: "Public site, diagnostic check-up, client and supplier portals, contracts, finance and approval workflows, in four languages." },
      { k: "G1", t: "3 paying clients", d: "Proof that companies in the first industry and country pay a recurring fee for the outcome." },
      { k: "G2", t: "20 paying clients", d: "One in five clients adopts a second solution; a new industry or country is added as a configuration, not a project." },
      { k: "G3", t: "100 Personas, first transaction between them", d: "The marketplace opens: companies transact with each other through their digital twins." },
    ],
  },
  vision: {
    kicker: "Long-term vision",
    title: "Companies that run themselves",
    body: "We are building the infrastructure that lets any small company operate with the capabilities of a large one: its own digital twin, specialist support on demand and, step by step, processes that run without the owner's daily involvement. At scale, these companies will trade directly with one another through the network.",
    more: "The complete long-term strategy and the financial model are available after an introductory call and the signature of a confidentiality agreement.",
  },
  team: {
    kicker: "Leadership & operating principles",
    title: "Lean team, institutional discipline",
    body: "Founder-led, with a background in business management and finance. The company runs on its own operating system: every recurring activity is a defined process with an owner, a key metric and a budget, and every public output is approved by a person.",
    points: ["Vendor-neutral integrator: the best available technology for each task, no proprietary lock-in", "Every supplier sits behind our own interface and can be replaced without impact on the client", "Designed from day one for people and for AI agents"],
  },
  how: {
    kicker: "How to invest",
    title: "From first contact to investment",
    sub: "A structured, personal process. Nothing is sold through this website.",
    steps: [
      { t: "Register your interest", d: "Select your preferred form of engagement and leave your contact details. It takes two minutes and creates no obligation." },
      { t: "Introductory call", d: "We respond personally within two working days and arrange a call on the business, the market and your objectives." },
      { t: "Due diligence under NDA", d: "Following the call and a confidentiality agreement, you receive the full business plan, the financial model and the detailed roadmap." },
      { t: "Participation in a funding round", d: "Once the company is incorporated, a round opens for private investors, funds and strategic partners, with official documentation and contracts reviewed by counsel. Any offer to the wider public would be made exclusively through an authorised crowdfunding platform." },
    ],
  },
  ways: {
    kicker: "Engagement options",
    title: "Four ways to engage",
    sub: "Select the option that fits you. Every enquiry is answered personally.",
    items: {
      strategic: { t: "Strategic partnership", d: "Companies that contribute clients, distribution or solutions to our catalogue, with aligned economic interests.", when: "Open now" },
      angel: { t: "Private investors", d: "Individuals who wish to support the company at an early stage and bring experience or networks in our markets.", when: "Conversations now · round after incorporation" },
      fund: { t: "Funds & corporate venture", d: "Venture capital funds and corporate investors focused on AI, SMEs or the agent economy.", when: "Conversations now · round after incorporation" },
      crowd: { t: "Crowdfunding", d: "Should we open the company to a wider investor base, this will take place exclusively through an authorised crowdfunding platform. Register to be informed first.", when: "At a later stage" },
    },
  },
  intake: {
    title: "Register your interest",
    sub: "No commitment and no payment. Tell us who you are; we will respond within two working days.",
    kind: "Preferred form of engagement",
    name: "Full name",
    email: "Email address",
    company: "Company or fund (optional)",
    message: "Additional information (optional)",
    messageHint: "Your background, the markets you know, your areas of interest…",
    consent: "I agree that {brand} stores my details in order to respond to my enquiry about investment or partnership. I may request deletion at any time.",
    send: "Submit",
    sending: "Submitting…",
    back: "Back",
    error: "Your enquiry could not be submitted. Please check your details and try again.",
    tooMany: "Too many attempts. Please try again in an hour.",
    done: { title: "Thank you for your interest", body: "We will respond personally within two working days. A confirmation has been sent to your email address." },
  },
  legal: {
    title: "Disclaimer",
    body: "This page is provided for information purposes only. It does not constitute an offer to sell or a solicitation of an offer to buy shares or any other securities, nor does it constitute investment advice. No funds are accepted through this page. Any future investment opportunity will be offered solely in compliance with applicable law, through the channels it prescribes and with the required documentation.",
  },
};

const it: InvestorsCopy = {
  meta: {
    title: "Investor Relations",
    description: "Tesi d'investimento, modello di business, dati operativi in tempo reale, traguardi e modalità di collaborazione per investitori e partner strategici di Legend Partner.",
    nav: "Investor Relations",
  },
  menu: { label: "Investitori", concept: "Tesi d'investimento e modello", how: "Come investire", interest: "Manifesta il tuo interesse" },
  hero: {
    kicker: "Investor Relations",
    title: ["L'infrastruttura operativa per", "le piccole e medie imprese europee."],
    lead: "Legend Partner offre alle imprese in crescita ciò che finora solo le grandi aziende potevano permettersi: un team dedicato di tecnologia e intelligenza artificiale, erogato come risultati misurabili a canone mensile fisso. Ogni rapporto con un cliente costruisce il gemello digitale dell'impresa, la base di una rete in cui le aziende commerceranno direttamente tra loro.",
    cta: "Manifesta il tuo interesse",
    facts: [
      { k: "Fase", v: "Pre-seed, piattaforma operativa" },
      { k: "Mercato", v: "PMI in Europa, a partire dall'Italia" },
      { k: "Modello di ricavo", v: "Canoni mensili ricorrenti, compensi a risultato, commissioni del marketplace" },
      { k: "Attualmente", v: "Aperti a partner strategici e a colloqui con investitori" },
    ],
  },
  why: {
    kicker: "Tesi d'investimento",
    title: "Perché questo mercato, perché ora",
    items: [
      { t: "Un divario strutturale di competenze", d: "IA e automazione costano oggi una frazione di uno stipendio, ma l'impresa tipica con 20–200 dipendenti non ha nessuno che le selezioni, le integri e le gestisca. La tecnologia esiste; la capacità di usarla no." },
      { t: "Domanda di risultati, non di software", d: "I titolari acquistano più fatturato, margini migliori e un'azienda che funziona anche senza di loro. Contrattualizziamo esattamente questi risultati e li rendicontiamo ogni mese: ricavi ricorrenti e difendibili." },
      { t: "Il passaggio al commercio tra agenti", d: "Acquisti e vendite si spostano verso agenti software che agiscono per conto delle imprese. Il presupposto è un gemello digitale completo e affidabile di ogni azienda, che costruiamo come risultato di ogni incarico." },
    ],
  },
  model: {
    kicker: "Modello di business",
    title: "Un incarico, quattro livelli che si rafforzano",
    sub: "Ogni livello genera ricavi in autonomia e aumenta il valore del successivo.",
    steps: [
      { k: "01", t: "Soluzioni", d: "Un problema aziendale definito di un settore in un paese, risolto con la migliore tecnologia di terzi e gestito da noi a canone mensile fisso." },
      { k: "02", t: "Percorso di trasformazione", d: "Un programma strutturato (livelli da L0 a L5) che porta una quota crescente dei processi chiave in esercizio automatizzato, misurata ogni mese." },
      { k: "03", t: "Persona", d: "Il gemello digitale dell'impresa: conoscenze, dati e offerta, costruito con ogni incarico e di proprietà del cliente. Alti costi di cambio, valore dei dati crescente." },
      { k: "04", t: "Persona Marketplace", d: "Una rete in cui le Persona trovano fornitori e clienti e concludono transazioni tra loro e con assistenti IA esterni." },
    ],
    revenue: { title: "Fonti di ricavo", items: ["Canoni ricorrenti per soluzione e livello di trasformazione", "Compensi a risultato dove il risultato è misurabile (risparmi, incentivi, nuovi clienti)", "Commissioni sulle transazioni del marketplace"] },
  },
  numbers: {
    kicker: "Dati operativi",
    title: "In tempo reale dalla nostra piattaforma",
    sub: "Letti direttamente dal sistema di produzione a ogni visita, senza reportistica manuale.",
    labels: {
      paying: "Clienti paganti",
      personas: "Aziende con una Persona",
      subscribers: "Iscritti alla newsletter",
      hubs: "Hub di settore attivi",
      solutions: "Soluzioni in catalogo",
      processes: "Processi aziendali gestiti dal nostro sistema operativo",
      languages: "Lingue, piattaforma e servizio",
    },
    note: "Dati dimostrativi e di test esclusi. I dati sui clienti vengono pubblicati al raggiungimento del primo traguardo.",
  },
  roadmap: {
    kicker: "Traguardi",
    title: "Misuriamo i progressi in traguardi, non in date",
    now: "Fase attuale",
    items: [
      { k: "Fatto", t: "Piattaforma operativa", d: "Sito pubblico, check-up diagnostico, portali clienti e fornitori, contratti, finanza e flussi di approvazione, in quattro lingue." },
      { k: "G1", t: "3 clienti paganti", d: "Prova che le imprese del primo settore e paese pagano un canone ricorrente per il risultato." },
      { k: "G2", t: "20 clienti paganti", d: "Un cliente su cinque adotta una seconda soluzione; un nuovo settore o paese si aggiunge come configurazione, non come progetto." },
      { k: "G3", t: "100 Persona, prima transazione tra loro", d: "Si apre il marketplace: le imprese effettuano transazioni tra loro tramite i propri gemelli digitali." },
    ],
  },
  vision: {
    kicker: "Visione di lungo periodo",
    title: "Imprese che funzionano da sole",
    body: "Costruiamo l'infrastruttura che permette a qualsiasi piccola impresa di operare con le capacità di una grande: il proprio gemello digitale, supporto specialistico su richiesta e, passo dopo passo, processi che funzionano senza l'intervento quotidiano del titolare. Su larga scala, queste imprese commerceranno direttamente tra loro attraverso la rete.",
    more: "La strategia completa di lungo periodo e il modello finanziario sono disponibili dopo un colloquio introduttivo e la firma di un accordo di riservatezza.",
  },
  team: {
    kicker: "Leadership e principi operativi",
    title: "Team snello, disciplina istituzionale",
    body: "Guidata dal fondatore, con formazione in gestione aziendale e finanza. L'azienda opera con un proprio sistema operativo: ogni attività ricorrente è un processo definito con un responsabile, un indicatore chiave e un budget, e ogni contenuto pubblico è approvato da una persona.",
    points: ["Integratore indipendente dai fornitori: la migliore tecnologia per ogni compito, nessun vincolo proprietario", "Ogni fornitore passa dalla nostra interfaccia e può essere sostituito senza impatto sul cliente", "Progettata fin dal primo giorno per le persone e per gli agenti IA"],
  },
  how: {
    kicker: "Come investire",
    title: "Dal primo contatto all'investimento",
    sub: "Un processo strutturato e personale. Nulla viene venduto tramite questo sito.",
    steps: [
      { t: "Manifesta il tuo interesse", d: "Scegliete la forma di collaborazione preferita e lasciate i vostri recapiti. Richiede due minuti e non comporta alcun obbligo." },
      { t: "Colloquio introduttivo", d: "Rispondiamo personalmente entro due giorni lavorativi e fissiamo una chiamata sull'attività, sul mercato e sui vostri obiettivi." },
      { t: "Due diligence sotto NDA", d: "Dopo il colloquio e un accordo di riservatezza ricevete il business plan completo, il modello finanziario e la roadmap dettagliata." },
      { t: "Partecipazione a un round", d: "Una volta costituita la società, si apre un round per investitori privati, fondi e partner strategici, con documentazione ufficiale e contratti verificati da legali. Un'eventuale offerta al pubblico avverrebbe esclusivamente tramite una piattaforma di crowdfunding autorizzata." },
    ],
  },
  ways: {
    kicker: "Modalità di collaborazione",
    title: "Quattro modalità",
    sub: "Scegliete l'opzione più adatta. Ogni richiesta riceve una risposta personale.",
    items: {
      strategic: { t: "Partnership strategica", d: "Aziende che apportano clienti, canali di distribuzione o soluzioni al nostro catalogo, con interessi economici allineati.", when: "Aperto ora" },
      angel: { t: "Investitori privati", d: "Persone che desiderano sostenere l'azienda in fase iniziale e portano esperienza o reti nei nostri mercati.", when: "Colloqui ora · round dopo la costituzione" },
      fund: { t: "Fondi e corporate venture", d: "Fondi di venture capital e investitori corporate focalizzati su IA, PMI o l'economia degli agenti.", when: "Colloqui ora · round dopo la costituzione" },
      crowd: { t: "Crowdfunding", d: "Qualora aprissimo la società a una base di investitori più ampia, ciò avverrà esclusivamente tramite una piattaforma di crowdfunding autorizzata. Registratevi per essere informati per primi.", when: "In una fase successiva" },
    },
  },
  intake: {
    title: "Manifesta il tuo interesse",
    sub: "Nessun impegno e nessun pagamento. Diteci chi siete; risponderemo entro due giorni lavorativi.",
    kind: "Forma di collaborazione preferita",
    name: "Nome e cognome",
    email: "Indirizzo email",
    company: "Azienda o fondo (facoltativo)",
    message: "Informazioni aggiuntive (facoltativo)",
    messageHint: "Il vostro profilo, i mercati che conoscete, le vostre aree di interesse…",
    consent: "Acconsento che {brand} conservi i miei dati per rispondere alla mia richiesta su investimento o partnership. Posso chiederne la cancellazione in qualsiasi momento.",
    send: "Invia",
    sending: "Invio in corso…",
    back: "Indietro",
    error: "Non è stato possibile inviare la richiesta. Verificate i dati e riprovate.",
    tooMany: "Troppi tentativi. Riprovate tra un'ora.",
    done: { title: "Grazie per il vostro interesse", body: "Risponderemo personalmente entro due giorni lavorativi. Una conferma è stata inviata al vostro indirizzo email." },
  },
  legal: {
    title: "Avvertenza",
    body: "Questa pagina ha finalità esclusivamente informative. Non costituisce un'offerta di vendita né una sollecitazione all'acquisto di quote, azioni o altri strumenti finanziari, né una consulenza in materia di investimenti. Tramite questa pagina non vengono accettati fondi. Qualsiasi futura opportunità di investimento sarà offerta esclusivamente nel rispetto della normativa applicabile, attraverso i canali e con la documentazione da essa prescritti.",
  },
};

const de: InvestorsCopy = {
  meta: {
    title: "Investor Relations",
    description: "Investmentthese, Geschäftsmodell, operative Live-Kennzahlen, Meilensteine und Beteiligungsmöglichkeiten für Investoren und strategische Partner von Legend Partner.",
    nav: "Investor Relations",
  },
  menu: { label: "Investoren", concept: "Investmentthese & Modell", how: "So investieren Sie", interest: "Interesse bekunden" },
  hero: {
    kicker: "Investor Relations",
    title: ["Die operative Infrastruktur für", "Europas kleine und mittlere Unternehmen."],
    lead: "Legend Partner bietet wachsenden Unternehmen, was sich bisher nur Konzerne leisten konnten: ein eigenes Technologie- und KI-Team, geliefert als messbare Ergebnisse zu einer festen Monatsgebühr. Jede Kundenbeziehung baut den digitalen Zwilling des Unternehmens auf, die Grundlage eines Netzwerks, in dem Unternehmen direkt miteinander handeln.",
    cta: "Interesse bekunden",
    facts: [
      { k: "Phase", v: "Pre-Seed, Plattform in Betrieb" },
      { k: "Markt", v: "KMU in Europa, beginnend mit Italien" },
      { k: "Erlösmodell", v: "Wiederkehrende Monatsgebühren, Erfolgshonorare, Marketplace-Gebühren" },
      { k: "Aktuell", v: "Offen für strategische Partner und Investorengespräche" },
    ],
  },
  why: {
    kicker: "Investmentthese",
    title: "Warum dieser Markt, warum jetzt",
    items: [
      { t: "Eine strukturelle Kompetenzlücke", d: "KI und Automatisierung kosten heute einen Bruchteil eines Gehalts, doch das typische Unternehmen mit 20 bis 200 Mitarbeitenden hat niemanden, der sie auswählt, integriert und betreibt. Die Technologie ist da; die Fähigkeit, sie zu nutzen, fehlt." },
      { t: "Nachfrage nach Ergebnissen, nicht nach Software", d: "Inhaber kaufen mehr Umsatz, bessere Margen und ein Unternehmen, das ohne sie läuft. Wir vereinbaren genau diese Ergebnisse vertraglich und berichten sie monatlich: wiederkehrende, belastbare Umsätze." },
      { t: "Der Wandel zum Handel zwischen Agenten", d: "Einkauf und Vertrieb verlagern sich auf Software-Agenten, die für Unternehmen handeln. Voraussetzung ist ein vollständiger, vertrauenswürdiger digitaler Zwilling jedes Unternehmens, den wir mit jedem Auftrag aufbauen." },
    ],
  },
  model: {
    kicker: "Geschäftsmodell",
    title: "Ein Auftrag, vier aufeinander aufbauende Ebenen",
    sub: "Jede Ebene erzielt eigenständig Umsatz und steigert den Wert der nächsten.",
    steps: [
      { k: "01", t: "Lösungen", d: "Ein definiertes Geschäftsproblem einer Branche in einem Land, gelöst mit der besten verfügbaren Drittanbieter-Technologie und von uns zu einer festen Monatsgebühr betrieben." },
      { k: "02", t: "Transformationspfad", d: "Ein strukturiertes Programm (Stufen L0 bis L5), das einen wachsenden Anteil der Kernprozesse in den automatisierten Betrieb überführt, monatlich gemessen." },
      { k: "03", t: "Persona", d: "Der digitale Zwilling des Unternehmens: Wissen, Kennzahlen und Angebot, aufgebaut mit jedem Auftrag und im Eigentum des Kunden. Hohe Wechselkosten, wachsender Datenwert." },
      { k: "04", t: "Persona Marketplace", d: "Ein Netzwerk, in dem Personas Lieferanten und Kunden finden und Geschäfte untereinander und mit externen KI-Assistenten abschließen." },
    ],
    revenue: { title: "Erlösquellen", items: ["Wiederkehrende Gebühren pro Lösung und Transformationsstufe", "Erfolgshonorare, wo Ergebnisse messbar sind (Einsparungen, Förderungen, Neukunden)", "Transaktionsgebühren im Marketplace"] },
  },
  numbers: {
    kicker: "Operative Kennzahlen",
    title: "Live aus unserer Plattform",
    sub: "Bei jedem Besuch direkt aus dem Produktivsystem gelesen, ohne manuelles Reporting.",
    labels: {
      paying: "Zahlende Kunden",
      personas: "Unternehmen mit einer Persona",
      subscribers: "Newsletter-Abonnenten",
      hubs: "Aktive Branchen-Hubs",
      solutions: "Lösungen im Katalog",
      processes: "Geschäftsprozesse auf unserem eigenen Betriebssystem",
      languages: "Sprachen, Plattform und Service",
    },
    note: "Demo- und Testdaten sind ausgeschlossen. Kundenzahlen werden veröffentlicht, sobald der erste Meilenstein erreicht ist.",
  },
  roadmap: {
    kicker: "Meilensteine",
    title: "Fortschritt messen wir in Meilensteinen, nicht in Terminen",
    now: "Aktuelle Phase",
    items: [
      { k: "Erreicht", t: "Plattform in Betrieb", d: "Öffentliche Website, Diagnose-Check, Kunden- und Lieferantenportale, Verträge, Finanzen und Freigabeprozesse, in vier Sprachen." },
      { k: "G1", t: "3 zahlende Kunden", d: "Nachweis, dass Unternehmen der ersten Branche und des ersten Landes eine wiederkehrende Gebühr für das Ergebnis zahlen." },
      { k: "G2", t: "20 zahlende Kunden", d: "Jeder fünfte Kunde nutzt eine zweite Lösung; eine neue Branche oder ein neues Land ist eine Konfiguration, kein Projekt." },
      { k: "G3", t: "100 Personas, erste Transaktion untereinander", d: "Der Marketplace öffnet: Unternehmen handeln über ihre digitalen Zwillinge miteinander." },
    ],
  },
  vision: {
    kicker: "Langfristige Vision",
    title: "Unternehmen, die sich selbst steuern",
    body: "Wir bauen die Infrastruktur, mit der jedes kleine Unternehmen mit den Fähigkeiten eines großen arbeiten kann: ein eigener digitaler Zwilling, Spezialisten auf Abruf und Schritt für Schritt Prozesse, die ohne das tägliche Eingreifen des Inhabers laufen. Im großen Maßstab handeln diese Unternehmen über das Netzwerk direkt miteinander.",
    more: "Die vollständige langfristige Strategie und das Finanzmodell stellen wir nach einem Einführungsgespräch und der Unterzeichnung einer Vertraulichkeitsvereinbarung zur Verfügung.",
  },
  team: {
    kicker: "Führung & Arbeitsprinzipien",
    title: "Schlankes Team, institutionelle Disziplin",
    body: "Gründergeführt, mit Hintergrund in Betriebswirtschaft und Finanzen. Das Unternehmen arbeitet mit einem eigenen Betriebssystem: Jede wiederkehrende Tätigkeit ist ein definierter Prozess mit Verantwortlichem, Kennzahl und Budget, und jede öffentliche Veröffentlichung wird von einem Menschen freigegeben.",
    points: ["Herstellerunabhängiger Integrator: die beste verfügbare Technologie für jede Aufgabe, keine proprietäre Bindung", "Jeder Lieferant sitzt hinter unserer eigenen Schnittstelle und kann ohne Auswirkung auf den Kunden ersetzt werden", "Vom ersten Tag an für Menschen und KI-Agenten konzipiert"],
  },
  how: {
    kicker: "So investieren Sie",
    title: "Vom ersten Kontakt zur Beteiligung",
    sub: "Ein strukturierter, persönlicher Prozess. Über diese Website wird nichts verkauft.",
    steps: [
      { t: "Interesse bekunden", d: "Wählen Sie Ihre bevorzugte Form der Zusammenarbeit und hinterlassen Sie Ihre Kontaktdaten. Das dauert zwei Minuten und ist unverbindlich." },
      { t: "Einführungsgespräch", d: "Wir antworten persönlich innerhalb von zwei Werktagen und vereinbaren ein Gespräch über das Geschäft, den Markt und Ihre Ziele." },
      { t: "Due Diligence unter NDA", d: "Nach dem Gespräch und einer Vertraulichkeitsvereinbarung erhalten Sie den vollständigen Businessplan, das Finanzmodell und die detaillierte Roadmap." },
      { t: "Beteiligung an einer Finanzierungsrunde", d: "Nach der Gründung der Gesellschaft öffnet eine Runde für Privatinvestoren, Fonds und strategische Partner, mit offiziellen Unterlagen und anwaltlich geprüften Verträgen. Ein Angebot an die breite Öffentlichkeit erfolgte ausschließlich über eine zugelassene Crowdfunding-Plattform." },
    ],
  },
  ways: {
    kicker: "Beteiligungsmöglichkeiten",
    title: "Vier Wege der Zusammenarbeit",
    sub: "Wählen Sie die passende Option. Jede Anfrage wird persönlich beantwortet.",
    items: {
      strategic: { t: "Strategische Partnerschaft", d: "Unternehmen, die Kunden, Vertriebswege oder Lösungen für unseren Katalog einbringen, mit gleichgerichteten wirtschaftlichen Interessen.", when: "Jetzt offen" },
      angel: { t: "Privatinvestoren", d: "Personen, die das Unternehmen in einer frühen Phase unterstützen möchten und Erfahrung oder Netzwerke in unseren Märkten mitbringen.", when: "Gespräche jetzt · Runde nach Gründung" },
      fund: { t: "Fonds & Corporate Venture", d: "Wagniskapitalfonds und Unternehmensinvestoren mit Fokus auf KI, KMU oder die Agenten-Wirtschaft.", when: "Gespräche jetzt · Runde nach Gründung" },
      crowd: { t: "Crowdfunding", d: "Sollten wir das Unternehmen für einen breiteren Investorenkreis öffnen, geschieht dies ausschließlich über eine zugelassene Crowdfunding-Plattform. Registrieren Sie sich, um zuerst informiert zu werden.", when: "Zu einem späteren Zeitpunkt" },
    },
  },
  intake: {
    title: "Interesse bekunden",
    sub: "Unverbindlich und ohne Zahlung. Sagen Sie uns, wer Sie sind; wir antworten innerhalb von zwei Werktagen.",
    kind: "Bevorzugte Form der Zusammenarbeit",
    name: "Vor- und Nachname",
    email: "E-Mail-Adresse",
    company: "Unternehmen oder Fonds (optional)",
    message: "Weitere Informationen (optional)",
    messageHint: "Ihr Hintergrund, die Märkte, die Sie kennen, Ihre Interessenschwerpunkte…",
    consent: "Ich bin einverstanden, dass {brand} meine Angaben speichert, um meine Anfrage zu Beteiligung oder Partnerschaft zu beantworten. Ich kann jederzeit die Löschung verlangen.",
    send: "Absenden",
    sending: "Wird gesendet…",
    back: "Zurück",
    error: "Ihre Anfrage konnte nicht übermittelt werden. Bitte prüfen Sie Ihre Angaben und versuchen Sie es erneut.",
    tooMany: "Zu viele Versuche. Bitte versuchen Sie es in einer Stunde erneut.",
    done: { title: "Vielen Dank für Ihr Interesse", body: "Wir antworten Ihnen persönlich innerhalb von zwei Werktagen. Eine Bestätigung wurde an Ihre E-Mail-Adresse gesendet." },
  },
  legal: {
    title: "Rechtlicher Hinweis",
    body: "Diese Seite dient ausschließlich Informationszwecken. Sie stellt weder ein Angebot zum Verkauf noch eine Aufforderung zur Abgabe eines Angebots zum Erwerb von Anteilen oder sonstigen Wertpapieren dar und ist keine Anlageberatung. Über diese Seite werden keine Gelder entgegengenommen. Künftige Beteiligungsmöglichkeiten werden ausschließlich im Einklang mit dem geltenden Recht, über die vorgeschriebenen Wege und mit den erforderlichen Unterlagen angeboten.",
  },
};

const fa: InvestorsCopy = {
  meta: {
    title: "روابط سرمایه‌گذاران",
    description: "تز سرمایه‌گذاری، مدل کسب‌وکار، شاخص‌های عملیاتی زنده، نقاط عطف و راه‌های همکاری برای سرمایه‌گذاران و شرکای استراتژیک لجند پارتنر.",
    nav: "روابط سرمایه‌گذاران",
  },
  menu: { label: "سرمایه‌گذاری", concept: "تز سرمایه‌گذاری و مدل کسب‌وکار", how: "مسیر سرمایه‌گذاری", interest: "اعلام علاقه" },
  hero: {
    kicker: "روابط سرمایه‌گذاران",
    title: ["زیرساخت عملیاتی", "شرکت‌های کوچک و متوسط اروپا."],
    lead: "لجند پارتنر چیزی را در اختیار شرکت‌های در حال رشد می‌گذارد که تا امروز فقط شرکت‌های بزرگ از عهده‌اش برمی‌آمدند: یک تیم اختصاصی فناوری و هوش مصنوعی، که در قالب نتایج قابل اندازه‌گیری و با هزینه‌ی ماهانه‌ی ثابت ارائه می‌شود. هر همکاری با مشتری، همزاد دیجیتال آن شرکت را می‌سازد؛ پایه‌ی شبکه‌ای که در آن شرکت‌ها مستقیماً با یکدیگر داد و ستد خواهند کرد.",
    cta: "اعلام علاقه",
    facts: [
      { k: "مرحله", v: "پیش‌بذر (Pre-seed)، پلتفرم در حال بهره‌برداری" },
      { k: "بازار", v: "شرکت‌های کوچک و متوسط اروپا، با شروع از ایتالیا" },
      { k: "مدل درآمد", v: "هزینه‌ی ماهانه‌ی تکرارشونده، کارمزد موفقیت، کارمزد بازار" },
      { k: "وضعیت فعلی", v: "آماده‌ی گفتگو با شرکای استراتژیک و سرمایه‌گذاران" },
    ],
  },
  why: {
    kicker: "تز سرمایه‌گذاری",
    title: "چرا این بازار، چرا اکنون",
    items: [
      { t: "شکاف ساختاری در توانمندی", d: "هوش مصنوعی و اتوماسیون امروز کسری از یک حقوق هزینه دارند، اما شرکت معمولی با ۲۰ تا ۲۰۰ کارمند کسی را ندارد که آن‌ها را انتخاب، یکپارچه و اداره کند. فناوری وجود دارد؛ توان به‌کارگیری آن وجود ندارد." },
      { t: "تقاضا برای نتیجه، نه نرم‌افزار", d: "مدیران درآمد بیشتر، حاشیه‌ی سود بهتر و شرکتی می‌خرند که بدون حضور روزانه‌ی آن‌ها بچرخد. ما دقیقاً روی همین نتایج قرارداد می‌بندیم و هر ماه گزارششان می‌کنیم؛ یعنی درآمدی تکرارشونده و پایدار." },
      { t: "گذار به تجارت میان عامل‌های هوشمند", d: "خرید و فروش به سمت عامل‌های نرم‌افزاری می‌رود که از طرف شرکت‌ها عمل می‌کنند. پیش‌نیاز آن، همزاد دیجیتال کامل و قابل اعتماد هر شرکت است، و ما آن را در دل هر همکاری می‌سازیم." },
    ],
  },
  model: {
    kicker: "مدل کسب‌وکار",
    title: "یک همکاری، چهار لایه‌ی هم‌افزا",
    sub: "هر لایه به‌تنهایی درآمدزاست و ارزش لایه‌ی بعد را افزایش می‌دهد.",
    steps: [
      { k: "01", t: "راه‌حل‌ها", d: "یک مسئله‌ی مشخص کسب‌وکار در یک صنعت و یک کشور، که با بهترین فناوری موجود حل و با هزینه‌ی ماهانه‌ی ثابت توسط ما اداره می‌شود." },
      { k: "02", t: "مسیر تحول", d: "برنامه‌ای ساختاریافته (سطح L0 تا L5) که سهم روزافزونی از فرایندهای اصلی شرکت را به اجرای خودکار می‌رساند و هر ماه اندازه‌گیری می‌شود." },
      { k: "03", t: "Persona", d: "همزاد دیجیتال شرکت: دانش، داده‌ها و پیشنهادهای آن، که در هر همکاری ساخته می‌شود و مالکش خود مشتری است. هزینه‌ی جابه‌جایی بالا و ارزش داده‌ی رو به رشد." },
      { k: "04", t: "بازار Persona", d: "شبکه‌ای که در آن Personaها تأمین‌کننده و مشتری پیدا می‌کنند و با یکدیگر و با دستیارهای هوش مصنوعی بیرونی معامله می‌کنند." },
    ],
    revenue: { title: "جریان‌های درآمدی", items: ["هزینه‌ی تکرارشونده برای هر راه‌حل و هر سطح تحول", "کارمزد موفقیت هر جا نتیجه قابل اندازه‌گیری است (صرفه‌جویی، مشوق‌ها، مشتری تازه)", "کارمزد معاملات در بازار"] },
  },
  numbers: {
    kicker: "شاخص‌های عملیاتی",
    title: "به‌صورت زنده از پلتفرم ما",
    sub: "در هر بازدید مستقیم از سیستم عملیاتی خوانده می‌شود، بدون گزارش‌دهی دستی.",
    labels: {
      paying: "مشتریان پرداخت‌کننده",
      personas: "شرکت‌های دارای Persona",
      subscribers: "مشترکان خبرنامه",
      hubs: "هاب‌های فعال صنعت",
      solutions: "راه‌حل‌های کاتالوگ",
      processes: "فرایندهای کسب‌وکار روی سیستم‌عامل اختصاصی ما",
      languages: "زبان‌ها، پلتفرم و خدمات",
    },
    note: "داده‌های نمایشی و آزمایشی حساب نمی‌شوند. آمار مشتریان پس از رسیدن به نخستین نقطه‌ی عطف منتشر می‌شود.",
  },
  roadmap: {
    kicker: "نقاط عطف",
    title: "پیشرفت را با نقاط عطف می‌سنجیم، نه با تاریخ",
    now: "مرحله‌ی فعلی",
    items: [
      { k: "انجام شد", t: "پلتفرم در حال بهره‌برداری", d: "سایت عمومی، چک‌آپ تشخیصی، پورتال مشتری و تأمین‌کننده، قرارداد، مالی و فرایندهای تأیید، به چهار زبان." },
      { k: "G1", t: "۳ مشتری پرداخت‌کننده", d: "اثبات اینکه شرکت‌های نخستین صنعت و کشور برای نتیجه، هزینه‌ی تکرارشونده می‌پردازند." },
      { k: "G2", t: "۲۰ مشتری پرداخت‌کننده", d: "از هر پنج مشتری یکی راه‌حل دوم را به کار می‌گیرد؛ افزودن صنعت یا کشور تازه یک تنظیم است، نه یک پروژه." },
      { k: "G3", t: "۱۰۰ Persona و نخستین معامله میان آن‌ها", d: "بازار باز می‌شود: شرکت‌ها از طریق همزادهای دیجیتال خود با یکدیگر معامله می‌کنند." },
    ],
  },
  vision: {
    kicker: "چشم‌انداز بلندمدت",
    title: "شرکت‌هایی که خودشان را اداره می‌کنند",
    body: "ما زیرساختی می‌سازیم که به هر شرکت کوچک امکان می‌دهد با توانمندی‌های یک شرکت بزرگ کار کند: همزاد دیجیتال خودش، پشتیبانی تخصصی در هر زمان و، گام‌به‌گام، فرایندهایی که بدون دخالت روزانه‌ی مدیر اجرا می‌شوند. در مقیاس بزرگ، این شرکت‌ها از طریق شبکه مستقیماً با یکدیگر داد و ستد خواهند کرد.",
    more: "استراتژی کامل بلندمدت و مدل مالی پس از یک جلسه‌ی آشنایی و امضای توافق‌نامه‌ی محرمانگی در اختیار شما قرار می‌گیرد.",
  },
  team: {
    kicker: "مدیریت و اصول عملیاتی",
    title: "تیمی چابک، با انضباط سازمانی",
    body: "به رهبری بنیان‌گذار، با پیشینه‌ی مدیریت کسب‌وکار و مالی. شرکت بر پایه‌ی سیستم‌عامل اختصاصی خود اداره می‌شود: هر فعالیت تکراری یک فرایند تعریف‌شده با مسئول، شاخص کلیدی و بودجه است، و هر خروجی عمومی را یک انسان تأیید می‌کند.",
    points: ["یکپارچه‌ساز مستقل از تأمین‌کنندگان: بهترین فناوری موجود برای هر کار، بدون وابستگی انحصاری", "هر تأمین‌کننده پشت رابط اختصاصی ما قرار دارد و بدون اثر بر مشتری قابل جایگزینی است", "از روز نخست برای انسان‌ها و عامل‌های هوش مصنوعی طراحی شده است"],
  },
  how: {
    kicker: "مسیر سرمایه‌گذاری",
    title: "از نخستین تماس تا سرمایه‌گذاری",
    sub: "فرایندی ساختاریافته و شخصی. از طریق این سایت چیزی فروخته نمی‌شود.",
    steps: [
      { t: "اعلام علاقه", d: "شکل همکاری مورد نظر خود را انتخاب کنید و اطلاعات تماس خود را ثبت کنید. دو دقیقه زمان می‌برد و هیچ تعهدی ایجاد نمی‌کند." },
      { t: "جلسه‌ی آشنایی", d: "ظرف دو روز کاری شخصاً پاسخ می‌دهیم و جلسه‌ای درباره‌ی کسب‌وکار، بازار و اهداف شما هماهنگ می‌کنیم." },
      { t: "بررسی دقیق با توافق محرمانگی", d: "پس از جلسه و امضای توافق‌نامه‌ی محرمانگی، طرح کامل کسب‌وکار، مدل مالی و نقشه‌ی راه تفصیلی را دریافت می‌کنید." },
      { t: "مشارکت در دور سرمایه‌گذاری", d: "پس از ثبت رسمی شرکت، دوری برای سرمایه‌گذاران شخصی، صندوق‌ها و شرکای استراتژیک گشوده می‌شود، با اسناد رسمی و قراردادهایی که وکیل بررسی کرده است. هرگونه عرضه به عموم، منحصراً از طریق یک پلتفرم مجاز تأمین مالی جمعی انجام خواهد شد." },
    ],
  },
  ways: {
    kicker: "راه‌های همکاری",
    title: "چهار شکل همکاری",
    sub: "گزینه‌ی مناسب خود را انتخاب کنید. به هر درخواست شخصاً پاسخ می‌دهیم.",
    items: {
      strategic: { t: "شراکت استراتژیک", d: "شرکت‌هایی که مشتری، کانال توزیع یا راه‌حلی برای کاتالوگ ما می‌آورند و منافع اقتصادی هم‌سو دارند.", when: "هم‌اکنون باز است" },
      angel: { t: "سرمایه‌گذاران شخصی", d: "افرادی که می‌خواهند در مرحله‌ی آغازین از شرکت حمایت کنند و در بازارهای ما تجربه یا شبکه‌ی ارتباطی دارند.", when: "گفتگو از هم‌اکنون · دور پس از ثبت شرکت" },
      fund: { t: "صندوق‌ها و سرمایه‌گذاری شرکتی", d: "صندوق‌های سرمایه‌گذاری خطرپذیر و سرمایه‌گذاران شرکتی با تمرکز بر هوش مصنوعی، شرکت‌های کوچک و متوسط یا اقتصاد عامل‌ها.", when: "گفتگو از هم‌اکنون · دور پس از ثبت شرکت" },
      crowd: { t: "تأمین مالی جمعی", d: "اگر شرکت را به روی جمع گسترده‌تری از سرمایه‌گذاران بگشاییم، این کار منحصراً از طریق یک پلتفرم مجاز تأمین مالی جمعی انجام می‌شود. ثبت‌نام کنید تا پیش از همه مطلع شوید.", when: "در مرحله‌ای بعدی" },
    },
  },
  intake: {
    title: "اعلام علاقه",
    sub: "بدون تعهد و بدون پرداخت. خود را معرفی کنید؛ ظرف دو روز کاری پاسخ می‌دهیم.",
    kind: "شکل همکاری مورد نظر",
    name: "نام و نام خانوادگی",
    email: "نشانی ایمیل",
    company: "شرکت یا صندوق (اختیاری)",
    message: "اطلاعات تکمیلی (اختیاری)",
    messageHint: "پیشینه‌ی شما، بازارهایی که می‌شناسید، حوزه‌های مورد علاقه‌تان…",
    consent: "موافقم {brand} اطلاعاتم را برای پاسخ به درخواستم درباره‌ی سرمایه‌گذاری یا شراکت نگه دارد. هر زمان می‌توانم درخواست حذف آن را بدهم.",
    send: "ارسال",
    sending: "در حال ارسال…",
    back: "بازگشت",
    error: "ارسال درخواست ممکن نشد. اطلاعات را بررسی کنید و دوباره تلاش کنید.",
    tooMany: "تعداد تلاش‌ها بیش از حد مجاز است. یک ساعت دیگر دوباره تلاش کنید.",
    done: { title: "از علاقه‌ی شما سپاسگزاریم", body: "ظرف دو روز کاری شخصاً پاسخ می‌دهیم. تأییدیه‌ای به نشانی ایمیل شما ارسال شد." },
  },
  legal: {
    title: "سلب مسئولیت",
    body: "این صفحه صرفاً جنبه‌ی اطلاع‌رسانی دارد. پیشنهاد فروش یا درخواست خرید سهام یا هیچ اوراق بهادار دیگری نیست و مشاوره‌ی سرمایه‌گذاری نیز محسوب نمی‌شود. از طریق این صفحه هیچ وجهی پذیرفته نمی‌شود. هرگونه فرصت سرمایه‌گذاری آینده منحصراً مطابق قوانین حاکم، از مجاری مقرر و با اسناد لازم عرضه خواهد شد.",
  },
};

const BY_LANG: Record<string, InvestorsCopy> = { en, it, de, fa };
export const investorsCopy = (locale: string): InvestorsCopy => BY_LANG[locale.slice(0, 2)] ?? en;
