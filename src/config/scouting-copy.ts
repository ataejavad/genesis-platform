/*
 * Technology Scouting & Integration (Javad 2026-12-12): the "Tech updates" service (approved 2026-11-29, /services)
 * with its own section of the site. The searched terms (technology scouting, Technologie-Scouting, scouting
 * tecnologico, پایش فناوری …) are named on purpose; every line under them names the customer's result
 * (sell results, not tools). The live examples on the page come from the solutions radar rows, never from this file.
 */

type Item = { t: string; d: string };

export type ScoutingCopy = {
  nav: string;
  meta: { title: string; description: string; keywords: string[] };
  hero: { kicker: string; title: [string, string]; lead: string; cta: string; cta2: string; proof: string[] };
  why: { kicker: string; title: string; sub: string; items: Item[] };
  cycle: { kicker: string; title: string; sub: string; steps: Item[] };
  criteria: { kicker: string; title: string; sub: string; items: Item[] };
  brief: { kicker: string; title: string; sub: string; card: string; tag: string; rows: { v: "adopt" | "trial" | "ignore"; t: string; d: string }[]; verdict: Record<"adopt" | "trial" | "ignore", string>; note: string };
  live: { kicker: string; title: string; sub: string; read: string; kept: string; take: string; source: string; empty: string };
  path: { kicker: string; title: string; sub: string; cta: string };
  faq: { kicker: string; title: string; items: { q: string; a: string }[] };
  end: { title: string; sub: string; cta: string };
  /** the strip on the home page, the transformation page and each industry site */
  strip: { kicker: string; title: string; sub: string; cta: string; hub: string };
};

const en: ScoutingCopy = {
  nav: "Technology scouting",
  meta: {
    title: "Technology Scouting & Integration for small and mid-sized companies",
    description: "Technology scouting and integration for SMEs: every month we screen new technologies and products in your industry, assess them against your processes, recommend what to adopt and what to ignore, and integrate what you approve. Fixed monthly fee, results measured.",
    keywords: ["technology scouting", "technology integration", "emerging technologies", "technology radar", "innovation management for SMEs", "new technology for small business"],
  },
  hero: {
    kicker: "Technology Scouting & Integration",
    title: ["New technology,", "adopted only when it pays."],
    lead: "Every month we screen the new products and technologies of your industry, assess each one against your processes, and tell you what to adopt, what to test and what to ignore. What you approve, we integrate and run, and we measure the result.",
    cta: "Start with a free check",
    cta2: "See how it works",
    proof: ["From €149 per month, cancel monthly", "Independent of any provider", "Screened every day, reported every month", "Nothing changes without your approval"],
  },
  why: {
    kicker: "Why it matters",
    title: "New technology is a cost or an advantage, depending on who adopts it first",
    sub: "Hundreds of new products reach the market every month. Most are not relevant to your company; a few could change your margins.",
    items: [
      { t: "No time to follow the market", d: "Owners and managers run the daily business. Nobody has the hours to read launches, compare offers and test them." },
      { t: "Wrong purchases are expensive", d: "Software bought on a sales pitch, never fully used and renewed every year is one of the most common hidden costs in small companies." },
      { t: "Competitors move first", d: "The firm that answers faster, quotes faster and spends less on administration wins the next job. Technology decides more of that every year." },
    ],
  },
  cycle: {
    kicker: "How it works",
    title: "A monthly cycle in four steps",
    sub: "The same disciplined process every month, for your industry and your processes.",
    steps: [
      { t: "Scout", d: "Every day our radar screens product launches, technology news and supplier offers relevant to your industry and country." },
      { t: "Assess", d: "Each candidate is checked against your processes: which problem it solves, what it would earn or save, what it costs, what it takes to integrate and what risks it carries." },
      { t: "Recommend", d: "Once a month you receive a short brief: adopt, test or ignore, each with the reason and the expected payback. You decide." },
      { t: "Integrate", d: "What you approve, we set up, connect to your existing systems, introduce to your team and keep running. The result appears in your monthly report." },
    ],
  },
  criteria: {
    kicker: "How we assess",
    title: "Five questions for every new technology",
    sub: "A technology is only recommended when it passes all five.",
    items: [
      { t: "Revenue", d: "Does it bring more enquiries, more quotes, more won jobs?" },
      { t: "Cost", d: "Does it lower running costs or free working hours, net of its own price?" },
      { t: "Fit", d: "Does it work with the systems and the way of working you already have?" },
      { t: "Risk and compliance", d: "Is it compatible with the GDPR, the EU AI Act and the rules of your sector?" },
      { t: "Provider", d: "Is the provider stable, and can we replace it without changing your results?" },
    ],
  },
  brief: {
    kicker: "Every month",
    title: "Your technology brief",
    sub: "One page with a clear verdict for each candidate. No jargon, no product brochures.",
    card: "Technology brief · November",
    tag: "Example",
    rows: [
      { v: "adopt", t: "Automatic answering of missed calls", d: "Expected: 8–12 more enquiries a month. Set up in 1 week." },
      { v: "trial", t: "Photo-based quote preparation", d: "Test on 10 quotes before deciding." },
      { v: "ignore", t: "New all-in-one management suite", d: "Duplicates what you already pay for." },
    ],
    verdict: { adopt: "Adopt", trial: "Test", ignore: "Ignore" },
    note: "Example content. Your brief covers your own industry and processes.",
  },
  live: {
    kicker: "Live from our radar",
    title: "Recently assessed technologies",
    sub: "A selection of what our radar has screened and kept recently, with our assessment of its impact on small and mid-sized companies.",
    read: "items screened this month",
    kept: "kept after assessment",
    take: "Our assessment",
    source: "Source",
    empty: "",
  },
  path: { kicker: "Part of your transformation", title: "Keeps your digital and AI transformation current", sub: "Technology Scouting & Integration is the ongoing part of your transformation path: once your areas run, it makes sure they keep using the best available solution.", cta: "See the transformation path" },
  faq: {
    kicker: "Questions",
    title: "Frequently asked questions",
    items: [
      { q: "What is technology scouting?", a: "Technology scouting is the systematic search for new technologies and products that can improve a company's results. We do it continuously for your industry and select only what fits your processes." },
      { q: "How is this different from IT consulting?", a: "We do not deliver a report and leave. We assess, recommend, integrate what you approve and keep it running, for a fixed monthly fee, and we report the result every month." },
      { q: "Which technologies do you cover?", a: "Anything that affects sales, customer service, costs, compliance or how your team works: software, AI-based services, devices and online services, from any provider." },
      { q: "Do we have to adopt what you recommend?", a: "No. Every recommendation is a proposal with its reason and expected payback. Nothing is installed or changed without your approval." },
      { q: "What does it cost?", a: "From €149 per month, cancellable monthly. The integration of an approved technology is quoted in advance, together with its expected payback." },
      { q: "How do we see the result?", a: "Every integrated technology has a target, for example more answered enquiries or fewer hours of paperwork, and it appears in your monthly report." },
    ],
  },
  end: { title: "Know which new technology pays off for your company", sub: "Start with a free check of your company; we show you where new technology would make the biggest difference.", cta: "Start with a free check" },
  strip: { kicker: "Technology Scouting & Integration", title: "New technology, adopted only when it pays", sub: "Every month we screen what is new in your industry, recommend what to adopt or ignore, and integrate what you approve.", cta: "How technology scouting works", hub: "Technology scouting for this industry" },
};

const it: ScoutingCopy = {
  nav: "Scouting tecnologico",
  meta: {
    title: "Scouting e integrazione tecnologica per PMI",
    description: "Scouting tecnologico e integrazione delle nuove tecnologie per piccole e medie imprese: ogni mese analizziamo le novità del tuo settore, le valutiamo sui tuoi processi, ti diciamo cosa adottare e cosa ignorare, e integriamo ciò che approvi. Canone mensile fisso, risultati misurati.",
    keywords: ["scouting tecnologico", "integrazione tecnologica", "innovazione tecnologica PMI", "nuove tecnologie per le imprese", "radar tecnologico", "gestione dell'innovazione"],
  },
  hero: {
    kicker: "Scouting e integrazione tecnologica",
    title: ["Nuove tecnologie,", "adottate solo quando rendono."],
    lead: "Ogni mese analizziamo i nuovi prodotti e le nuove tecnologie del tuo settore, valutiamo ciascuno sui tuoi processi e ti diciamo cosa adottare, cosa provare e cosa ignorare. Ciò che approvi lo integriamo, lo gestiamo e ne misuriamo il risultato.",
    cta: "Inizia con un check-up gratuito",
    cta2: "Come funziona",
    proof: ["Da 149 € al mese, disdetta mensile", "Indipendenti da qualsiasi fornitore", "Analisi ogni giorno, report ogni mese", "Nulla cambia senza la tua approvazione"],
  },
  why: {
    kicker: "Perché conta",
    title: "Una nuova tecnologia è un costo o un vantaggio, a seconda di chi la adotta per primo",
    sub: "Ogni mese arrivano sul mercato centinaia di nuovi prodotti. La maggior parte non riguarda la tua azienda; alcuni possono cambiare i tuoi margini.",
    items: [
      { t: "Nessuno ha il tempo di seguire il mercato", d: "Titolari e responsabili gestiscono il lavoro quotidiano. Non restano ore per leggere i lanci, confrontare le offerte e provarle." },
      { t: "Gli acquisti sbagliati costano", d: "Il software comprato su una presentazione commerciale, mai usato del tutto e rinnovato ogni anno è uno dei costi nascosti più frequenti nelle piccole imprese." },
      { t: "I concorrenti si muovono prima", d: "Vince la prossima commessa l'impresa che risponde prima, prepara prima i preventivi e spende meno in amministrazione. Ogni anno la tecnologia pesa di più su questo." },
    ],
  },
  cycle: {
    kicker: "Come funziona",
    title: "Un ciclo mensile in quattro passaggi",
    sub: "Lo stesso processo rigoroso ogni mese, per il tuo settore e i tuoi processi.",
    steps: [
      { t: "Scouting", d: "Ogni giorno il nostro radar analizza lanci di prodotto, notizie tecnologiche e offerte dei fornitori rilevanti per il tuo settore e il tuo Paese." },
      { t: "Valutazione", d: "Ogni candidato viene confrontato con i tuoi processi: quale problema risolve, quanto farebbe guadagnare o risparmiare, quanto costa, cosa richiede l'integrazione e quali rischi comporta." },
      { t: "Raccomandazione", d: "Una volta al mese ricevi una sintesi breve: adottare, provare o ignorare, ciascuna con la motivazione e il ritorno atteso. Decidi tu." },
      { t: "Integrazione", d: "Ciò che approvi lo configuriamo, lo colleghiamo ai sistemi che già usi, lo presentiamo al tuo team e lo manteniamo in funzione. Il risultato compare nel tuo report mensile." },
    ],
  },
  criteria: {
    kicker: "Come valutiamo",
    title: "Cinque domande per ogni nuova tecnologia",
    sub: "Raccomandiamo una tecnologia solo quando supera tutte e cinque.",
    items: [
      { t: "Fatturato", d: "Porta più richieste, più preventivi, più commesse vinte?" },
      { t: "Costi", d: "Riduce i costi fissi o libera ore di lavoro, al netto del suo prezzo?" },
      { t: "Compatibilità", d: "Funziona con i sistemi e con il modo di lavorare che hai già?" },
      { t: "Rischi e conformità", d: "È compatibile con il GDPR, l'AI Act europeo e le regole del tuo settore?" },
      { t: "Fornitore", d: "Il fornitore è solido, e possiamo sostituirlo senza cambiare i tuoi risultati?" },
    ],
  },
  brief: {
    kicker: "Ogni mese",
    title: "La tua sintesi tecnologica",
    sub: "Una pagina con un giudizio chiaro per ogni candidato. Niente gergo, niente brochure.",
    card: "Sintesi tecnologica · novembre",
    tag: "Esempio",
    rows: [
      { v: "adopt", t: "Risposta automatica alle chiamate perse", d: "Atteso: 8–12 richieste in più al mese. Attiva in 1 settimana." },
      { v: "trial", t: "Preventivi preparati da foto", d: "Prova su 10 preventivi prima di decidere." },
      { v: "ignore", t: "Nuovo gestionale tutto-in-uno", d: "Duplica ciò che già paghi." },
    ],
    verdict: { adopt: "Adottare", trial: "Provare", ignore: "Ignorare" },
    note: "Contenuto di esempio. La tua sintesi riguarda il tuo settore e i tuoi processi.",
  },
  live: {
    kicker: "In diretta dal nostro radar",
    title: "Tecnologie valutate di recente",
    sub: "Una selezione di ciò che il nostro radar ha analizzato e tenuto di recente, con la nostra valutazione dell'impatto per le piccole e medie imprese.",
    read: "novità analizzate questo mese",
    kept: "tenute dopo la valutazione",
    take: "La nostra valutazione",
    source: "Fonte",
    empty: "",
  },
  path: { kicker: "Parte della tua trasformazione", title: "Mantiene aggiornata la tua trasformazione digitale e AI", sub: "Lo scouting e l'integrazione tecnologica sono la parte continua del tuo percorso di trasformazione: quando le tue aree sono operative, fanno sì che usino sempre la soluzione migliore disponibile.", cta: "Vedi il percorso di trasformazione" },
  faq: {
    kicker: "Domande",
    title: "Domande frequenti",
    items: [
      { q: "Cos'è lo scouting tecnologico?", a: "Lo scouting tecnologico è la ricerca sistematica di nuove tecnologie e prodotti che possono migliorare i risultati di un'azienda. Lo facciamo in modo continuo per il tuo settore e selezioniamo solo ciò che si adatta ai tuoi processi." },
      { q: "In cosa è diverso da una consulenza informatica?", a: "Non consegniamo un documento per poi andarcene. Valutiamo, raccomandiamo, integriamo ciò che approvi e lo manteniamo in funzione, con un canone mensile fisso, e ogni mese ti mostriamo il risultato." },
      { q: "Quali tecnologie coprite?", a: "Tutto ciò che incide su vendite, servizio clienti, costi, conformità o organizzazione del lavoro: software, servizi basati sull'intelligenza artificiale, dispositivi e servizi online, di qualsiasi fornitore." },
      { q: "Dobbiamo adottare ciò che raccomandate?", a: "No. Ogni raccomandazione è una proposta con la sua motivazione e il ritorno atteso. Nulla viene installato o modificato senza la tua approvazione." },
      { q: "Quanto costa?", a: "Da 149 € al mese, con disdetta mensile. L'integrazione di una tecnologia approvata viene quotata in anticipo, insieme al ritorno atteso." },
      { q: "Come vediamo il risultato?", a: "Ogni tecnologia integrata ha un obiettivo, per esempio più richieste gestite o meno ore di pratiche, e compare nel tuo report mensile." },
    ],
  },
  end: { title: "Scopri quali nuove tecnologie rendono per la tua azienda", sub: "Inizia con un check-up gratuito della tua azienda: ti mostriamo dove le nuove tecnologie farebbero la differenza maggiore.", cta: "Inizia con un check-up gratuito" },
  strip: { kicker: "Scouting e integrazione tecnologica", title: "Nuove tecnologie, adottate solo quando rendono", sub: "Ogni mese analizziamo le novità del tuo settore, ti diciamo cosa adottare o ignorare e integriamo ciò che approvi.", cta: "Come funziona lo scouting tecnologico", hub: "Scouting tecnologico per questo settore" },
};

const de: ScoutingCopy = {
  nav: "Technologie-Scouting",
  meta: {
    title: "Technologie-Scouting & Integration für den Mittelstand",
    description: "Technologie-Scouting und Technologieintegration für kleine und mittlere Unternehmen: Jeden Monat prüfen wir neue Technologien und Produkte Ihrer Branche, bewerten sie anhand Ihrer Abläufe, empfehlen, was Sie einführen oder ignorieren sollten, und integrieren, was Sie freigeben. Feste Monatsgebühr, messbare Ergebnisse.",
    keywords: ["Technologie-Scouting", "Technologieintegration", "Innovationsmanagement im Mittelstand", "neue Technologien für KMU", "Technologieradar", "Digitalisierung Mittelstand"],
  },
  hero: {
    kicker: "Technologie-Scouting & Integration",
    title: ["Neue Technologie,", "eingeführt nur, wenn sie sich rechnet."],
    lead: "Jeden Monat prüfen wir die neuen Produkte und Technologien Ihrer Branche, bewerten jedes einzelne anhand Ihrer Abläufe und sagen Ihnen, was Sie einführen, was Sie testen und was Sie ignorieren sollten. Was Sie freigeben, integrieren und betreiben wir und messen das Ergebnis.",
    cta: "Mit einem kostenlosen Check beginnen",
    cta2: "So funktioniert es",
    proof: ["Ab 149 € im Monat, monatlich kündbar", "Unabhängig von jedem Anbieter", "Täglich geprüft, monatlich berichtet", "Nichts ändert sich ohne Ihre Freigabe"],
  },
  why: {
    kicker: "Warum es zählt",
    title: "Neue Technologie ist Kostenfaktor oder Vorsprung, je nachdem, wer sie zuerst einsetzt",
    sub: "Jeden Monat kommen Hunderte neuer Produkte auf den Markt. Die meisten betreffen Ihr Unternehmen nicht; einige können Ihre Marge verändern.",
    items: [
      { t: "Keine Zeit, den Markt zu verfolgen", d: "Inhaber und Führungskräfte führen das Tagesgeschäft. Für das Lesen von Produktneuheiten, den Vergleich von Angeboten und Tests bleibt keine Zeit." },
      { t: "Fehlkäufe sind teuer", d: "Software, die nach einer Verkaufspräsentation gekauft, nie ganz genutzt und jedes Jahr verlängert wird, gehört zu den häufigsten versteckten Kosten kleiner Unternehmen." },
      { t: "Der Wettbewerb ist schneller", d: "Den nächsten Auftrag gewinnt der Betrieb, der schneller antwortet, schneller anbietet und weniger für Verwaltung ausgibt. Technologie entscheidet darüber jedes Jahr stärker." },
    ],
  },
  cycle: {
    kicker: "So funktioniert es",
    title: "Ein monatlicher Zyklus in vier Schritten",
    sub: "Jeden Monat derselbe sorgfältige Ablauf, für Ihre Branche und Ihre Prozesse.",
    steps: [
      { t: "Scouting", d: "Unser Radar prüft täglich Produktneuheiten, Technologienachrichten und Anbieterangebote, die für Ihre Branche und Ihr Land relevant sind." },
      { t: "Bewertung", d: "Jeder Kandidat wird an Ihren Abläufen gemessen: welches Problem er löst, was er einbringen oder einsparen würde, was er kostet, was die Integration erfordert und welche Risiken er birgt." },
      { t: "Empfehlung", d: "Einmal im Monat erhalten Sie eine kurze Übersicht: einführen, testen oder ignorieren, jeweils mit Begründung und erwarteter Amortisation. Sie entscheiden." },
      { t: "Integration", d: "Was Sie freigeben, richten wir ein, verbinden es mit Ihren vorhandenen Systemen, führen Ihr Team ein und halten es in Betrieb. Das Ergebnis steht in Ihrem Monatsbericht." },
    ],
  },
  criteria: {
    kicker: "Wie wir bewerten",
    title: "Fünf Fragen an jede neue Technologie",
    sub: "Eine Technologie empfehlen wir nur, wenn sie alle fünf besteht.",
    items: [
      { t: "Umsatz", d: "Bringt sie mehr Anfragen, mehr Angebote, mehr gewonnene Aufträge?" },
      { t: "Kosten", d: "Senkt sie laufende Kosten oder spart sie Arbeitsstunden, abzüglich ihres eigenen Preises?" },
      { t: "Passung", d: "Funktioniert sie mit Ihren vorhandenen Systemen und Ihrer Arbeitsweise?" },
      { t: "Risiko und Compliance", d: "Ist sie mit der DSGVO, der EU-KI-Verordnung und den Regeln Ihrer Branche vereinbar?" },
      { t: "Anbieter", d: "Ist der Anbieter stabil, und können wir ihn ersetzen, ohne Ihre Ergebnisse zu verändern?" },
    ],
  },
  brief: {
    kicker: "Jeden Monat",
    title: "Ihre Technologie-Übersicht",
    sub: "Eine Seite mit einer klaren Empfehlung je Kandidat. Kein Fachjargon, keine Produktprospekte.",
    card: "Technologie-Übersicht · November",
    tag: "Beispiel",
    rows: [
      { v: "adopt", t: "Automatische Annahme verpasster Anrufe", d: "Erwartet: 8–12 Anfragen mehr im Monat. Eingerichtet in 1 Woche." },
      { v: "trial", t: "Angebotserstellung anhand von Fotos", d: "Test mit 10 Angeboten vor der Entscheidung." },
      { v: "ignore", t: "Neue All-in-one-Unternehmenssoftware", d: "Doppelt zu dem, was Sie bereits bezahlen." },
    ],
    verdict: { adopt: "Einführen", trial: "Testen", ignore: "Ignorieren" },
    note: "Beispielinhalt. Ihre Übersicht betrifft Ihre eigene Branche und Ihre Abläufe.",
  },
  live: {
    kicker: "Live aus unserem Radar",
    title: "Kürzlich bewertete Technologien",
    sub: "Eine Auswahl dessen, was unser Radar zuletzt geprüft und behalten hat, mit unserer Einschätzung der Wirkung für kleine und mittlere Unternehmen.",
    read: "Neuheiten in diesem Monat geprüft",
    kept: "nach Bewertung behalten",
    take: "Unsere Einschätzung",
    source: "Quelle",
    empty: "",
  },
  path: { kicker: "Teil Ihrer Transformation", title: "Hält Ihre digitale und KI-Transformation aktuell", sub: "Technologie-Scouting & Integration ist der fortlaufende Teil Ihres Transformationswegs: Sobald Ihre Bereiche laufen, sorgt es dafür, dass sie stets die beste verfügbare Lösung nutzen.", cta: "Den Transformationsweg ansehen" },
  faq: {
    kicker: "Fragen",
    title: "Häufige Fragen",
    items: [
      { q: "Was ist Technologie-Scouting?", a: "Technologie-Scouting ist die systematische Suche nach neuen Technologien und Produkten, die die Ergebnisse eines Unternehmens verbessern können. Wir betreiben es fortlaufend für Ihre Branche und wählen nur aus, was zu Ihren Abläufen passt." },
      { q: "Was unterscheidet das von IT-Beratung?", a: "Wir liefern keinen Bericht und gehen. Wir bewerten, empfehlen, integrieren, was Sie freigeben, und halten es in Betrieb, zu einer festen Monatsgebühr, und berichten jeden Monat das Ergebnis." },
      { q: "Welche Technologien decken Sie ab?", a: "Alles, was Vertrieb, Kundenservice, Kosten, Compliance oder die Arbeitsorganisation betrifft: Software, KI-gestützte Dienste, Geräte und Online-Dienste, von jedem Anbieter." },
      { q: "Müssen wir umsetzen, was Sie empfehlen?", a: "Nein. Jede Empfehlung ist ein Vorschlag mit Begründung und erwarteter Amortisation. Ohne Ihre Freigabe wird nichts installiert oder verändert." },
      { q: "Was kostet es?", a: "Ab 149 € im Monat, monatlich kündbar. Die Integration einer freigegebenen Technologie wird vorab angeboten, zusammen mit der erwarteten Amortisation." },
      { q: "Wie sehen wir das Ergebnis?", a: "Jede integrierte Technologie hat ein Ziel, zum Beispiel mehr beantwortete Anfragen oder weniger Stunden Papierkram, und erscheint in Ihrem Monatsbericht." },
    ],
  },
  end: { title: "Wissen, welche neue Technologie sich für Ihr Unternehmen lohnt", sub: "Beginnen Sie mit einem kostenlosen Check Ihres Unternehmens; wir zeigen Ihnen, wo neue Technologie den größten Unterschied macht.", cta: "Mit einem kostenlosen Check beginnen" },
  strip: { kicker: "Technologie-Scouting & Integration", title: "Neue Technologie, eingeführt nur, wenn sie sich rechnet", sub: "Jeden Monat prüfen wir die Neuheiten Ihrer Branche, empfehlen, was Sie einführen oder ignorieren sollten, und integrieren, was Sie freigeben.", cta: "So funktioniert Technologie-Scouting", hub: "Technologie-Scouting für diese Branche" },
};

const fa: ScoutingCopy = {
  nav: "پایش فناوری",
  meta: {
    title: "پایش و ادغام فناوری‌های نو برای شرکت‌های کوچک و متوسط",
    description: "پایش فناوری و ادغام فناوری‌های نو برای شرکت‌های کوچک و متوسط: هر ماه فناوری‌ها و محصولات تازه‌ی صنعت شما را بررسی می‌کنیم، با فرایندهای شما می‌سنجیم، می‌گوییم کدام را به کار بگیرید و کدام را کنار بگذارید، و آنچه را تأیید کنید ادغام می‌کنیم. هزینه‌ی ماهانه‌ی ثابت و نتیجه‌ی سنجیده.",
    keywords: ["پایش فناوری", "ادغام فناوری", "فناوری‌های نو", "رادار فناوری", "مدیریت نوآوری", "فناوری برای کسب‌وکارهای کوچک"],
  },
  hero: {
    kicker: "پایش و ادغام فناوری‌های نو",
    title: ["فناوری نو،", "فقط وقتی سود می‌آورد."],
    lead: "هر ماه محصولات و فناوری‌های تازه‌ی صنعت شما را بررسی می‌کنیم، هر کدام را با فرایندهای شما می‌سنجیم و می‌گوییم کدام را به کار بگیرید، کدام را آزمایش کنید و کدام را کنار بگذارید. آنچه را تأیید کنید، ادغام و اداره می‌کنیم و نتیجه‌اش را می‌سنجیم.",
    cta: "با بررسی رایگان شروع کنید",
    cta2: "روش کار را ببینید",
    proof: ["از €۱۴۹ در ماه، با امکان لغو ماهانه", "مستقل از هر تأمین‌کننده", "پایش روزانه، گزارش ماهانه", "هیچ تغییری بدون تأیید شما"],
  },
  why: {
    kicker: "چرا مهم است",
    title: "فناوری نو یا هزینه است یا مزیت؛ بسته به اینکه چه کسی زودتر به کارش بگیرد",
    sub: "هر ماه صدها محصول تازه به بازار می‌آید. بیشترشان به شرکت شما ربطی ندارند؛ چندتایی می‌توانند حاشیه‌ی سودتان را تغییر دهند.",
    items: [
      { t: "کسی وقت دنبال‌کردن بازار را ندارد", d: "مدیران و صاحبان شرکت درگیر کار روزانه‌اند. وقتی برای خواندن خبر محصولات، مقایسه‌ی پیشنهادها و آزمودنشان نمی‌ماند." },
      { t: "خرید اشتباه گران تمام می‌شود", d: "نرم‌افزاری که با یک ارائه‌ی فروش خریده می‌شود، هیچ‌وقت کامل استفاده نمی‌شود و هر سال تمدید می‌شود، از رایج‌ترین هزینه‌های پنهان شرکت‌های کوچک است." },
      { t: "رقبا زودتر حرکت می‌کنند", d: "سفارش بعدی را شرکتی می‌برد که زودتر پاسخ می‌دهد، زودتر پیش‌فاکتور می‌فرستد و کمتر خرج امور اداری می‌کند. سهم فناوری در این رقابت هر سال بیشتر می‌شود." },
    ],
  },
  cycle: {
    kicker: "روش کار",
    title: "یک چرخه‌ی ماهانه در چهار گام",
    sub: "هر ماه همان فرایند منظم، برای صنعت و فرایندهای شما.",
    steps: [
      { t: "پایش", d: "رادار ما هر روز عرضه‌ی محصولات، اخبار فناوری و پیشنهادهای تأمین‌کنندگان مرتبط با صنعت و کشور شما را بررسی می‌کند." },
      { t: "ارزیابی", d: "هر گزینه با فرایندهای شما سنجیده می‌شود: چه مشکلی را حل می‌کند، چقدر درآمد یا صرفه‌جویی می‌آورد، چقدر هزینه دارد، ادغامش چه لازم دارد و چه ریسکی دارد." },
      { t: "توصیه", d: "ماهی یک بار گزارشی کوتاه می‌گیرید: به کار بگیرید، آزمایش کنید یا کنار بگذارید؛ هر کدام با دلیل و بازگشت سرمایه‌ی مورد انتظار. تصمیم با شماست." },
      { t: "ادغام", d: "آنچه را تأیید کنید راه می‌اندازیم، به سیستم‌های فعلی‌تان وصل می‌کنیم، به تیمتان معرفی می‌کنیم و سرپا نگه می‌داریم. نتیجه در گزارش ماهانه‌ی شما می‌آید." },
    ],
  },
  criteria: {
    kicker: "معیار ارزیابی",
    title: "پنج پرسش برای هر فناوری نو",
    sub: "فناوری را فقط وقتی توصیه می‌کنیم که از هر پنج پرسش سربلند بیرون بیاید.",
    items: [
      { t: "درآمد", d: "درخواست، پیش‌فاکتور و سفارش برنده‌ی بیشتری می‌آورد؟" },
      { t: "هزینه", d: "پس از کسر قیمت خودش، هزینه‌ی جاری را کم می‌کند یا ساعت کاری آزاد می‌کند؟" },
      { t: "سازگاری", d: "با سیستم‌ها و شیوه‌ی کار فعلی شما جور است؟" },
      { t: "ریسک و انطباق", d: "با GDPR، قانون هوش مصنوعی اتحادیه‌ی اروپا و مقررات صنعت شما سازگار است؟" },
      { t: "تأمین‌کننده", d: "تأمین‌کننده پایدار است و می‌توانیم بی‌آنکه نتیجه‌ی شما تغییر کند جایگزینش کنیم؟" },
    ],
  },
  brief: {
    kicker: "هر ماه",
    title: "گزارش فناوری شما",
    sub: "یک صفحه با حکمی روشن برای هر گزینه. بدون اصطلاحات فنی و بدون بروشور محصول.",
    card: "گزارش فناوری · نوامبر",
    tag: "نمونه",
    rows: [
      { v: "adopt", t: "پاسخ خودکار به تماس‌های بی‌پاسخ", d: "انتظار: ۸ تا ۱۲ درخواست بیشتر در ماه. راه‌اندازی در ۱ هفته." },
      { v: "trial", t: "تهیه‌ی پیش‌فاکتور از روی عکس", d: "پیش از تصمیم، روی ۱۰ پیش‌فاکتور آزمایش شود." },
      { v: "ignore", t: "نرم‌افزار جامع مدیریتی تازه", d: "تکرار چیزی است که همین حالا هزینه‌اش را می‌دهید." },
    ],
    verdict: { adopt: "به کار بگیرید", trial: "آزمایش کنید", ignore: "کنار بگذارید" },
    note: "محتوای نمونه. گزارش شما درباره‌ی صنعت و فرایندهای خودتان است.",
  },
  live: {
    kicker: "زنده از رادار ما",
    title: "فناوری‌هایی که به‌تازگی ارزیابی شده‌اند",
    sub: "گزیده‌ای از آنچه رادار ما اخیراً بررسی و نگه داشته است، همراه با ارزیابی ما از اثرش بر شرکت‌های کوچک و متوسط.",
    read: "مورد بررسی‌شده در این ماه",
    kept: "پس از ارزیابی نگه داشته شد",
    take: "ارزیابی ما",
    source: "منبع",
    empty: "",
  },
  path: { kicker: "بخشی از تحول شما", title: "تحول دیجیتال و هوش مصنوعی شما را به‌روز نگه می‌دارد", sub: "پایش و ادغام فناوری‌های نو بخش پیوسته‌ی مسیر تحول شماست: وقتی بخش‌های شرکت راه افتادند، مطمئن می‌شود همیشه از بهترین راه‌حل موجود استفاده می‌کنند.", cta: "مسیر تحول را ببینید" },
  faq: {
    kicker: "پرسش‌ها",
    title: "پرسش‌های پرتکرار",
    items: [
      { q: "پایش فناوری چیست؟", a: "پایش فناوری جست‌وجوی منظم فناوری‌ها و محصولات تازه‌ای است که می‌توانند نتیجه‌ی یک شرکت را بهتر کنند. ما این کار را پیوسته برای صنعت شما انجام می‌دهیم و فقط آنچه را با فرایندهای شما جور است انتخاب می‌کنیم." },
      { q: "تفاوتش با مشاوره‌ی فناوری اطلاعات چیست؟", a: "ما گزارشی تحویل نمی‌دهیم که بعد برویم. ارزیابی می‌کنیم، توصیه می‌دهیم، آنچه را تأیید کنید ادغام می‌کنیم و سرپا نگه می‌داریم؛ با هزینه‌ی ماهانه‌ی ثابت و گزارش نتیجه در هر ماه." },
      { q: "چه فناوری‌هایی را پوشش می‌دهید؟", a: "هر چیزی که بر فروش، خدمت به مشتری، هزینه‌ها، انطباق با مقررات یا سازمان کار اثر بگذارد: نرم‌افزار، خدمات مبتنی بر هوش مصنوعی، دستگاه‌ها و خدمات آنلاین، از هر تأمین‌کننده‌ای." },
      { q: "آیا باید هر توصیه‌ای را اجرا کنیم؟", a: "خیر. هر توصیه پیشنهادی است همراه با دلیل و بازگشت سرمایه‌ی مورد انتظار. بدون تأیید شما چیزی نصب یا تغییر داده نمی‌شود." },
      { q: "هزینه‌اش چقدر است؟", a: "از €۱۴۹ در ماه، با امکان لغو ماهانه. هزینه‌ی ادغام هر فناوری تأییدشده از پیش اعلام می‌شود، همراه با بازگشت سرمایه‌ی مورد انتظار." },
      { q: "نتیجه را چطور می‌بینیم؟", a: "هر فناوری ادغام‌شده هدفی دارد، مثلاً درخواست‌های پاسخ‌داده‌شده‌ی بیشتر یا ساعت کمتر برای کاغذبازی، و در گزارش ماهانه‌ی شما می‌آید." },
    ],
  },
  end: { title: "بدانید کدام فناوری نو برای شرکت شما سود دارد", sub: "با بررسی رایگان شرکت خود شروع کنید؛ نشان می‌دهیم فناوری نو کجا بیشترین تفاوت را ایجاد می‌کند.", cta: "با بررسی رایگان شروع کنید" },
  strip: { kicker: "پایش و ادغام فناوری‌های نو", title: "فناوری نو، فقط وقتی سود می‌آورد", sub: "هر ماه تازه‌های صنعت شما را بررسی می‌کنیم، می‌گوییم کدام را به کار بگیرید یا کنار بگذارید و آنچه را تأیید کنید ادغام می‌کنیم.", cta: "پایش فناوری چطور کار می‌کند", hub: "پایش فناوری برای این صنعت" },
};

const BY_LANG: Record<string, ScoutingCopy> = { en, it, de, fa };
export const scoutingCopy = (locale: string): ScoutingCopy => BY_LANG[locale.slice(0, 2)] ?? en;
