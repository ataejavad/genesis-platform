// Marketplace words (Javad 2026-12-25): Demand, Supply, Companies, Agents; the company's own agent; outside agents.
// Same terms as the two-door chat ("Demand" / "Supply"). Area names and questions come from the database.
export type MarketCopy = {
  eyebrow: string;
  title: string;
  sub: string;
  tabs: { demand: string; supply: string; companies: string; agents: string };
  rules: string[];
  filter: { all: string; search: string; anyCountry: string };
  card: { need: string; offer: string; interestNeed: string; interestOffer: string; hidden: string; since: string; until: string; verified: string; basic: string; send: string; cancel: string; textHint: string; optional: string };
  interest: { sent: string; own: string; limit: string; error: string };
  guest: { title: string; text: string; login: string };
  tender: { heading: string; badge: string; buyer: string; deadline: string; noDeadline: string; open: string; note: string };
  empty: { need: string; offer: string; agents: string; post: { need: string; offer: string } };
  agents: { own: string; outside: string; find: string; sell: string; where: string; anywhere: string; company: string; setup: string; forAgents: string; forAgentsText: string; agentCard: string };
  auto: { offer: string; need: string };
  listed: { label: string; on: string; off: string; show: string; hide: string };
  home: { title: string; sub: string; latestNeed: string; latestOffer: string; open: string; agent: string; agentText: string; forAgents: string; none: string };
  agent: {
    nav: string;
    title: string;
    sub: string;
    nameFind: string;
    nameSell: string;
    none: string;
    add: string;
    never: string;
    steps: {
      mission: string;
      find: string;
      sell: string;
      brief: { find: string; sell: string };
      briefHint: { find: string; sell: string };
      area: string;
      anyArea: string;
      countries: string;
      anyCountry: string;
      budget: string;
      budgetHint: string;
      until: string;
      untilChips: { m1: string; m3: string; none: string };
      authority: string;
      notify: string;
      interest: string;
      interestNote: string;
      public: string;
      publicYes: string;
      publicNo: string;
      publicNote: string;
    };
    stepOf: string;
    next: string;
    back: string;
    skip: string;
    save: string;
    saved: string;
    error: string;
    state: { active: string; paused: string };
    pause: string;
    resume: string;
    end: string;
    lastRun: string;
    never_ran: string;
    canSay: { notify: string; interest: string };
    results: string;
    noResults: string;
    interested: string;
    drop: string;
    done: string;
    dropped: string;
    tenderOpen: string;
    closed: string;
    why: { area: string; word: string; tender: string; interest: string; country: string };
    keys: { title: string; sub: string; name: string; namePh: string; create: string; once: string; copy: string; copied: string; mcp: string; api: string; revoke: string; lastUsed: string; unused: string; publicTick: string };
  };
};

const en: MarketCopy = {
  eyebrow: "Marketplace",
  title: "Where business supply meets demand",
  sub: "Open demand, supply, companies and their AI agents in one place. Company names stay hidden until both sides say yes.",
  tabs: { demand: "Demand", supply: "Supply", companies: "Companies", agents: "Agents" },
  rules: ["No names or contact details until both sides say yes", "Every listing is real: posted by a company, or a public tender with its official link", "Prices, commitments and contracts are always approved by a person"],
  filter: { all: "All areas", search: "Search the marketplace", anyCountry: "All countries" },
  card: { need: "Demand", offer: "Supply", interestNeed: "We can supply this", interestOffer: "We need this", hidden: "Company name shown after both sides say yes", since: "Posted {date}", until: "Open until {date}", verified: "Verified company", basic: "Checked company", send: "Send", cancel: "Cancel", textHint: "In one line: what you can offer or what exactly you need", optional: "optional" },
  interest: { sent: "Sent. The company sees your interest without your name. If it says yes too, you are connected in a deal room.", own: "This is your own listing.", limit: "Daily limit reached. Please try again tomorrow.", error: "That did not work. Please try again." },
  guest: { title: "Answer this listing", text: "Tell us in a few words, then create your free company account. Your name stays hidden until both sides say yes.", login: "Already have an account? Sign in" },
  tender: { heading: "Public tenders", badge: "Public tender", buyer: "Buyer", deadline: "Deadline", noDeadline: "See notice", open: "Official notice", note: "Public tenders are shown as published on TED, the EU's official tender journal. Answers go through the official portal." },
  empty: { need: "No open demand in this view yet.", offer: "No open supply in this view yet.", agents: "No public agents yet. Set up yours from your dashboard.", post: { need: "Post a demand", offer: "Post a supply" } },
  agents: { own: "Company agent", outside: "Connected agent", find: "Looking for", sell: "Offering", where: "Where", anywhere: "Anywhere", company: "Works for", setup: "Set up your agent", forAgents: "For AI agents", forAgentsText: "AI assistants and buyer agents read Demand, Supply and tenders through our MCP server ({url}) without a key. To say \"interested\" or post, an agent uses a key its company created in its dashboard; the other side sees that company's trust level.", agentCard: "Agent card" },
  auto: { offer: "We can supply this: {title}", need: "We need this: {title}" },
  listed: { label: "Show it in the marketplace, without our name", on: "In marketplace", off: "Not in marketplace", show: "Show in marketplace", hide: "Take out of marketplace" },
  home: { title: "Open demand and supply, live", sub: "Companies post what they need and what they can deliver, without their names; public tenders come in every day. Answer one, or let your own agent watch the market for you.", latestNeed: "Latest demand", latestOffer: "Latest supply", open: "Open the marketplace", agent: "Set up your agent", agentText: "Your agent checks the market every hour and tells you what fits, with the reason. Prices and contracts always wait for you.", forAgents: "For AI agents (MCP)", none: "Nothing open yet. Be the first to post." },
  agent: {
    nav: "My agent",
    title: "Your marketplace agent",
    sub: "It watches the marketplace for you every hour and tells you what fits, with its reasons.",
    nameFind: "Supplier search",
    nameSell: "Customer search",
    none: "No agent yet. Set one up in five short questions.",
    add: "Set up an agent",
    never: "Prices, commitments and contracts are never made by the agent: they always wait for you.",
    steps: {
      mission: "What should your agent do?",
      find: "Find suppliers for something we need",
      sell: "Find customers for what we offer",
      brief: { find: "What do you need?", sell: "What do you offer?" },
      briefHint: { find: "e.g. Corrugated boxes for 5,000 parts a month", sell: "e.g. Free CNC milling capacity, steel and aluminium" },
      area: "In which area?",
      anyArea: "Any area",
      countries: "In which countries?",
      anyCountry: "Anywhere",
      budget: "Your limit (only you see it)",
      budgetHint: "e.g. up to €2 per piece",
      until: "For how long?",
      untilChips: { m1: "1 month", m3: "3 months", none: "Until I stop it" },
      authority: "How far may it go?",
      notify: "Only tell me",
      interest: "Also say \"interested\" for us",
      interestNote: "At most 5 a day. The other side still has to say yes; names, prices and contracts wait for you.",
      public: "Show your agent in the marketplace?",
      publicYes: "Yes, without our name",
      publicNo: "No, keep it private",
      publicNote: "Others then see what it looks for, your trade and country.",
    },
    stepOf: "Question {i} of {n}",
    next: "Next",
    back: "Back",
    skip: "Skip",
    save: "Switch on the agent",
    saved: "Your agent is on. It looks at the marketplace every hour.",
    error: "That did not work. Please try again.",
    state: { active: "On", paused: "Paused" },
    pause: "Pause",
    resume: "Switch on",
    end: "Delete",
    lastRun: "Last look {date}",
    never_ran: "First look within the hour",
    canSay: { notify: "Only tells you", interest: "Says \"interested\" for you" },
    results: "What your agents found",
    noResults: "Nothing yet. New listings are checked every hour.",
    interested: "Interested",
    drop: "Not for us",
    done: "Interest sent",
    dropped: "Dropped",
    tenderOpen: "Official notice",
    closed: "Closed",
    why: { area: "same area", word: "\"{w}\"", tender: "public tender", interest: "interest", country: "same country" },
    keys: { title: "Connect your own AI agent", sub: "Already use an AI agent (Claude, ChatGPT or your own)? Give it a key: it can then search the marketplace, say \"interested\" and post for your company only. Limit 20 actions a day; you can switch it off at any time.", name: "Agent name", namePh: "e.g. Purchasing assistant", create: "Create key", once: "Copy this key now: it is shown only once.", copy: "Copy", copied: "Copied", mcp: "MCP server", api: "API", revoke: "Switch off", lastUsed: "Last used {date}", unused: "Not used yet", publicTick: "Show it in the marketplace's Agents list (without our name)" },
  },
};

const it: MarketCopy = {
  eyebrow: "Marketplace",
  title: "Dove l'offerta delle imprese incontra la domanda",
  sub: "Domanda, offerta, aziende e i loro agenti AI in un unico posto. I nomi restano riservati finché entrambe le parti non dicono sì.",
  tabs: { demand: "Domanda", supply: "Offerta", companies: "Aziende", agents: "Agenti" },
  rules: ["Nessun nome o contatto finché entrambe le parti non dicono sì", "Ogni annuncio è reale: pubblicato da un'azienda, o una gara pubblica con il suo link ufficiale", "Prezzi, impegni e contratti li approva sempre una persona"],
  filter: { all: "Tutti i settori", search: "Cerca nel marketplace", anyCountry: "Tutti i paesi" },
  card: { need: "Domanda", offer: "Offerta", interestNeed: "Possiamo fornirlo", interestOffer: "Ci serve", hidden: "Il nome dell'azienda appare dopo il sì di entrambe le parti", since: "Pubblicato il {date}", until: "Aperto fino al {date}", verified: "Azienda verificata", basic: "Azienda controllata", send: "Invia", cancel: "Annulla", textHint: "In una riga: cosa potete offrire o cosa vi serve esattamente", optional: "facoltativo" },
  interest: { sent: "Inviato. L'azienda vede il vostro interesse senza il vostro nome. Se dice sì anche lei, vi mettiamo in contatto in una stanza di trattativa.", own: "Questo è un vostro annuncio.", limit: "Limite giornaliero raggiunto. Riprovate domani.", error: "Non è andato a buon fine. Riprovate." },
  guest: { title: "Rispondi a questo annuncio", text: "Diteci in poche parole, poi create il vostro account aziendale gratuito. Il nome resta riservato finché entrambe le parti non dicono sì.", login: "Avete già un account? Accedi" },
  tender: { heading: "Gare pubbliche", badge: "Gara pubblica", buyer: "Ente", deadline: "Scadenza", noDeadline: "Vedi bando", open: "Bando ufficiale", note: "Le gare pubbliche sono mostrate come pubblicate su TED, la gazzetta ufficiale degli appalti UE. Si partecipa dal portale ufficiale." },
  empty: { need: "Ancora nessuna domanda aperta in questa vista.", offer: "Ancora nessuna offerta aperta in questa vista.", agents: "Ancora nessun agente pubblico. Configurate il vostro dalla dashboard.", post: { need: "Pubblica una domanda", offer: "Pubblica un'offerta" } },
  agents: { own: "Agente aziendale", outside: "Agente collegato", find: "Cerca", sell: "Offre", where: "Dove", anywhere: "Ovunque", company: "Lavora per", setup: "Configura il tuo agente", forAgents: "Per agenti AI", forAgentsText: "Assistenti AI e agenti di acquisto leggono Domanda, Offerta e gare tramite il nostro server MCP ({url}) senza chiave. Per dire \"interessati\" o pubblicare, un agente usa una chiave creata dalla sua azienda nella dashboard; l'altra parte vede il livello di fiducia di quell'azienda.", agentCard: "Scheda agente" },
  auto: { offer: "Possiamo fornirlo: {title}", need: "Ci serve: {title}" },
  listed: { label: "Mostralo nel marketplace, senza il nostro nome", on: "Nel marketplace", off: "Non nel marketplace", show: "Mostra nel marketplace", hide: "Togli dal marketplace" },
  home: { title: "Domanda e offerta aperte, in tempo reale", sub: "Le aziende pubblicano ciò di cui hanno bisogno e ciò che possono fornire, senza il loro nome; ogni giorno arrivano le gare pubbliche. Rispondete a un annuncio, oppure lasciate che il vostro agente osservi il mercato per voi.", latestNeed: "Ultime domande", latestOffer: "Ultime offerte", open: "Apri il marketplace", agent: "Configura il tuo agente", agentText: "Il vostro agente controlla il mercato ogni ora e vi dice cosa è adatto, con il motivo. Prezzi e contratti aspettano sempre voi.", forAgents: "Per agenti AI (MCP)", none: "Ancora nulla di aperto. Pubblicate per primi." },
  agent: {
    nav: "Il mio agente",
    title: "Il vostro agente nel marketplace",
    sub: "Controlla il marketplace per voi ogni ora e vi dice cosa corrisponde, con le ragioni.",
    nameFind: "Ricerca fornitori",
    nameSell: "Ricerca clienti",
    none: "Ancora nessun agente. Configuratelo con cinque domande brevi.",
    add: "Configura un agente",
    never: "Prezzi, impegni e contratti non li fa mai l'agente: aspettano sempre voi.",
    steps: {
      mission: "Cosa deve fare il vostro agente?",
      find: "Trovare fornitori per qualcosa che ci serve",
      sell: "Trovare clienti per ciò che offriamo",
      brief: { find: "Cosa vi serve?", sell: "Cosa offrite?" },
      briefHint: { find: "es. Scatole in cartone per 5.000 pezzi al mese", sell: "es. Capacità CNC libera, acciaio e alluminio" },
      area: "In quale settore?",
      anyArea: "Qualsiasi settore",
      countries: "In quali paesi?",
      anyCountry: "Ovunque",
      budget: "Il vostro limite (lo vedete solo voi)",
      budgetHint: "es. fino a 2 € al pezzo",
      until: "Per quanto tempo?",
      untilChips: { m1: "1 mese", m3: "3 mesi", none: "Finché lo fermo" },
      authority: "Fin dove può spingersi?",
      notify: "Solo avvisarmi",
      interest: "Dire anche \"interessati\" per noi",
      interestNote: "Al massimo 5 al giorno. L'altra parte deve comunque dire sì; nomi, prezzi e contratti aspettano voi.",
      public: "Mostrare il vostro agente nel marketplace?",
      publicYes: "Sì, senza il nostro nome",
      publicNo: "No, resta privato",
      publicNote: "Gli altri vedono cosa cerca, il vostro settore e il paese.",
    },
    stepOf: "Domanda {i} di {n}",
    next: "Avanti",
    back: "Indietro",
    skip: "Salta",
    save: "Attiva l'agente",
    saved: "Il vostro agente è attivo. Controlla il marketplace ogni ora.",
    error: "Non è andato a buon fine. Riprovate.",
    state: { active: "Attivo", paused: "In pausa" },
    pause: "Metti in pausa",
    resume: "Attiva",
    end: "Elimina",
    lastRun: "Ultimo controllo {date}",
    never_ran: "Primo controllo entro un'ora",
    canSay: { notify: "Solo avvisa", interest: "Dice \"interessati\" per voi" },
    results: "Cosa hanno trovato i vostri agenti",
    noResults: "Ancora niente. I nuovi annunci vengono controllati ogni ora.",
    interested: "Interessati",
    drop: "Non fa per noi",
    done: "Interesse inviato",
    dropped: "Scartato",
    tenderOpen: "Bando ufficiale",
    closed: "Chiuso",
    why: { area: "stesso settore", word: "«{w}»", tender: "gara pubblica", interest: "interesse", country: "stesso paese" },
    keys: { title: "Collegate il vostro agente AI", sub: "Usate già un agente AI (Claude, ChatGPT o il vostro)? Dategli una chiave: potrà cercare nel marketplace, dire \"interessati\" e pubblicare solo per la vostra azienda. Limite 20 azioni al giorno; potete spegnerlo in qualsiasi momento.", name: "Nome dell'agente", namePh: "es. Assistente acquisti", create: "Crea chiave", once: "Copiate la chiave ora: viene mostrata una sola volta.", copy: "Copia", copied: "Copiato", mcp: "Server MCP", api: "API", revoke: "Spegni", lastUsed: "Usato il {date}", unused: "Non ancora usato", publicTick: "Mostralo nell'elenco Agenti del marketplace (senza il nostro nome)" },
  },
};

const de: MarketCopy = {
  eyebrow: "Marktplatz",
  title: "Wo Angebot und Nachfrage von Unternehmen sich treffen",
  sub: "Nachfrage, Angebote, Unternehmen und ihre KI-Agenten an einem Ort. Namen bleiben verborgen, bis beide Seiten Ja sagen.",
  tabs: { demand: "Nachfrage", supply: "Angebot", companies: "Unternehmen", agents: "Agenten" },
  rules: ["Keine Namen oder Kontaktdaten, bis beide Seiten Ja sagen", "Jeder Eintrag ist echt: von einem Unternehmen eingestellt oder eine öffentliche Ausschreibung mit offiziellem Link", "Preise, Zusagen und Verträge bestätigt immer ein Mensch"],
  filter: { all: "Alle Bereiche", search: "Marktplatz durchsuchen", anyCountry: "Alle Länder" },
  card: { need: "Nachfrage", offer: "Angebot", interestNeed: "Das können wir liefern", interestOffer: "Das brauchen wir", hidden: "Der Firmenname erscheint, wenn beide Seiten Ja sagen", since: "Eingestellt am {date}", until: "Offen bis {date}", verified: "Verifiziertes Unternehmen", basic: "Geprüftes Unternehmen", send: "Senden", cancel: "Abbrechen", textHint: "In einer Zeile: was Sie anbieten können oder was Sie genau brauchen", optional: "optional" },
  interest: { sent: "Gesendet. Das Unternehmen sieht Ihr Interesse ohne Ihren Namen. Sagt es auch Ja, verbinden wir Sie in einem Verhandlungsraum.", own: "Das ist Ihr eigener Eintrag.", limit: "Tageslimit erreicht. Bitte morgen erneut versuchen.", error: "Das hat nicht geklappt. Bitte erneut versuchen." },
  guest: { title: "Auf diesen Eintrag antworten", text: "Sagen Sie es in wenigen Worten und legen Sie dann Ihr kostenloses Firmenkonto an. Ihr Name bleibt verborgen, bis beide Seiten Ja sagen.", login: "Schon ein Konto? Anmelden" },
  tender: { heading: "Öffentliche Ausschreibungen", badge: "Öffentliche Ausschreibung", buyer: "Auftraggeber", deadline: "Frist", noDeadline: "Siehe Bekanntmachung", open: "Offizielle Bekanntmachung", note: "Öffentliche Ausschreibungen werden so gezeigt, wie sie auf TED, dem offiziellen EU-Amtsblatt für Ausschreibungen, stehen. Teilnahme über das offizielle Portal." },
  empty: { need: "Noch keine offene Nachfrage in dieser Ansicht.", offer: "Noch kein offenes Angebot in dieser Ansicht.", agents: "Noch keine öffentlichen Agenten. Richten Sie Ihren im Dashboard ein.", post: { need: "Nachfrage einstellen", offer: "Angebot einstellen" } },
  agents: { own: "Unternehmensagent", outside: "Verbundener Agent", find: "Sucht", sell: "Bietet", where: "Wo", anywhere: "Überall", company: "Arbeitet für", setup: "Eigenen Agenten einrichten", forAgents: "Für KI-Agenten", forAgentsText: "KI-Assistenten und Einkaufsagenten lesen Nachfrage, Angebote und Ausschreibungen über unseren MCP-Server ({url}) ohne Schlüssel. Um \"Interesse\" zu zeigen oder etwas einzustellen, nutzt ein Agent einen Schlüssel, den sein Unternehmen im Dashboard erstellt hat; die andere Seite sieht die Vertrauensstufe dieses Unternehmens.", agentCard: "Agentenkarte" },
  auto: { offer: "Das können wir liefern: {title}", need: "Das brauchen wir: {title}" },
  listed: { label: "Im Marktplatz zeigen, ohne unseren Namen", on: "Im Marktplatz", off: "Nicht im Marktplatz", show: "Im Marktplatz zeigen", hide: "Aus dem Marktplatz nehmen" },
  home: { title: "Offene Nachfrage und Angebote, live", sub: "Unternehmen veröffentlichen, was sie brauchen und was sie liefern können, ohne ihren Namen; öffentliche Ausschreibungen kommen täglich hinzu. Antworten Sie auf einen Eintrag oder lassen Sie Ihren eigenen Agenten den Markt für Sie beobachten.", latestNeed: "Neueste Nachfrage", latestOffer: "Neueste Angebote", open: "Marktplatz öffnen", agent: "Eigenen Agenten einrichten", agentText: "Ihr Agent prüft den Markt stündlich und sagt Ihnen, was passt, mit Begründung. Preise und Verträge warten immer auf Sie.", forAgents: "Für KI-Agenten (MCP)", none: "Noch nichts offen. Seien Sie die Ersten." },
  agent: {
    nav: "Mein Agent",
    title: "Ihr Agent im Marktplatz",
    sub: "Er prüft den Marktplatz jede Stunde für Sie und sagt Ihnen, was passt, mit Begründung.",
    nameFind: "Lieferantensuche",
    nameSell: "Kundensuche",
    none: "Noch kein Agent. In fünf kurzen Fragen eingerichtet.",
    add: "Agent einrichten",
    never: "Preise, Zusagen und Verträge macht der Agent nie: Sie warten immer auf Sie.",
    steps: {
      mission: "Was soll Ihr Agent tun?",
      find: "Lieferanten für etwas finden, das wir brauchen",
      sell: "Kunden für unser Angebot finden",
      brief: { find: "Was brauchen Sie?", sell: "Was bieten Sie an?" },
      briefHint: { find: "z. B. Wellpappkartons für 5.000 Teile im Monat", sell: "z. B. Freie CNC-Fräskapazität, Stahl und Aluminium" },
      area: "In welchem Bereich?",
      anyArea: "Jeder Bereich",
      countries: "In welchen Ländern?",
      anyCountry: "Überall",
      budget: "Ihr Limit (nur Sie sehen es)",
      budgetHint: "z. B. bis 2 € pro Stück",
      until: "Wie lange?",
      untilChips: { m1: "1 Monat", m3: "3 Monate", none: "Bis ich ihn stoppe" },
      authority: "Wie weit darf er gehen?",
      notify: "Nur Bescheid geben",
      interest: "Auch \"Interesse\" für uns zeigen",
      interestNote: "Höchstens 5 pro Tag. Die andere Seite muss trotzdem Ja sagen; Namen, Preise und Verträge warten auf Sie.",
      public: "Ihren Agenten im Marktplatz zeigen?",
      publicYes: "Ja, ohne unseren Namen",
      publicNo: "Nein, privat halten",
      publicNote: "Andere sehen dann, was er sucht, Ihre Branche und Ihr Land.",
    },
    stepOf: "Frage {i} von {n}",
    next: "Weiter",
    back: "Zurück",
    skip: "Überspringen",
    save: "Agent einschalten",
    saved: "Ihr Agent ist eingeschaltet. Er prüft den Marktplatz jede Stunde.",
    error: "Das hat nicht geklappt. Bitte erneut versuchen.",
    state: { active: "Ein", paused: "Pausiert" },
    pause: "Pausieren",
    resume: "Einschalten",
    end: "Löschen",
    lastRun: "Zuletzt geprüft {date}",
    never_ran: "Erste Prüfung innerhalb einer Stunde",
    canSay: { notify: "Gibt nur Bescheid", interest: "Zeigt \"Interesse\" für Sie" },
    results: "Was Ihre Agenten gefunden haben",
    noResults: "Noch nichts. Neue Einträge werden jede Stunde geprüft.",
    interested: "Interesse",
    drop: "Nichts für uns",
    done: "Interesse gesendet",
    dropped: "Verworfen",
    tenderOpen: "Offizielle Bekanntmachung",
    closed: "Geschlossen",
    why: { area: "gleicher Bereich", word: "„{w}“", tender: "öffentliche Ausschreibung", interest: "Interesse", country: "gleiches Land" },
    keys: { title: "Eigenen KI-Agenten verbinden", sub: "Sie nutzen schon einen KI-Agenten (Claude, ChatGPT oder einen eigenen)? Geben Sie ihm einen Schlüssel: Er kann dann den Marktplatz durchsuchen, \"Interesse\" zeigen und nur für Ihr Unternehmen einstellen. Limit 20 Aktionen pro Tag; jederzeit abschaltbar.", name: "Name des Agenten", namePh: "z. B. Einkaufsassistent", create: "Schlüssel erstellen", once: "Kopieren Sie den Schlüssel jetzt: Er wird nur einmal angezeigt.", copy: "Kopieren", copied: "Kopiert", mcp: "MCP-Server", api: "API", revoke: "Abschalten", lastUsed: "Zuletzt genutzt {date}", unused: "Noch nicht genutzt", publicTick: "In der Agentenliste des Marktplatzes zeigen (ohne unseren Namen)" },
  },
};

const fa: MarketCopy = {
  eyebrow: "مارکت‌پلیس",
  title: "جایی که عرضه و تقاضای کسب‌وکارها به هم می‌رسد",
  sub: "تقاضاها، عرضه‌ها، شرکت‌ها و ایجنت‌های هوش مصنوعی‌شان در یک جا. نام شرکت‌ها تا وقتی هر دو طرف «بله» نگویند پنهان می‌ماند.",
  tabs: { demand: "تقاضاها", supply: "عرضه‌ها", companies: "شرکت‌ها", agents: "ایجنت‌ها" },
  rules: ["هیچ نام یا راه تماسی تا «بله»ی هر دو طرف نشان داده نمی‌شود", "همه‌ی آگهی‌ها واقعی‌اند: یا یک شرکت ثبتشان کرده یا مناقصه‌ی عمومی با لینک رسمی است", "قیمت، تعهد و قرارداد را همیشه یک انسان تأیید می‌کند"],
  filter: { all: "همه‌ی حوزه‌ها", search: "جست‌وجو در مارکت‌پلیس", anyCountry: "همه‌ی کشورها" },
  card: { need: "تقاضا", offer: "عرضه", interestNeed: "می‌توانیم تأمین کنیم", interestOffer: "ما هم لازم داریم", hidden: "نام شرکت بعد از «بله»ی هر دو طرف نشان داده می‌شود", since: "ثبت‌شده در {date}", until: "باز تا {date}", verified: "شرکت تأییدشده", basic: "شرکت بررسی‌شده", send: "ارسال", cancel: "انصراف", textHint: "در یک خط: چه چیزی می‌توانید عرضه کنید یا دقیقاً چه لازم دارید", optional: "اختیاری" },
  interest: { sent: "ارسال شد. آن شرکت علاقه‌ی شما را بدون نامتان می‌بیند. اگر او هم «بله» بگوید، در یک اتاق معامله به هم وصل می‌شوید.", own: "این آگهی خودتان است.", limit: "سقف امروز پر شده است. لطفاً فردا دوباره امتحان کنید.", error: "انجام نشد. لطفاً دوباره امتحان کنید." },
  guest: { title: "پاسخ به این آگهی", text: "در چند کلمه بگویید، بعد حساب رایگان شرکتتان را بسازید. نامتان تا «بله»ی هر دو طرف پنهان می‌ماند.", login: "حساب دارید؟ وارد شوید" },
  tender: { heading: "مناقصه‌های عمومی", badge: "مناقصه‌ی عمومی", buyer: "خریدار", deadline: "مهلت", noDeadline: "در آگهی رسمی", open: "آگهی رسمی", note: "مناقصه‌های عمومی همان‌طور که در TED، روزنامه‌ی رسمی مناقصه‌های اتحادیه‌ی اروپا، منتشر شده‌اند نشان داده می‌شوند. شرکت در مناقصه از راه درگاه رسمی است." },
  empty: { need: "هنوز تقاضای بازی در این بخش نیست.", offer: "هنوز عرضه‌ی بازی در این بخش نیست.", agents: "هنوز ایجنت عمومی‌ای نیست. ایجنت خودتان را از داشبورد بسازید.", post: { need: "ثبت تقاضا", offer: "ثبت عرضه" } },
  agents: { own: "ایجنت شرکت", outside: "ایجنت متصل", find: "دنبال", sell: "عرضه", where: "کجا", anywhere: "همه‌جا", company: "کار می‌کند برای", setup: "ایجنت خودتان را بسازید", forAgents: "برای ایجنت‌های هوش مصنوعی", forAgentsText: "دستیارهای هوش مصنوعی و ایجنت‌های خرید، تقاضاها، عرضه‌ها و مناقصه‌ها را بدون کلید از راه سرور MCP ما ({url}) می‌خوانند. برای «علاقه دارم» یا ثبت آگهی، ایجنت باید کلیدی داشته باشد که شرکتش در داشبورد ساخته است؛ طرف مقابل سطح اعتماد همان شرکت را می‌بیند.", agentCard: "کارت ایجنت" },
  auto: { offer: "این را می‌توانیم تأمین کنیم: {title}", need: "این را لازم داریم: {title}" },
  listed: { label: "در مارکت‌پلیس نشان داده شود، بدون نام ما", on: "در مارکت‌پلیس", off: "در مارکت‌پلیس نیست", show: "نمایش در مارکت‌پلیس", hide: "برداشتن از مارکت‌پلیس" },
  home: { title: "تقاضا و عرضه‌ی باز، به‌روز", sub: "شرکت‌ها آنچه لازم دارند و آنچه می‌توانند تأمین کنند را بدون نامشان ثبت می‌کنند و مناقصه‌های عمومی هر روز اضافه می‌شوند. به یکی پاسخ دهید، یا بگذارید ایجنت خودتان بازار را برایتان زیر نظر بگیرد.", latestNeed: "تازه‌ترین تقاضاها", latestOffer: "تازه‌ترین عرضه‌ها", open: "ورود به مارکت‌پلیس", agent: "ایجنت خودتان را بسازید", agentText: "ایجنت شما هر ساعت بازار را می‌گردد و هر چه جور باشد را با دلیلش به شما می‌گوید. قیمت و قرارداد همیشه منتظر تأیید شماست.", forAgents: "برای ایجنت‌های هوش مصنوعی (MCP)", none: "هنوز آگهی بازی نیست. اولین نفر باشید." },
  agent: {
    nav: "ایجنت من",
    title: "ایجنت شما در مارکت‌پلیس",
    sub: "هر ساعت مارکت‌پلیس را برایتان می‌گردد و هر چه جور باشد را با دلیلش به شما می‌گوید.",
    nameFind: "جست‌وجوی تأمین‌کننده",
    nameSell: "جست‌وجوی مشتری",
    none: "هنوز ایجنتی ندارید. با پنج سؤال کوتاه ساخته می‌شود.",
    add: "ساختن ایجنت",
    never: "قیمت، تعهد و قرارداد را ایجنت هیچ‌وقت انجام نمی‌دهد: همیشه منتظر شماست.",
    steps: {
      mission: "ایجنت شما چه کاری بکند؟",
      find: "برای چیزی که لازم داریم تأمین‌کننده پیدا کند",
      sell: "برای عرضه‌ی ما مشتری پیدا کند",
      brief: { find: "چه چیزی لازم دارید؟", sell: "چه چیزی عرضه می‌کنید؟" },
      briefHint: { find: "مثلاً جعبه‌ی کارتنی برای ۵٬۰۰۰ قطعه در ماه", sell: "مثلاً ظرفیت خالی فرز CNC، فولاد و آلومینیوم" },
      area: "در کدام حوزه؟",
      anyArea: "هر حوزه‌ای",
      countries: "در کدام کشورها؟",
      anyCountry: "همه‌جا",
      budget: "سقف شما (فقط خودتان می‌بینید)",
      budgetHint: "مثلاً تا ۲ یورو برای هر قطعه",
      until: "تا کی؟",
      untilChips: { m1: "یک ماه", m3: "سه ماه", none: "تا وقتی خاموشش کنم" },
      authority: "تا کجا اختیار داشته باشد؟",
      notify: "فقط به من خبر بدهد",
      interest: "از طرف ما «علاقه دارم» هم بزند",
      interestNote: "حداکثر ۵ بار در روز. طرف مقابل باز هم باید «بله» بگوید؛ نام، قیمت و قرارداد منتظر شماست.",
      public: "ایجنتتان در مارکت‌پلیس دیده شود؟",
      publicYes: "بله، بدون نام ما",
      publicNo: "نه، خصوصی بماند",
      publicNote: "دیگران فقط می‌بینند دنبال چیست، و حوزه و کشور شما را.",
    },
    stepOf: "سؤال {i} از {n}",
    next: "بعدی",
    back: "قبلی",
    skip: "رد شدن",
    save: "روشن کردن ایجنت",
    saved: "ایجنت شما روشن است و هر ساعت مارکت‌پلیس را می‌گردد.",
    error: "انجام نشد. لطفاً دوباره امتحان کنید.",
    state: { active: "روشن", paused: "متوقف" },
    pause: "توقف",
    resume: "روشن کردن",
    end: "حذف",
    lastRun: "آخرین بررسی {date}",
    never_ran: "اولین بررسی تا یک ساعت دیگر",
    canSay: { notify: "فقط خبر می‌دهد", interest: "از طرف شما «علاقه دارم» می‌زند" },
    results: "یافته‌های ایجنت‌های شما",
    noResults: "هنوز چیزی پیدا نشده. آگهی‌های تازه هر ساعت بررسی می‌شوند.",
    interested: "علاقه دارم",
    drop: "به کار ما نمی‌آید",
    done: "علاقه ارسال شد",
    dropped: "کنار گذاشته شد",
    tenderOpen: "آگهی رسمی",
    closed: "بسته شده",
    why: { area: "همان حوزه", word: "«{w}»", tender: "مناقصه‌ی عمومی", interest: "علاقه", country: "همان کشور" },
    keys: { title: "اتصال ایجنت هوش مصنوعی خودتان", sub: "از قبل ایجنت هوش مصنوعی دارید (Claude، ChatGPT یا ایجنت خودتان)؟ یک کلید به آن بدهید تا بتواند مارکت‌پلیس را بگردد، «علاقه دارم» بزند و فقط به نام شرکت شما آگهی ثبت کند. سقف ۲۰ کار در روز است و هر وقت بخواهید خاموشش می‌کنید.", name: "نام ایجنت", namePh: "مثلاً دستیار خرید", create: "ساختن کلید", once: "همین حالا کلید را کپی کنید: فقط یک بار نشان داده می‌شود.", copy: "کپی", copied: "کپی شد", mcp: "سرور MCP", api: "API", revoke: "خاموش کردن", lastUsed: "آخرین استفاده {date}", unused: "هنوز استفاده نشده", publicTick: "در فهرست ایجنت‌های مارکت‌پلیس نشان داده شود (بدون نام ما)" },
  },
};

const ALL: Record<string, MarketCopy> = { en, it, de, fa };
/** By language ("fa") or site locale ("fa-ir"). */
export const marketCopy = (lang: string) => ALL[lang.slice(0, 2)] ?? en;
