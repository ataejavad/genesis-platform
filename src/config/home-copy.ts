/*
 * Home page and service presentation (Javad 2026-12-26, thread "Critique site and service architecture").
 * Structure he asked for: the AI transformation path L0–L5 is the backbone of the home page and of all services, and
 * Persona is the thread that joins the levels. The visitor first sees the whole journey (where a company starts with us,
 * what changes at each level, where it arrives) with our services placed inside the level where they help; only then the
 * three ways to work with us: the whole path, one level, or a single service.
 * Level names, shares and roles come from src/config/path.ts; this file adds what each level reaches, what Persona gains
 * and which services help there. English is the master text; Italian, German and Persian are rewritten, not translated.
 * No promises that are not decided (no result-based pay); services Javad rejected are not listed.
 */
import { isLocale, LOCALES } from "./locales";

/** A service on the path. `to` is a site path after the locale, or "#anchor" on the home page. */
export type PathService = { name: string; to: string; start?: boolean; soon?: boolean };
export type JourneyLevel = { reach: string; value: string; persona: string; services: PathService[] };
export type Way = { k: string; t: string; d: string; cta: string; to: string };

export type HomeCopy = {
  hero: { kicker: string; title: string[]; lead: string };
  journey: {
    eyebrow: string;
    title: string;
    sub: string;
    spine: string;
    automated: string;
    processes: string;
    data: string;
    value: string;
    modes: string;
    role: string;
    helps: string;
    persona: string;
    recommended: string;
    free: string;
    start: string;
    soon: string;
    /** one per level of PATH, L0 … L5 */
    levels: JourneyLevel[];
    end: string;
    cta: string;
  };
  ways: { eyebrow: string; title: string; sub: string; items: Way[] };
  how: { eyebrow: string; title: string; items: { t: string; d: string }[] };
  hubs: { eyebrow: string; title: string; sub: string };
  band: { title: string; sub: string; cta: string };
  nav: { services: string; about: string; check: string; all: string; journey: string; single: string };
  page: { title: string; sub: string; single: string; singleSub: string; custom: string };
  /** single services, each placed on its level; rejected services are not listed */
  single: { name: string; d: string; lv: string; to: string }[];
};

const en: HomeCopy = {
  hero: {
    kicker: "AI transformation for B2B companies, step by step",
    title: ["From your first check", "to a company that runs on its own."],
    lead: "Six levels, one thread. We show you where your company stands today, what changes at each level and where it can arrive. Start with the whole path or with a single step.",
  },
  journey: {
    eyebrow: "The path, L0 to L5",
    title: "Where your company starts with us, and where it can arrive.",
    sub: "Each level automates a larger share of your company's work. Your Persona connects every level: it learns at each step, so the next one starts faster.",
    spine: "Persona · the thread through every level",
    automated: "automated",
    role: "Your role",
    helps: "Services at this level",
    persona: "Persona",
    recommended: "Recommended",
    free: "Free",
    start: "Start here",
    soon: "Coming",
    levels: [
      {
        reach: "Your company is known: 12 core processes scored and the first three priorities set.",
        value: "Clarity",
        persona: "Your company file is created.",
        services: [
          {
            name: "Free company check",
            to: "checkup",
          },
          {
            name: "Free company file",
            to: "persona/start",
          },
          {
            name: "AI diagnosis and roadmap",
            to: "consulting",
          },
        ],
      },
      {
        reach: "One or two processes deliver a better number, for example quotes out within the hour.",
        value: "More revenue or lower cost",
        persona: "Learns how that process works in your company.",
        services: [
          {
            name: "Customer finding",
            to: "#find-buyers",
            start: true,
          },
          {
            name: "Quotes in minutes",
            to: "market/quote-agent",
          },
          {
            name: "Quotes from technical drawings",
            to: "market/drawing-quote",
          },
          {
            name: "Quote follow-up",
            to: "market/followup-agent",
          },
          {
            name: "Job reports and documentation",
            to: "market/field-reports",
          },
          {
            name: "Incentive applications",
            to: "market/incentive-docs",
          },
          {
            name: "Compliance pack",
            to: "market/compliance-pack",
          },
        ],
      },
      {
        reach: "One whole area runs end to end, with all your data in one place.",
        value: "More revenue",
        persona: "Holds all your company data in one place.",
        services: [
          {
            name: "Sales area, end to end",
            to: "transformation#path",
          },
          {
            name: "Service area, end to end",
            to: "transformation#path",
          },
          {
            name: "Finance area, end to end",
            to: "transformation#path",
          },
          {
            name: "Compliance area, end to end",
            to: "transformation#path",
          },
        ],
      },
      {
        reach: "The whole company in view: linked areas and a dashboard with forecasts.",
        value: "More profit",
        persona: "Connects sales, operations and finance.",
        services: [
          {
            name: "Linked areas",
            to: "transformation#path",
          },
          {
            name: "Management dashboard with forecasts",
            to: "transformation#path",
          },
          {
            name: "Monthly management report",
            to: "transformation#path",
          },
          {
            name: "Team planning",
            to: "transformation#path",
            soon: true,
          },
          {
            name: "Technology scouting",
            to: "technology-scouting",
          },
          {
            name: "12-month transformation map",
            to: "transformation#path",
          },
        ],
      },
      {
        reach: "Daily running is handled. You see exceptions and decisions only.",
        value: "A company that runs without you",
        persona: "Runs the company's routine.",
        services: [
          {
            name: "Managed operations, one fixed contact",
            to: "transformation#path",
          },
          {
            name: "Technology scouting, ongoing",
            to: "technology-scouting",
          },
        ],
      },
      {
        reach: "Your company represents itself outside: it deals with buyers, suppliers and their AI agents.",
        value: "New revenue",
        persona: "Represents your company within the limits you set.",
        services: [
          {
            name: "Public Persona",
            to: "persona",
          },
          {
            name: "Marketplace and public tenders",
            to: "marketplace",
          },
          {
            name: "Persona Marketplace",
            to: "persona/marketplace",
          },
          {
            name: "Agent catalogue for AI buyers",
            to: "persona",
          },
          {
            name: "Secure sale rooms",
            to: "persona",
          },
        ],
      },
    ],
    end: "You can stop at any level. Each level stands on its own and prepares the next.",
    cta: "Find your level: free check",
    processes: "Processes",
    data: "Data",
    value: "Value",
    modes: "At every level: AI consulting · Dedicated solutions · Your industry hub",
  },
  ways: {
    eyebrow: "Three ways to work with us",
    title: "Take the whole path, one level, or a single service.",
    sub: "Whatever you choose fits into the same path and builds on what came before.",
    items: [
      {
        k: "The whole path",
        t: "AI transformation",
        d: "From L0 to the level you choose: a diagnosis, a roadmap and implementation, one area at a time.",
        cta: "See the programme",
        to: "transformation",
      },
      {
        k: "One level",
        t: "Level by level",
        d: "Reach the next level first, then decide on the one after. Most companies begin with L1.",
        cta: "Find your level",
        to: "checkup",
      },
      {
        k: "One service",
        t: "A single service",
        d: "Order one service on its own, such as customer finding. It still counts towards your level.",
        cta: "Browse services",
        to: "services#single",
      },
    ],
  },
  how: {
    eyebrow: "How we work",
    title: "One partner, accountable for the result.",
    items: [
      {
        t: "One accountable partner",
        d: "A single contact in your language, from the first conversation to results.",
      },
      {
        t: "Measured every month",
        d: "One page each month shows what changed, which numbers moved and what comes next.",
      },
      {
        t: "Independent of vendors",
        d: "We select and integrate the best provider for each task, and replace it when a better one appears.",
      },
      {
        t: "Your data, under EU law",
        d: "Data stays in the EU. Nothing is sent on your behalf without your approval.",
      },
    ],
  },
  hubs: {
    eyebrow: "Your industry",
    title: "Built for your industry and country.",
    sub: "Deadlines, incentives, tenders and solutions for your trade, in one place.",
  },
  band: {
    title: "Find out where your company stands today.",
    sub: "Free, in two minutes, with no obligation.",
    cta: "Check my company",
  },
  nav: {
    services: "Services",
    about: "About us",
    check: "Free company check",
    all: "All services",
    journey: "The path, L0–L5",
    single: "Single services",
  },
  page: {
    title: "Our services",
    sub: "Every service sits on the path from L0 to L5. Take the whole path, one level, or a single service.",
    single: "Single services",
    singleSub: "Each service can be ordered on its own and counts towards your level. Not listed? We build a dedicated solution.",
    custom: "Request a dedicated solution",
  },
  single: [
    {
      name: "Dedicated solution",
      d: "A problem not in our list, diagnosed and solved for a fixed price.",
      lv: "L0–L5",
      to: "transformation#custom",
    },
    {
      name: "AI consultation and diagnosis",
      d: "A clear view of where AI helps your company, with a plan.",
      lv: "L0–L5",
      to: "consulting",
    },
    {
      name: "Customer finding",
      d: "Unanswered quotes and dormant customers first, then new buyers and meetings in your calendar.",
      lv: "L1",
      to: "#find-buyers",
    },
    {
      name: "Quote follow-up",
      d: "Every open quote followed up until it is won, lost or closed.",
      lv: "L1",
      to: "market/followup-agent",
    },
    {
      name: "Quotes from technical drawings",
      d: "Drawings read and priced, the quote ready for your approval.",
      lv: "L1",
      to: "market/drawing-quote",
    },
    {
      name: "Incentive applications",
      d: "Grants and incentives you qualify for, prepared and filed.",
      lv: "L1",
      to: "market/incentive-docs",
    },
    {
      name: "Job reports and documentation",
      d: "Every job documented and invoiced the same day.",
      lv: "L1",
      to: "market/field-reports",
    },
    {
      name: "Compliance and documents",
      d: "Certificates, rules and deadlines kept current.",
      lv: "L1",
      to: "market/compliance-pack",
    },
    {
      name: "Technology scouting",
      d: "New technology screened monthly; adopted only when it pays.",
      lv: "L3–L4",
      to: "technology-scouting",
    },
    {
      name: "Marketplace and public tenders",
      d: "Live demand, supply and public tenders matched to your company.",
      lv: "L5",
      to: "marketplace",
    },
    {
      name: "Your company's Persona",
      d: "Your company's digital twin: it operates and trades within your limits.",
      lv: "L5",
      to: "persona",
    },
  ],
};

const it: HomeCopy = {
  hero: {
    kicker: "Trasformazione AI per aziende B2B, passo dopo passo",
    title: ["Dal primo check", "a un'azienda che funziona da sola."],
    lead: "Sei livelli, un unico filo. Vi mostriamo dove si trova oggi la vostra azienda, cosa cambia a ogni livello e dove può arrivare. Iniziate con l'intero percorso o con un solo passo.",
  },
  journey: {
    eyebrow: "Il percorso, da L0 a L5",
    title: "Da dove parte la vostra azienda con noi, e dove può arrivare.",
    sub: "Ogni livello automatizza una quota maggiore del lavoro aziendale. La vostra Persona collega tutti i livelli: impara a ogni passo, così il successivo parte prima.",
    spine: "Persona · il filo che unisce ogni livello",
    automated: "automatizzato",
    role: "Il vostro ruolo",
    helps: "Servizi a questo livello",
    persona: "Persona",
    recommended: "Consigliato",
    free: "Gratuito",
    start: "Iniziate qui",
    soon: "In arrivo",
    levels: [
      {
        reach: "La vostra azienda è conosciuta: 12 processi chiave valutati e le prime tre priorità fissate.",
        value: "Chiarezza",
        persona: "Nasce il fascicolo della vostra azienda.",
        services: [
          {
            name: "Check gratuito dell'azienda",
            to: "checkup",
          },
          {
            name: "Fascicolo aziendale gratuito",
            to: "persona/start",
          },
          {
            name: "Diagnosi AI e roadmap",
            to: "consulting",
          },
        ],
      },
      {
        reach: "Uno o due processi danno un numero migliore, per esempio preventivi inviati entro un'ora.",
        value: "Più fatturato o meno costi",
        persona: "Impara come funziona quel processo nella vostra azienda.",
        services: [
          {
            name: "Ricerca clienti",
            to: "#find-buyers",
            start: true,
          },
          {
            name: "Preventivi in pochi minuti",
            to: "market/quote-agent",
          },
          {
            name: "Preventivi da disegni tecnici",
            to: "market/drawing-quote",
          },
          {
            name: "Follow-up dei preventivi",
            to: "market/followup-agent",
          },
          {
            name: "Rapporti di lavoro e documentazione",
            to: "market/field-reports",
          },
          {
            name: "Domande di incentivo",
            to: "market/incentive-docs",
          },
          {
            name: "Pacchetto conformità",
            to: "market/compliance-pack",
          },
        ],
      },
      {
        reach: "Un'intera area funziona dall'inizio alla fine, con tutti i dati in un unico luogo.",
        value: "Più fatturato",
        persona: "Raccoglie tutti i dati aziendali in un unico luogo.",
        services: [
          {
            name: "Area vendite, completa",
            to: "transformation#path",
          },
          {
            name: "Area servizio, completa",
            to: "transformation#path",
          },
          {
            name: "Area finanza, completa",
            to: "transformation#path",
          },
          {
            name: "Area conformità, completa",
            to: "transformation#path",
          },
        ],
      },
      {
        reach: "Tutta l'azienda sotto controllo: aree collegate e una dashboard con previsioni.",
        value: "Più utile",
        persona: "Collega vendite, operatività e finanza.",
        services: [
          {
            name: "Aree collegate",
            to: "transformation#path",
          },
          {
            name: "Dashboard direzionale con previsioni",
            to: "transformation#path",
          },
          {
            name: "Report direzionale mensile",
            to: "transformation#path",
          },
          {
            name: "Pianificazione della squadra",
            to: "transformation#path",
            soon: true,
          },
          {
            name: "Technology scouting",
            to: "technology-scouting",
          },
          {
            name: "Mappa di trasformazione a 12 mesi",
            to: "transformation#path",
          },
        ],
      },
      {
        reach: "La gestione quotidiana è assicurata. Vedete solo eccezioni e decisioni.",
        value: "Un'azienda che funziona senza di voi",
        persona: "Gestisce la routine aziendale.",
        services: [
          {
            name: "Gestione operativa, un referente fisso",
            to: "transformation#path",
          },
          {
            name: "Technology scouting continuo",
            to: "technology-scouting",
          },
        ],
      },
      {
        reach: "La vostra azienda si rappresenta da sola: tratta con acquirenti, fornitori e i loro agenti AI.",
        value: "Nuovo fatturato",
        persona: "Rappresenta la vostra azienda entro i limiti che stabilite.",
        services: [
          {
            name: "Persona pubblica",
            to: "persona",
          },
          {
            name: "Marketplace e gare pubbliche",
            to: "marketplace",
          },
          {
            name: "Persona Marketplace",
            to: "persona/marketplace",
          },
          {
            name: "Catalogo per agenti AI acquirenti",
            to: "persona",
          },
          {
            name: "Stanze di vendita sicure",
            to: "persona",
          },
        ],
      },
    ],
    end: "Potete fermarvi a qualsiasi livello. Ogni livello è completo in sé e prepara il successivo.",
    cta: "Trovate il vostro livello: check gratuito",
    processes: "Processi",
    data: "Dati",
    value: "Valore",
    modes: "A ogni livello: consulenza AI · Soluzioni dedicate · L'hub del vostro settore",
  },
  ways: {
    eyebrow: "Tre modi di lavorare con noi",
    title: "L'intero percorso, un livello o un singolo servizio.",
    sub: "Qualunque scelta facciate rientra nello stesso percorso e si basa su quanto fatto prima.",
    items: [
      {
        k: "L'intero percorso",
        t: "Trasformazione AI",
        d: "Da L0 al livello che scegliete: diagnosi, roadmap e realizzazione, un'area alla volta.",
        cta: "Scopri il programma",
        to: "transformation",
      },
      {
        k: "Un livello",
        t: "Livello per livello",
        d: "Raggiungete prima il livello successivo, poi decidete il prossimo. Quasi tutte le aziende iniziano da L1.",
        cta: "Trova il tuo livello",
        to: "checkup",
      },
      {
        k: "Un servizio",
        t: "Un singolo servizio",
        d: "Ordinate un servizio da solo, per esempio la ricerca clienti. Conta comunque per il vostro livello.",
        cta: "Sfoglia i servizi",
        to: "services#single",
      },
    ],
  },
  how: {
    eyebrow: "Come lavoriamo",
    title: "Un solo partner, responsabile del risultato.",
    items: [
      {
        t: "Un partner responsabile",
        d: "Un unico referente nella vostra lingua, dalla prima conversazione ai risultati.",
      },
      {
        t: "Misurato ogni mese",
        d: "Ogni mese una pagina mostra cosa è cambiato, quali numeri si sono mossi e cosa viene dopo.",
      },
      {
        t: "Indipendenti dai fornitori",
        d: "Scegliamo e integriamo il miglior fornitore per ogni compito e lo sostituiamo quando ne arriva uno migliore.",
      },
      {
        t: "Dati sotto la legge UE",
        d: "I dati restano nell'UE. Nulla viene inviato a vostro nome senza la vostra approvazione.",
      },
    ],
  },
  hubs: {
    eyebrow: "Il vostro settore",
    title: "Pensato per il vostro settore e il vostro paese.",
    sub: "Scadenze, incentivi, gare e soluzioni per il vostro mestiere, in un unico luogo.",
  },
  band: {
    title: "Scoprite dove si trova oggi la vostra azienda.",
    sub: "Gratuito, in due minuti, senza impegno.",
    cta: "Verifica la mia azienda",
  },
  nav: {
    services: "Servizi",
    about: "Chi siamo",
    check: "Check gratuito dell'azienda",
    all: "Tutti i servizi",
    journey: "Il percorso, L0–L5",
    single: "Servizi singoli",
  },
  page: {
    title: "I nostri servizi",
    sub: "Ogni servizio ha il suo posto sul percorso da L0 a L5. Scegliete l'intero percorso, un livello o un singolo servizio.",
    single: "Servizi singoli",
    singleSub: "Ogni servizio si può ordinare da solo e conta per il vostro livello. Non è in elenco? Realizziamo una soluzione dedicata.",
    custom: "Richiedi una soluzione dedicata",
  },
  single: [
    {
      name: "Soluzione dedicata",
      d: "Un problema non in elenco, diagnosticato e risolto a prezzo fisso.",
      lv: "L0–L5",
      to: "transformation#custom",
    },
    {
      name: "Consulenza e diagnosi AI",
      d: "Un quadro chiaro di dove l'AI aiuta la vostra azienda, con un piano.",
      lv: "L0–L5",
      to: "consulting",
    },
    {
      name: "Ricerca clienti",
      d: "Prima preventivi senza risposta e clienti inattivi, poi nuovi acquirenti e incontri in agenda.",
      lv: "L1",
      to: "#find-buyers",
    },
    {
      name: "Follow-up dei preventivi",
      d: "Ogni preventivo aperto seguito fino a quando è vinto, perso o chiuso.",
      lv: "L1",
      to: "market/followup-agent",
    },
    {
      name: "Preventivi da disegni tecnici",
      d: "Disegni letti e quotati, il preventivo pronto per la vostra approvazione.",
      lv: "L1",
      to: "market/drawing-quote",
    },
    {
      name: "Domande di incentivo",
      d: "Contributi e incentivi a cui avete diritto, preparati e presentati.",
      lv: "L1",
      to: "market/incentive-docs",
    },
    {
      name: "Rapporti di lavoro e documentazione",
      d: "Ogni lavoro documentato e fatturato in giornata.",
      lv: "L1",
      to: "market/field-reports",
    },
    {
      name: "Conformità e documenti",
      d: "Certificazioni, norme e scadenze sempre aggiornate.",
      lv: "L1",
      to: "market/compliance-pack",
    },
    {
      name: "Technology scouting",
      d: "Nuove tecnologie valutate ogni mese; adottate solo quando convengono.",
      lv: "L3–L4",
      to: "technology-scouting",
    },
    {
      name: "Marketplace e gare pubbliche",
      d: "Domanda, offerta e gare pubbliche in tempo reale, abbinate alla vostra azienda.",
      lv: "L5",
      to: "marketplace",
    },
    {
      name: "La Persona della vostra azienda",
      d: "Il gemello digitale della vostra azienda: opera e negozia entro i vostri limiti.",
      lv: "L5",
      to: "persona",
    },
  ],
};

const de: HomeCopy = {
  hero: {
    kicker: "KI-Transformation für B2B-Unternehmen, Schritt für Schritt",
    title: ["Vom ersten Check", "zum Unternehmen, das von selbst läuft."],
    lead: "Sechs Stufen, ein roter Faden. Wir zeigen Ihnen, wo Ihr Unternehmen heute steht, was sich auf jeder Stufe ändert und wohin es kommen kann. Beginnen Sie mit dem ganzen Weg oder mit einem einzelnen Schritt.",
  },
  journey: {
    eyebrow: "Der Weg, von L0 bis L5",
    title: "Wo Ihr Unternehmen mit uns beginnt und wohin es kommen kann.",
    sub: "Jede Stufe automatisiert einen größeren Teil Ihrer Arbeit. Ihre Persona verbindet alle Stufen: Sie lernt bei jedem Schritt, so beginnt der nächste schneller.",
    spine: "Persona · der rote Faden durch alle Stufen",
    automated: "automatisiert",
    role: "Ihre Rolle",
    helps: "Leistungen auf dieser Stufe",
    persona: "Persona",
    recommended: "Empfohlen",
    free: "Kostenlos",
    start: "Hier starten",
    soon: "Bald",
    levels: [
      {
        reach: "Ihr Unternehmen ist erfasst: 12 Kernprozesse bewertet und die ersten drei Prioritäten gesetzt.",
        value: "Klarheit",
        persona: "Ihre Firmenakte entsteht.",
        services: [
          {
            name: "Kostenloser Unternehmens-Check",
            to: "checkup",
          },
          {
            name: "Kostenlose Firmenakte",
            to: "persona/start",
          },
          {
            name: "KI-Diagnose und Roadmap",
            to: "consulting",
          },
        ],
      },
      {
        reach: "Ein oder zwei Prozesse liefern eine bessere Zahl, zum Beispiel Angebote innerhalb einer Stunde.",
        value: "Mehr Umsatz oder weniger Kosten",
        persona: "Lernt, wie dieser Prozess in Ihrem Unternehmen läuft.",
        services: [
          {
            name: "Kundengewinnung",
            to: "#find-buyers",
            start: true,
          },
          {
            name: "Angebote in Minuten",
            to: "market/quote-agent",
          },
          {
            name: "Angebote aus technischen Zeichnungen",
            to: "market/drawing-quote",
          },
          {
            name: "Angebotsnachverfolgung",
            to: "market/followup-agent",
          },
          {
            name: "Arbeitsberichte und Dokumentation",
            to: "market/field-reports",
          },
          {
            name: "Förderanträge",
            to: "market/incentive-docs",
          },
          {
            name: "Compliance-Paket",
            to: "market/compliance-pack",
          },
        ],
      },
      {
        reach: "Ein ganzer Bereich läuft durchgängig, mit allen Daten an einem Ort.",
        value: "Mehr Umsatz",
        persona: "Hält alle Unternehmensdaten an einem Ort.",
        services: [
          {
            name: "Vertrieb, durchgängig",
            to: "transformation#path",
          },
          {
            name: "Service, durchgängig",
            to: "transformation#path",
          },
          {
            name: "Finanzen, durchgängig",
            to: "transformation#path",
          },
          {
            name: "Compliance, durchgängig",
            to: "transformation#path",
          },
        ],
      },
      {
        reach: "Das ganze Unternehmen im Blick: verbundene Bereiche und ein Dashboard mit Prognosen.",
        value: "Mehr Gewinn",
        persona: "Verbindet Vertrieb, Betrieb und Finanzen.",
        services: [
          {
            name: "Verbundene Bereiche",
            to: "transformation#path",
          },
          {
            name: "Management-Dashboard mit Prognosen",
            to: "transformation#path",
          },
          {
            name: "Monatlicher Management-Bericht",
            to: "transformation#path",
          },
          {
            name: "Teamplanung",
            to: "transformation#path",
            soon: true,
          },
          {
            name: "Technology Scouting",
            to: "technology-scouting",
          },
          {
            name: "12-Monats-Transformationskarte",
            to: "transformation#path",
          },
        ],
      },
      {
        reach: "Der Alltag läuft. Sie sehen nur Ausnahmen und Entscheidungen.",
        value: "Ein Unternehmen, das ohne Sie läuft",
        persona: "Steuert die Routine des Unternehmens.",
        services: [
          {
            name: "Betriebsführung, ein fester Ansprechpartner",
            to: "transformation#path",
          },
          {
            name: "Laufendes Technology Scouting",
            to: "technology-scouting",
          },
        ],
      },
      {
        reach: "Ihr Unternehmen vertritt sich selbst: Es verhandelt mit Käufern, Lieferanten und deren KI-Agenten.",
        value: "Neuer Umsatz",
        persona: "Vertritt Ihr Unternehmen innerhalb der Grenzen, die Sie setzen.",
        services: [
          {
            name: "Öffentliche Persona",
            to: "persona",
          },
          {
            name: "Marktplatz und öffentliche Ausschreibungen",
            to: "marketplace",
          },
          {
            name: "Persona-Marktplatz",
            to: "persona/marketplace",
          },
          {
            name: "Agentenkatalog für KI-Einkäufer",
            to: "persona",
          },
          {
            name: "Sichere Verkaufsräume",
            to: "persona",
          },
        ],
      },
    ],
    end: "Sie können auf jeder Stufe anhalten. Jede Stufe ist in sich vollständig und bereitet die nächste vor.",
    cta: "Ihre Stufe finden: Gratis-Check",
    processes: "Prozesse",
    data: "Daten",
    value: "Wert",
    modes: "Auf jeder Stufe: KI-Beratung · Individuelle Lösungen · Ihr Branchen-Hub",
  },
  ways: {
    eyebrow: "Drei Wege der Zusammenarbeit",
    title: "Der ganze Weg, eine Stufe oder eine einzelne Leistung.",
    sub: "Was Sie auch wählen: Es liegt auf demselben Weg und baut auf dem Bisherigen auf.",
    items: [
      {
        k: "Der ganze Weg",
        t: "KI-Transformation",
        d: "Von L0 bis zur gewünschten Stufe: Diagnose, Roadmap und Umsetzung, Bereich für Bereich.",
        cta: "Programm ansehen",
        to: "transformation",
      },
      {
        k: "Eine Stufe",
        t: "Stufe für Stufe",
        d: "Erreichen Sie zuerst die nächste Stufe und entscheiden Sie dann über die folgende. Die meisten Unternehmen beginnen mit L1.",
        cta: "Ihre Stufe finden",
        to: "checkup",
      },
      {
        k: "Eine Leistung",
        t: "Eine einzelne Leistung",
        d: "Bestellen Sie eine Leistung einzeln, etwa die Kundengewinnung. Sie zählt trotzdem für Ihre Stufe.",
        cta: "Leistungen ansehen",
        to: "services#single",
      },
    ],
  },
  how: {
    eyebrow: "So arbeiten wir",
    title: "Ein Partner, verantwortlich für das Ergebnis.",
    items: [
      {
        t: "Ein verantwortlicher Partner",
        d: "Ein fester Ansprechpartner in Ihrer Sprache, vom ersten Gespräch bis zum Ergebnis.",
      },
      {
        t: "Jeden Monat gemessen",
        d: "Jeden Monat zeigt eine Seite, was sich geändert hat, welche Zahlen sich bewegt haben und was als Nächstes kommt.",
      },
      {
        t: "Anbieterunabhängig",
        d: "Wir wählen und integrieren für jede Aufgabe den besten Anbieter und ersetzen ihn, sobald es einen besseren gibt.",
      },
      {
        t: "Ihre Daten unter EU-Recht",
        d: "Daten bleiben in der EU. Nichts wird ohne Ihre Freigabe in Ihrem Namen versendet.",
      },
    ],
  },
  hubs: {
    eyebrow: "Ihre Branche",
    title: "Gemacht für Ihre Branche und Ihr Land.",
    sub: "Fristen, Förderungen, Ausschreibungen und Lösungen für Ihr Gewerk, an einem Ort.",
  },
  band: {
    title: "Finden Sie heraus, wo Ihr Unternehmen heute steht.",
    sub: "Kostenlos, in zwei Minuten, unverbindlich.",
    cta: "Mein Unternehmen prüfen",
  },
  nav: {
    services: "Leistungen",
    about: "Über uns",
    check: "Kostenloser Unternehmens-Check",
    all: "Alle Leistungen",
    journey: "Der Weg, L0–L5",
    single: "Einzelne Leistungen",
  },
  page: {
    title: "Unsere Leistungen",
    sub: "Jede Leistung hat ihren Platz auf dem Weg von L0 bis L5. Wählen Sie den ganzen Weg, eine Stufe oder eine einzelne Leistung.",
    single: "Einzelne Leistungen",
    singleSub: "Jede Leistung ist einzeln bestellbar und zählt für Ihre Stufe. Nicht dabei? Wir bauen eine individuelle Lösung.",
    custom: "Individuelle Lösung anfragen",
  },
  single: [
    {
      name: "Individuelle Lösung",
      d: "Ein Problem, das nicht in der Liste steht, diagnostiziert und zum Festpreis gelöst.",
      lv: "L0–L5",
      to: "transformation#custom",
    },
    {
      name: "KI-Beratung und Diagnose",
      d: "Ein klares Bild, wo KI Ihrem Unternehmen hilft, mit einem Plan.",
      lv: "L0–L5",
      to: "consulting",
    },
    {
      name: "Kundengewinnung",
      d: "Zuerst unbeantwortete Angebote und inaktive Kunden, dann neue Käufer und Termine in Ihrem Kalender.",
      lv: "L1",
      to: "#find-buyers",
    },
    {
      name: "Angebotsnachverfolgung",
      d: "Jedes offene Angebot nachverfolgt, bis es gewonnen, verloren oder geschlossen ist.",
      lv: "L1",
      to: "market/followup-agent",
    },
    {
      name: "Angebote aus technischen Zeichnungen",
      d: "Zeichnungen gelesen und kalkuliert, das Angebot bereit zur Freigabe.",
      lv: "L1",
      to: "market/drawing-quote",
    },
    {
      name: "Förderanträge",
      d: "Zuschüsse und Förderungen, die Ihnen zustehen, vorbereitet und eingereicht.",
      lv: "L1",
      to: "market/incentive-docs",
    },
    {
      name: "Arbeitsberichte und Dokumentation",
      d: "Jeder Auftrag am selben Tag dokumentiert und abgerechnet.",
      lv: "L1",
      to: "market/field-reports",
    },
    {
      name: "Compliance und Unterlagen",
      d: "Nachweise, Vorschriften und Fristen immer aktuell.",
      lv: "L1",
      to: "market/compliance-pack",
    },
    {
      name: "Technology Scouting",
      d: "Neue Technologie monatlich geprüft; eingeführt nur, wenn sie sich lohnt.",
      lv: "L3–L4",
      to: "technology-scouting",
    },
    {
      name: "Marktplatz und öffentliche Ausschreibungen",
      d: "Aktuelle Nachfrage, Angebote und Ausschreibungen, passend zu Ihrem Unternehmen.",
      lv: "L5",
      to: "marketplace",
    },
    {
      name: "Die Persona Ihres Unternehmens",
      d: "Der digitale Zwilling Ihres Unternehmens: Er arbeitet und verhandelt innerhalb Ihrer Grenzen.",
      lv: "L5",
      to: "persona",
    },
  ],
};

const fa: HomeCopy = {
  hero: {
    kicker: "تحول هوش مصنوعی برای شرکت‌های B2B، گام‌به‌گام",
    title: ["از نخستین بررسی", "تا شرکتی که روی پای خودش می‌ایستد."],
    lead: "شش سطح، یک نخ پیوند. نشان می‌دهیم شرکت شما امروز کجاست، در هر سطح چه تغییری می‌کند و به کجا می‌تواند برسد. با کل مسیر شروع کنید یا با یک گام.",
  },
  journey: {
    eyebrow: "مسیر، از L0 تا L5",
    title: "شرکت شما با ما از کجا شروع می‌کند و به کجا می‌رسد.",
    sub: "هر سطح سهم بیشتری از کار شرکت را خودکار می‌کند. پرسونای شرکت شما همه‌ی سطح‌ها را به هم وصل می‌کند: در هر گام یاد می‌گیرد، پس گام بعدی سریع‌تر آغاز می‌شود.",
    spine: "پرسونا · نخ پیوند همه‌ی سطح‌ها",
    automated: "خودکار",
    role: "نقش شما",
    helps: "خدمات این سطح",
    persona: "پرسونا",
    recommended: "پیشنهاد ما",
    free: "رایگان",
    start: "نقطه‌ی شروع",
    soon: "به‌زودی",
    levels: [
      {
        reach: "شرکت شما شناخته می‌شود: ۱۲ فرایند اصلی نمره‌دهی و سه اولویت نخست تعیین می‌شود.",
        value: "وضوح",
        persona: "پرونده‌ی شرکت شما ساخته می‌شود.",
        services: [
          {
            name: "بررسی رایگان شرکت",
            to: "checkup",
          },
          {
            name: "پرونده‌ی رایگان شرکت",
            to: "persona/start",
          },
          {
            name: "تشخیص و نقشه‌ی راه هوش مصنوعی",
            to: "consulting",
          },
        ],
      },
      {
        reach: "یک یا دو فرایند عدد بهتری می‌دهند؛ مثلاً ارسال پیش‌فاکتور ظرف یک ساعت.",
        value: "درآمد بیشتر یا هزینه‌ی کمتر",
        persona: "یاد می‌گیرد آن فرایند در شرکت شما چگونه کار می‌کند.",
        services: [
          {
            name: "مشتری‌یابی",
            to: "#find-buyers",
            start: true,
          },
          {
            name: "پیش‌فاکتور در چند دقیقه",
            to: "market/quote-agent",
          },
          {
            name: "پیش‌فاکتور از روی نقشه‌ی فنی",
            to: "market/drawing-quote",
          },
          {
            name: "پیگیری پیش‌فاکتورها",
            to: "market/followup-agent",
          },
          {
            name: "گزارش کار و مستندسازی",
            to: "market/field-reports",
          },
          {
            name: "درخواست مشوق‌ها",
            to: "market/incentive-docs",
          },
          {
            name: "بسته‌ی انطباق",
            to: "market/compliance-pack",
          },
        ],
      },
      {
        reach: "یک حوزه‌ی کامل از ابتدا تا انتها کار می‌کند و همه‌ی داده‌ها در یک جاست.",
        value: "درآمد بیشتر",
        persona: "همه‌ی داده‌های شرکت را در یک جا نگه می‌دارد.",
        services: [
          {
            name: "حوزه‌ی فروش، کامل",
            to: "transformation#path",
          },
          {
            name: "حوزه‌ی خدمات، کامل",
            to: "transformation#path",
          },
          {
            name: "حوزه‌ی مالی، کامل",
            to: "transformation#path",
          },
          {
            name: "حوزه‌ی انطباق، کامل",
            to: "transformation#path",
          },
        ],
      },
      {
        reach: "کل شرکت زیر نظر: حوزه‌های به‌هم‌پیوسته و داشبوردی با پیش‌بینی.",
        value: "سود بیشتر",
        persona: "فروش، عملیات و مالی را به هم وصل می‌کند.",
        services: [
          {
            name: "پیوند حوزه‌ها",
            to: "transformation#path",
          },
          {
            name: "داشبورد مدیریتی با پیش‌بینی",
            to: "transformation#path",
          },
          {
            name: "گزارش مدیریتی ماهانه",
            to: "transformation#path",
          },
          {
            name: "برنامه‌ریزی تیم",
            to: "transformation#path",
            soon: true,
          },
          {
            name: "رصد فناوری",
            to: "technology-scouting",
          },
          {
            name: "نقشه‌ی تحول ۱۲ماهه",
            to: "transformation#path",
          },
        ],
      },
      {
        reach: "کار روزانه می‌چرخد. شما فقط استثناها و تصمیم‌ها را می‌بینید.",
        value: "شرکتی که بدون شما می‌چرخد",
        persona: "کارهای روزمره‌ی شرکت را اداره می‌کند.",
        services: [
          {
            name: "اداره‌ی عملیات، با یک مسئول ثابت",
            to: "transformation#path",
          },
          {
            name: "رصد مستمر فناوری",
            to: "technology-scouting",
          },
        ],
      },
      {
        reach: "شرکت شما در بیرون نماینده‌ی خودش است: با خریداران، تأمین‌کنندگان و ایجنت‌های هوش مصنوعی آن‌ها معامله می‌کند.",
        value: "درآمد تازه",
        persona: "شرکت شما را در چارچوبی که تعیین می‌کنید نمایندگی می‌کند.",
        services: [
          {
            name: "پرسونای عمومی",
            to: "persona",
          },
          {
            name: "بازارگاه و مناقصه‌های عمومی",
            to: "marketplace",
          },
          {
            name: "بازارگاه پرسونا",
            to: "persona/marketplace",
          },
          {
            name: "کاتالوگ ایجنت برای خریداران هوش مصنوعی",
            to: "persona",
          },
          {
            name: "اتاق‌های امن فروش",
            to: "persona",
          },
        ],
      },
    ],
    end: "در هر سطحی می‌توانید توقف کنید. هر سطح به‌تنهایی کامل است و زمینه‌ی سطح بعد را می‌سازد.",
    cta: "سطح خود را پیدا کنید: بررسی رایگان",
    processes: "فرایندها",
    data: "داده",
    value: "ارزش",
    modes: "در همه‌ی سطح‌ها: مشاوره‌ی هوش مصنوعی · راه‌حل اختصاصی · هاب صنعت شما",
  },
  ways: {
    eyebrow: "سه راه همکاری با ما",
    title: "کل مسیر، یک سطح، یا یک خدمت.",
    sub: "هر کدام را انتخاب کنید، در همین مسیر قرار می‌گیرد و بر پایه‌ی گام‌های قبلی ساخته می‌شود.",
    items: [
      {
        k: "کل مسیر",
        t: "تحول هوش مصنوعی",
        d: "از L0 تا سطحی که انتخاب می‌کنید: تشخیص، نقشه‌ی راه و اجرا، حوزه‌به‌حوزه.",
        cta: "برنامه‌ی تحول را ببینید",
        to: "transformation",
      },
      {
        k: "یک سطح",
        t: "سطح‌به‌سطح",
        d: "ابتدا به سطح بعدی برسید و سپس درباره‌ی سطح پس از آن تصمیم بگیرید. بیشتر شرکت‌ها از L1 شروع می‌کنند.",
        cta: "سطح خود را پیدا کنید",
        to: "checkup",
      },
      {
        k: "یک خدمت",
        t: "یک خدمت جداگانه",
        d: "یک خدمت را به‌تنهایی سفارش دهید، مثلاً مشتری‌یابی. همین هم در سطح شما به حساب می‌آید.",
        cta: "مرور خدمات",
        to: "services#single",
      },
    ],
  },
  how: {
    eyebrow: "شیوه‌ی کار ما",
    title: "یک شریک، پاسخگوی نتیجه.",
    items: [
      {
        t: "یک شریک پاسخگو",
        d: "یک مسئول ثابت به زبان شما، از نخستین گفتگو تا نتیجه.",
      },
      {
        t: "سنجش در هر ماه",
        d: "هر ماه یک صفحه نشان می‌دهد چه تغییر کرد، کدام عددها جابه‌جا شدند و گام بعدی چیست.",
      },
      {
        t: "مستقل از فروشندگان",
        d: "برای هر کار بهترین تأمین‌کننده را انتخاب و یکپارچه می‌کنیم و هر زمان گزینه‌ی بهتری بیاید، جایگزین می‌کنیم.",
      },
      {
        t: "داده‌ها تحت قانون اروپا",
        d: "داده‌ها در اتحادیه‌ی اروپا می‌مانند. هیچ پیامی بدون تأیید شما از طرف شما ارسال نمی‌شود.",
      },
    ],
  },
  hubs: {
    eyebrow: "صنعت شما",
    title: "ساخته‌شده برای صنعت و کشور شما.",
    sub: "مهلت‌ها، مشوق‌ها، مناقصه‌ها و راه‌حل‌های صنف شما، در یک جا.",
  },
  band: {
    title: "ببینید شرکت شما امروز کجا ایستاده است.",
    sub: "رایگان، در دو دقیقه، بدون تعهد.",
    cta: "بررسی شرکت من",
  },
  nav: {
    services: "خدمات",
    about: "درباره‌ی ما",
    check: "بررسی رایگان",
    all: "همه‌ی خدمات",
    journey: "مسیر L0 تا L5",
    single: "خدمات جداگانه",
  },
  page: {
    title: "خدمات ما",
    sub: "هر خدمت جایی روی مسیر L0 تا L5 دارد. کل مسیر، یک سطح، یا یک خدمت را انتخاب کنید.",
    single: "خدمات جداگانه",
    singleSub: "هر خدمت را می‌توان جداگانه سفارش داد و در سطح شما به حساب می‌آید. در فهرست نیست؟ راه‌حل اختصاصی می‌سازیم.",
    custom: "درخواست راه‌حل اختصاصی",
  },
  single: [
    {
      name: "راه‌حل اختصاصی",
      d: "مسئله‌ای که در فهرست ما نیست، با قیمت ثابت تشخیص داده و حل می‌شود.",
      lv: "L0–L5",
      to: "transformation#custom",
    },
    {
      name: "مشاوره و تشخیص هوش مصنوعی",
      d: "تصویری روشن از جایی که هوش مصنوعی به شرکت شما کمک می‌کند، همراه با برنامه.",
      lv: "L0–L5",
      to: "consulting",
    },
    {
      name: "مشتری‌یابی",
      d: "اول پیش‌فاکتورهای بی‌پاسخ و مشتریان غیرفعال، سپس خریداران تازه و جلسه در تقویم شما.",
      lv: "L1",
      to: "#find-buyers",
    },
    {
      name: "پیگیری پیش‌فاکتورها",
      d: "هر پیش‌فاکتور باز تا برنده‌شدن، باختن یا بسته‌شدن پیگیری می‌شود.",
      lv: "L1",
      to: "market/followup-agent",
    },
    {
      name: "پیش‌فاکتور از روی نقشه‌ی فنی",
      d: "نقشه خوانده و قیمت‌گذاری می‌شود و پیش‌فاکتور برای تأیید شما آماده است.",
      lv: "L1",
      to: "market/drawing-quote",
    },
    {
      name: "درخواست مشوق‌ها",
      d: "کمک‌ها و مشوق‌هایی که شامل شما می‌شود، آماده و ثبت می‌شود.",
      lv: "L1",
      to: "market/incentive-docs",
    },
    {
      name: "گزارش کار و مستندسازی",
      d: "هر کار همان روز مستند و فاکتور می‌شود.",
      lv: "L1",
      to: "market/field-reports",
    },
    {
      name: "انطباق و مدارک",
      d: "گواهی‌ها، مقررات و مهلت‌ها همیشه به‌روز.",
      lv: "L1",
      to: "market/compliance-pack",
    },
    {
      name: "رصد فناوری",
      d: "فناوری‌های تازه هر ماه بررسی می‌شوند و فقط وقتی به‌صرفه‌اند به کار گرفته می‌شوند.",
      lv: "L3–L4",
      to: "technology-scouting",
    },
    {
      name: "بازارگاه و مناقصه‌های عمومی",
      d: "تقاضا، عرضه و مناقصه‌های زنده، متناسب با شرکت شما.",
      lv: "L5",
      to: "marketplace",
    },
    {
      name: "پرسونای شرکت شما",
      d: "همزاد دیجیتال شرکت شما: در چارچوب تعیین‌شده کار و معامله می‌کند.",
      lv: "L5",
      to: "persona",
    },
  ],
};

const ALL: Record<string, HomeCopy> = { en, it, de, fa };

export function homeCopy(locale: string): HomeCopy {
  const lang = isLocale(locale) ? LOCALES[locale].lang : locale.slice(0, 2);
  return ALL[lang] ?? en;
}
