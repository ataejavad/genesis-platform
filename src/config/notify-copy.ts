/*
 * Messages to customers, partners and leads, in their language (step 8 notification layer).
 * {placeholders} are filled by src/server/notify.ts. Short, plain, one action per message; outcomes, not technology.
 */

import { sloganFor } from "./brand";

export type Template =
  | "invite"
  | "accountExists"
  | "contract"
  | "orderReceived"
  | "accessRevoked"
  | "projectStarted"
  | "inputsReminder"
  | "satisfaction"
  | "orderReceivedNew"
  | "code"
  | "invoice"
  | "invoiceOnline"
  | "chargeFailed"
  | "paymentReceived"
  | "reminder1"
  | "reminder2"
  | "reminder3"
  | "reminder4"
  | "issued"
  | "approval"
  | "approvalReminder"
  | "milestoneLate"
  | "progressUpdate"
  | "updateAsked"
  | "projectDone"
  | "ratingReminder"
  | "reviewExtended"
  | "contractReminder"
  | "agentOrderConfirm"
  | "orderExpired"
  | "orderCancelled"
  | "cancelRequested"
  | "cancelDeclined"
  | "jobCancelled"
  | "offer"
  | "accepted"
  | "changes"
  | "partnerContract"
  | "payout"
  | "leadConfirm"
  | "monthlyReport"
  | "deadlineReminder"
  | "autoAccepted"
  | "serviceChecked"
  | "cancelConfirm"
  | "recruitInvite"
  | "newsletter"
  | "renewalDue"
  | "customReceived"
  | "customReply"
  | "investorReceived"
  | "fileShared"
  | "roomMessage"
  | "roomNda"
  | "trustResult"
  | "buyersReady"
  | "roomInvite"
  | "appLive"
  | "accessShared"
  | "accessOpened"
  | "callBooking"
  | "buyerList"
  | "meetingBooked"
  | "exchangeMatch"
  | "exchangeConnected"
  | "exchangeExpiring"
  | "exchangeClaim"
  | "marketAgentFound"
  | "guestInvite"
  | "guestReminder"
  | "guestCode"
  | "guestQuiet";

type T = Record<Template, { subject: string; body: string }>;

// sign-off of every message: our name, then the company slogan + descriptor in the reader's language (src/config/brand.ts)
const sign = "\n\n— {company}\n{slogan}";

const it: T = {
  invoiceOnline: { subject: "Richiesta di pagamento {amount} – {title}", body: "Buongiorno {name},\n\nvi inviamo la richiesta di pagamento per «{title}».\n\nImporto: {amount}\nScadenza: {due}\nRiferimento: {reference}\n\nPagate online in un minuto (carta, Apple Pay, Google Pay):\n{pay}\n\nOppure con bonifico:\n\nBeneficiario: {holder}\nIBAN: {iban}\nCausale: {reference}" + sign },
  chargeFailed: { subject: "Pagamento non riuscito: {amount}", body: "Buongiorno {name},\n\nnon siamo riusciti ad addebitare {amount} ({title}) sulla carta salvata. Pagate online qui:\n{pay}\n\nOppure con bonifico:\n\nBeneficiario: {holder}\nIBAN: {iban}\nCausale: {reference}" + sign },
  paymentReceived: { subject: "Pagamento ricevuto: {amount}", body: "Buongiorno {name},\n\ngrazie: abbiamo ricevuto il vostro pagamento per «{title}».\n\nImporto: {amount}\nRiferimento: {reference}\n\nLa fattura segue nella vostra area:\n{link}" + sign },
  marketAgentFound: { subject: "Il vostro agente ha trovato {n} risultati: {agent}", body: "Ciao {name},\n\nil vostro agente nel marketplace («{agent}») ha trovato {n} annunci o gare che corrispondono, con le ragioni. Guardateli e dite \"interessati\" o \"non fa per noi\". Prezzi e impegni aspettano sempre voi.\n{link}" + sign },
  exchangeMatch: { subject: "Un'azienda fa al caso vostro: {title}", body: "Ciao {name},\n\nabbiamo trovato un'azienda che corrisponde a «{title}». Guardate cosa offre o cerca (il nome resta riservato) e rispondete sì o no. Solo se entrambe le parti dicono sì vi mettiamo in contatto.\n{link}" + sign },
  exchangeConnected: { subject: "Siete in contatto: {title}", body: "Ciao {name},\n\nentrambe le parti hanno detto sì per «{title}». Parlate nella stanza privata: traduzione automatica, contatti protetti, nessun impegno senza il vostro clic.\n{link}" + sign },
  exchangeExpiring: { subject: "Serve ancora? {title}", body: "Ciao {name},\n\nla vostra pubblicazione «{title}» scade tra pochi giorni. Se serve ancora, tenetela aperta con un clic; altrimenti non dovete fare nulla.\n{link}" + sign },
  exchangeClaim: { subject: "Confermate la vostra pubblicazione: {title}", body: "Ciao {name},\n\nqualcuno ha pubblicato «{title}» sul nostro sito con questa email. Se siete stati voi, accedete con il vostro account e confermatela qui; altrimenti ignorate questa email e verrà cancellata.\n{link}" + sign },
  guestInvite: { subject: "Richiesta per voi: {title}", body: "Buongiorno {name},\n\nun'azienda cerca un fornitore e pensa che possiate aiutarla:\n\n«{need}»\n\nSe vi interessa, aprite il link: fate domande e inviate la vostra offerta senza creare un account. Il nome dell'azienda resta riservato fino all'accordo, come il vostro. Se non fa per voi, un clic e non vi scriviamo più.\n{link}\n\nIl link vale {days} giorni.\nPerché ricevete questa email: {source}" + sign },
  guestReminder: { subject: "Ancora interessati? {title}", body: "Buongiorno {name},\n\nqualche giorno fa vi abbiamo inviato questa richiesta: «{title}». L'azienda aspetta ancora offerte. Se vi interessa, aprite il link (nuovo); se non fa per voi, un clic e non vi scriviamo più.\n{link}\n\nPerché ricevete questa email: {source}" + sign },
  guestCode: { subject: "Il vostro codice: {code}", body: "Buongiorno {name},\n\nil vostro codice per entrare nella stanza è {code}. Vale {minutes} minuti. Se non l'avete chiesto voi, ignorate questa email." + sign },
  guestQuiet: { subject: "Ancora interessati? {title}", body: "Buongiorno {name},\n\nnella stanza «{title}» nessuno scrive da un po'. Se vi interessa ancora, scrivete un messaggio; altrimenti tra {days} giorni la stanza si chiude per voi e i vostri dati vengono cancellati.\n{link}" + sign },
  buyersReady: { subject: "Primo messaggio pronto per {buyer}", body: "Ciao {name},\n\nabbiamo controllato il primo messaggio per {buyer}: potete inviarlo voi, dal vostro LinkedIn o per telefono. Poi segnate com'è andata.\n{link}" + sign },
  roomNda: { subject: "NDA da firmare: {room}", body: "Ciao {name},\n\nl'altra parte ha firmato l'accordo di riservatezza (NDA) nella stanza «{room}». Firmatelo con un clic per aprire i file riservati tra voi.\n{link}" + sign },
  trustResult: { subject: "Verifica della vostra azienda: {result}", body: "Ciao {name},\n\n{result}.{note}\n\nLivello attuale: {level}. Tutti i dettagli:\n{link}" + sign },
  roomMessage: { subject: "Nuovo messaggio: {room}", body: "Ciao {name},\n\navete un nuovo messaggio nella stanza «{room}».\n{link}{reply}" + sign },
  roomInvite: { subject: "Nuova richiesta di offerta: {room}", body: "Ciao {name},\n\nun'azienda cerca: «{room}». Se potete farlo, inviate la vostra offerta nella stanza (prezzo, tipo, giorni, cosa include). Il nome dell'azienda resta riservato, come il vostro.\n{link}" + sign },
  appLive: { subject: "È pronta: {app}", body: "Ciao {name},\n\n«{app}» è pronta per voi. La trovate in «Le mie app» e si apre con il vostro accesso di sempre. Se volete cambiare qualcosa, scriveteci in chat.\n{link}" + sign },
  accessShared: { subject: "{from} condivide dei dati con voi", body: "Buongiorno,\n\n{from} vi dà accesso in sola lettura ai dati che vi servono per: {purpose}.\nIl link è privato e vale fino al {date}:\n{link}\n\nNon serve creare un account. Se non vi riguarda, ignorate questa email." + sign },
  accessOpened: { subject: "{provider} ha aperto i dati condivisi", body: "Ciao {name},\n\n{provider} ha appena aperto i dati che avete condiviso (accesso valido fino al {date}). Nel registro vedete ogni apertura e potete interrompere l'accesso in ogni momento.\n{link}" + sign },
  customReceived: { subject: "Abbiamo ricevuto la vostra richiesta", body: "Buongiorno,\n\ngrazie per averci descritto il vostro problema:\n«{problem}»\n\nVi rispondiamo entro un giorno lavorativo ({due}) con il passo successivo: un'offerta di diagnosi a prezzo fisso, la soluzione in elenco che lo risolve già, oppure una spiegazione chiara se non rientra nel nostro ambito.\n\nPotete aggiungere dettagli rispondendo a questa email." + sign },
  investorReceived: { subject: "Abbiamo ricevuto il vostro interesse", body: "Buongiorno {name},\n\ngrazie per l'interesse verso il nostro progetto. Vi rispondiamo personalmente entro due giorni lavorativi ({due}) per fissare una prima conversazione.\n\nPer chiarezza: in questa fase non offriamo quote né raccogliamo denaro. Condividiamo informazioni e documenti dopo un colloquio e un accordo di riservatezza.\n\nPotete aggiungere dettagli rispondendo a questa email." + sign },
  customReply: { subject: "La nostra risposta alla vostra richiesta", body: "Buongiorno,\n\n{reply}\n\nLa vostra richiesta: «{problem}»" + sign },
  milestoneLate: { subject: "{title}: nuova data {due}", body: "Buongiorno {name},\n\n{title} doveva essere pronto il {was}: siamo in ritardo, ce ne scusiamo. La nuova data è il {due}. Seguiamo il lavoro ogni giorno e vi scriviamo appena è pronto.\n{link}\n\nDomande? Rispondete pure a questa email." + sign },
  progressUpdate: { subject: "{title}: a che punto siamo", body: "Buongiorno {name},\n\nun aggiornamento su {title}: {done} di {total} passi sono fatti. Il prossimo: {next}. La consegna resta prevista per il {due}.\n{link}\n\nDomande? Rispondete pure a questa email." + sign },
  updateAsked: { subject: "Il cliente chiede un aggiornamento: {title}", body: "Ciao {name},\n\nil cliente di «{title}» chiede a che punto siete. Scrivete due righe nella stanza del progetto entro un giorno lavorativo (cosa è fatto, cosa manca, la data):\n{link}" + sign },
  projectDone: { subject: "Progetto completato: {title}", body: "Buongiorno {name},\n\n{title} è completato. Il riepilogo (cosa abbiamo consegnato, i file, le date) è nella vostra area.\n\nCom'è andata? Un voto da 1 a 5 ci aiuta a migliorare:\n{link}{next}" + sign },
  ratingReminder: { subject: "Com'è andata con {title}?", body: "Buongiorno {name},\n\nbasta un clic: un voto da 1 a 5 per {title} ci dice cosa migliorare.\n{link}" + sign },
  agentOrderConfirm: { subject: "Il vostro agente vuole ordinare: {title}", body: "Buongiorno {name},\n\nl'agente collegato con la chiave «{key}» vuole ordinare {title} per {setup}{monthly}.{note}\n\nNon parte nulla finché una persona della vostra azienda non conferma. Confermate o rifiutate qui (entro 7 giorni):\n{link}" + sign },
  contractReminder: { subject: "Promemoria: il contratto per {title} aspetta la vostra firma", body: "Buongiorno {name},\n\nil contratto per {title} non è ancora firmato. Bastano due minuti con un codice via email:\n{link}\n\nSenza firma chiudiamo l'ordine il {date}, senza alcun costo." + sign },
  orderExpired: { subject: "Abbiamo chiuso l'ordine {title}", body: "Buongiorno {name},\n\nl'ordine {title} è rimasto senza {what} per 14 giorni, quindi l'abbiamo chiuso. Non vi è stato addebitato nulla.\nPotete riordinare quando volete: {link}" + sign },
  orderCancelled: { subject: "Ordine annullato: {title}", body: "Buongiorno {name},\n\nabbiamo annullato {title} come richiesto.{refund}\n\nSe è stato un errore, rispondete a questa email." + sign },
  cancelRequested: { subject: "Richiesta di annullamento ricevuta: {title}", body: "Buongiorno {name},\n\nabbiamo ricevuto la richiesta di annullare {title}. Vi rispondiamo entro un giorno lavorativo con la proposta di rimborso.\n{link}" + sign },
  cancelDeclined: { subject: "Sulla vostra richiesta di annullamento: {title}", body: "Buongiorno {name},\n\nabbiamo esaminato la richiesta di annullare {title} e continuiamo il lavoro.{note}\n\nSe volete parlarne, rispondete a questa email.\n{link}" + sign },
  jobCancelled: { subject: "Incarico annullato: {title}", body: "Buongiorno {name},\n\nil cliente ha annullato il progetto {title}: l'incarico non è più attivo. Il lavoro già consegnato e accettato vi viene pagato come previsto.\n{link}" + sign },
  reviewExtended: { subject: "Più tempo per la verifica: {title}", body: "Buongiorno {name},\n\navete 7 giorni in più per verificare {title}: ora fino al {auto}.\n{link}" + sign },
  accountExists: { subject: "Avete già un account da noi", body: "Buongiorno {name},\n\nqualcuno (probabilmente voi) ha provato a creare un account con questa email, ma ne avete già uno. Non abbiamo creato nulla di nuovo.\n\nAccedete qui:\n{login}\n\nPassword dimenticata? Sceglietene una nuova qui:\n{reset}\n\nSe non siete stati voi, ignorate questa email." + sign },
  invite: { subject: "La vostra area {company} è pronta", body: "Buongiorno {name},\n\nla vostra area è pronta. Scegliete la password qui (valido 7 giorni):\n{link}" + sign },
  projectStarted: { subject: "Pagamento ricevuto: il progetto «{title}» è partito", body: "Buongiorno {name},\n\ngrazie, abbiamo ricevuto il pagamento. Il progetto «{title}» ({code}) è partito; pronto previsto entro il {due}.\n\n{needs}\n\nLo seguite e ci scrivete qui:\n{link}" + sign },
  inputsReminder: { subject: "Ci serve ancora qualcosa per «{title}»", body: "Buongiorno {name},\n\nper andare avanti con «{title}» ci manca ancora:\n{needs}\n\nFinché non arriva, il lavoro resta fermo. Basta scriverlo o caricarlo nella chat della vostra area:\n{link}" + sign },
  satisfaction: { subject: "Un mese con «{product}»: siete soddisfatti?", body: "Buongiorno {name},\n\n«{product}» lavora per voi da un mese. Basta un clic:\n\n👍 Sì, va bene: {good}\n😐 Così così: {ok}\n👎 No: {bad}\n\nSe qualcosa non va, lo sistemiamo." + sign },
  accessRevoked: { subject: "Accesso a {system} cancellato: cambiate la password", body: "Buongiorno {name},\n\nil lavoro su «{title}» è terminato. L'accesso a {system} che ci avevate dato è stato cancellato dalla nostra cassaforte digitale.\n\nPer sicurezza, cambiate ora quella password o chiave." + sign },
  orderReceived: { subject: "Ordine ricevuto: {title}", body: "Buongiorno {name},\n\nabbiamo ricevuto il vostro ordine «{title}». {next}\n\nLo seguite qui:\n{link}" + sign },
  orderReceivedNew: { subject: "Ordine ricevuto: {title}", body: "Buongiorno {name},\n\nabbiamo ricevuto il vostro ordine «{title}». {next}\n\nLa vostra area è pronta. Scegliete la password qui (valido 7 giorni):\n{link}" + sign },
  contract: { subject: "Contratto pronto da firmare: {title}", body: "Buongiorno {name},\n\nil contratto per «{title}» è pronto. Lo leggete e firmate qui con un codice che vi mandiamo per email:\n{link}\n\nDopo la firma vi inviamo la richiesta di anticipo ({deposit}) e partiamo." + sign },
  code: { subject: "Codice di firma: {code}", body: "Il vostro codice per {what} è {code}.\nVale 15 minuti. Se non l'avete chiesto voi, ignorate questa email." + sign },
  invoice: { subject: "Richiesta di pagamento {amount} – {title}", body: "Buongiorno {name},\n\nvi inviamo la richiesta di pagamento per «{title}».\n\nImporto: {amount}\nScadenza: {due}\nBeneficiario: {holder}\nIBAN: {iban}\nCausale: {reference}\n\nPer pagare dal telefono con il QR:\n{link}" + sign },
  reminder1: { subject: "Promemoria: {amount} in scadenza il {due}", body: "Buongiorno {name},\n\nvi ricordiamo il pagamento di {amount} ({title}) in scadenza il {due}. Causale: {reference}.\n{link}" + sign },
  reminder2: { subject: "Pagamento scaduto: {amount}", body: "Buongiorno {name},\n\nil pagamento di {amount} ({title}) è scaduto il {due}. Se avete già pagato, grazie e ignorate questo messaggio.\n{link}" + sign },
  reminder3: { subject: "Sollecito: {amount} scaduto da una settimana", body: "Buongiorno {name},\n\nil pagamento di {amount} ({title}) è scaduto da una settimana. Dal ritardo decorrono gli interessi del D.Lgs. 231/2002 e l'indennizzo di 40 €, come da contratto.\n{link}" + sign },
  reminder4: { subject: "Ultimo sollecito prima della sospensione: {amount}", body: "Buongiorno {name},\n\nil pagamento di {amount} ({title}) è scaduto da due settimane. Senza pagamento entro 3 giorni lavorativi sospenderemo il servizio, come previsto dal contratto. Rispondete pure a questa email se c'è un problema.\n{link}" + sign },
  issued: { subject: "Fattura {number}", body: "Buongiorno {name},\n\ngrazie per il pagamento. La fattura {number} di {amount} è nella vostra area e arriva anche tramite SdI.\n{link}" + sign },
  approval: { subject: "Da verificare: {title}", body: "Buongiorno {name},\n\n{title} è pronto. Verificatelo e confermate, oppure diteci cosa cambiare:\n{link}" + sign },
  approvalReminder: { subject: "Promemoria: {title} aspetta il vostro OK", body: "Buongiorno {name},\n\n{title} aspetta la vostra verifica da {hours} ore. Basta un clic:\n{link}\n\nSe non riceviamo risposta, il {auto} la fase vale come accettata (come da contratto)." + sign },
  offer: { subject: "Nuovo lavoro per te: {title}", body: "Ciao {name},\n\nc'è un nuovo lavoro che fa per te: {title} ({pay}). Guardalo e accetta se ti va:\n{link}" + sign },
  accepted: { subject: "Lavoro accettato: {title}", body: "Ciao {name},\n\n«{title}» è stato accettato. Il pagamento è previsto entro il {due}.\n{link}" + sign },
  changes: { subject: "Modifiche richieste: {title}", body: "Ciao {name},\n\nper «{title}» servono alcune modifiche:\n{note}\n{link}" + sign },
  partnerContract: { subject: "Benvenuto in {company}: accordo da firmare", body: "Ciao {name},\n\nbenvenuto! Prima del primo lavoro firma l'accordo quadro (con riservatezza) qui:\n{link}\n\nScegli prima la tua password: {invite}" + sign },
  payout: { subject: "Pagamento inviato: {amount}", body: "Ciao {name},\n\nabbiamo inviato {amount} per «{title}».\n{link}" + sign },
  fileShared: { subject: "Nuovo file da noi: {file}", body: "Ciao {name},\n\nvi abbiamo inviato «{file}» nella vostra area.{note}\n{link}" + sign },
  leadConfirm: { subject: "Confermate la vostra iscrizione", body: "Buongiorno,\n\nper ricevere {what}, confermate con un clic:\n{link}\n\nSe non siete stati voi, ignorate questa email." + sign },
  deadlineReminder: { subject: "Tra {days} giorni: {title}", body: "Buongiorno,\n\ncome richiesto, vi ricordiamo la scadenza del {date}: {title}.\n{what}\n\nCosa possiamo fare noi: {offer}\nTutte le scadenze del vostro settore: {link}\n\nNon volete più questi promemoria? {unsubscribe}" + sign },
  monthlyReport: { subject: "I vostri risultati di {month}: {eur}", body: "Buongiorno {name},\n\na {month} il servizio vi ha portato {eur} (canone {fee}). Dall'inizio: {total}.\n\nIl dettaglio, mese per mese, è nella vostra area:\n{link}\n\nC'è qualcosa da migliorare? Rispondete pure a questa email." + sign },
  autoAccepted: { subject: "Fase accettata: {title}", body: "Buongiorno {name},\n\n{title} è stata consegnata 7 giorni fa e, senza risposta, ora vale come accettata (come da contratto). Se qualcosa non va, scriveteci nella vostra area: lo correggiamo.\n{link}" + sign },
  serviceChecked: { subject: "Controllo mensile fatto: {product}", body: "Buongiorno {name},\n\nabbiamo fatto il controllo di {month} ({title}): tutto verificato e regolato. I risultati del mese arrivano a inizio mese prossimo; qualcosa da cambiare? Scriveteci nella vostra area.\n{link}" + sign },
  renewalDue: { subject: "Scadenza contratto: {title}", body: "Buongiorno {name},\n\nnella Persona della vostra azienda il contratto «{title}» ha la scadenza per la disdetta il {date}{amount}. Se volete cambiarlo o rinegoziarlo, adesso è il momento: scriveteci nella vostra area e ci pensiamo noi.\n{link}" + sign },
  cancelConfirm: { subject: "Disdetta ricevuta: {product}", body: "Buongiorno {name},\n\nabbiamo ricevuto la disdetta di {product}. Il servizio continua fino al {ends}, poi si ferma senza altri addebiti. Ci dispiace vedervi andare: se cambiate idea o possiamo rimediare a qualcosa, scriveteci nella vostra area.\n{link}" + sign },
  recruitInvite: { subject: "Abbiamo lavoro per voi: {skill}", body: "Buongiorno {name},\n\nqualche tempo fa vi siete candidati come partner. Ora cerchiamo proprio {skill}: compiti chiari, pagati a risultato accettato, pagamenti rapidi. Se vi interessa, ricandidatevi in due minuti:\n{link}" + sign },
  callBooking: { subject: "Vi richiamiamo: oppure scegliete voi l'orario", body: "Buongiorno,\n\ngrazie per il check-up e per la richiesta di chiamata. Vi richiamiamo appena possibile, entro un giorno lavorativo.\n\nPreferite un orario preciso? Sceglietelo qui con un clic (20 minuti, gratuito):\n{link}" + sign },
  buyerList: { subject: "I vostri possibili acquirenti ({site})", body: "Buongiorno,\n\necco i possibili acquirenti che abbiamo trovato per {site}:\n\n{list}\n\nIn una chiamata gratuita di 20 minuti vi mostriamo la lista completa, il primo messaggio per ciascuno e come recuperiamo prima i vostri preventivi senza risposta. Scegliete l'orario qui:\n{link}" + sign },
  meetingBooked: { subject: "Chiamata confermata: {when}", body: "Buongiorno,\n\nla vostra chiamata gratuita di {minutes} minuti è confermata per {when} (ora italiana). Vi chiamiamo al numero che ci avete lasciato; se non ce l'abbiamo, rispondete a questa email con il numero.\n\nServe un altro orario? Rispondete pure a questa email." + sign },
  newsletter: { subject: "{subject}", body: "{body}\n\nFate il check-up gratuito (3 minuti): {link}\n\n—\nRicevete questa email perché vi siete iscritti al nostro brief settimanale. Disiscrizione con un clic: {unsubscribe}" + sign },
};

const en: T = {
  invoiceOnline: { subject: "Payment request {amount} – {title}", body: "Hello {name},\n\nhere is the payment request for \"{title}\".\n\nAmount: {amount}\nDue: {due}\nReference: {reference}\n\nPay online in a minute (card, Apple Pay, Google Pay):\n{pay}\n\nOr by bank transfer:\n\nPayee: {holder}\nIBAN: {iban}\nReference: {reference}" + sign },
  chargeFailed: { subject: "Payment did not go through: {amount}", body: "Hello {name},\n\nwe could not charge {amount} ({title}) to your saved card. Please pay online here:\n{pay}\n\nOr by bank transfer:\n\nPayee: {holder}\nIBAN: {iban}\nReference: {reference}" + sign },
  paymentReceived: { subject: "Payment received: {amount}", body: "Hello {name},\n\nthank you: we have received your payment for \"{title}\".\n\nAmount: {amount}\nReference: {reference}\n\nThe invoice follows in your area:\n{link}" + sign },
  marketAgentFound: { subject: "Your agent found {n} results: {agent}", body: "Hi {name},\n\nyour marketplace agent (\"{agent}\") found {n} listings or tenders that fit, with its reasons. Have a look and say \"interested\" or \"not for us\". Prices and commitments always wait for you.\n{link}" + sign },
  exchangeMatch: { subject: "A company fits: {title}", body: "Hi {name},\n\nwe found a company that fits \"{title}\". See what it offers or needs (its name stays private) and say yes or no. Only when both sides say yes do we connect you.\n{link}" + sign },
  exchangeConnected: { subject: "You are connected: {title}", body: "Hi {name},\n\nboth sides said yes to \"{title}\". Talk in the private room: automatic translation, contacts protected, nothing binding without your own click.\n{link}" + sign },
  exchangeExpiring: { subject: "Still needed? {title}", body: "Hi {name},\n\nyour post \"{title}\" expires in a few days. If it is still needed, keep it open with one click; otherwise there is nothing to do.\n{link}" + sign },
  exchangeClaim: { subject: "Confirm your post: {title}", body: "Hi {name},\n\nsomeone posted \"{title}\" on our site with this email. If it was you, sign in with your account and confirm it here; otherwise ignore this email and it will be deleted.\n{link}" + sign },
  guestInvite: { subject: "A request for you: {title}", body: "Hello {name},\n\na company is looking for a supplier and thinks you can help:\n\n\"{need}\"\n\nIf you are interested, open the link: ask questions and send your offer without making an account. The company's name stays private until a deal, and so does yours. If it is not for you, one click and we will not write again.\n{link}\n\nThe link works for {days} days.\nWhy you get this email: {source}" + sign },
  guestReminder: { subject: "Still interested? {title}", body: "Hello {name},\n\na few days ago we sent you this request: \"{title}\". The company is still waiting for offers. If you are interested, open the (new) link; if it is not for you, one click and we will not write again.\n{link}\n\nWhy you get this email: {source}" + sign },
  guestCode: { subject: "Your code: {code}", body: "Hello {name},\n\nyour code to open the room is {code}. It works for {minutes} minutes. If you did not ask for it, ignore this email." + sign },
  guestQuiet: { subject: "Still interested? {title}", body: "Hello {name},\n\nnobody has written in the room \"{title}\" for a while. If you are still interested, write a message; otherwise the room closes for you in {days} days and your details are deleted.\n{link}" + sign },
  buyersReady: { subject: "First message ready for {buyer}", body: "Hi {name},\n\nwe checked the first message to {buyer}: you can send it yourself, from your own LinkedIn or by phone. Then mark what happened.\n{link}" + sign },
  roomNda: { subject: "NDA to sign: {room}", body: "Hi {name},\n\nthe other side signed the confidentiality agreement (NDA) in the room \"{room}\". Sign it with one click to open confidential files between you.\n{link}" + sign },
  trustResult: { subject: "Your company check: {result}", body: "Hi {name},\n\n{result}.{note}\n\nYour level now: {level}. All details:\n{link}" + sign },
  roomMessage: { subject: "New message: {room}", body: "Hi {name},\n\nyou have a new message in the room \"{room}\".\n{link}{reply}" + sign },
  roomInvite: { subject: "New request for offers: {room}", body: "Hi {name},\n\na company is looking for: \"{room}\". If you can do it, send your offer in the room (price, type, days, what is included). The company's name stays private, and so does yours.\n{link}" + sign },
  appLive: { subject: "Ready for you: {app}", body: "Hi {name},\n\n\"{app}\" is ready. You find it under \"My apps\" and it opens with your usual login. If you want anything changed, tell us in the chat.\n{link}" + sign },
  accessShared: { subject: "{from} shares data with you", body: "Hello,\n\n{from} gives you read-only access to the data you need for: {purpose}.\nThe link is private and works until {date}:\n{link}\n\nNo account is needed. If this is not for you, ignore this email." + sign },
  accessOpened: { subject: "{provider} opened the data you shared", body: "Hi {name},\n\n{provider} has just opened the data you shared (access valid until {date}). The access log shows every opening and you can stop access at any moment.\n{link}" + sign },
  customReceived: { subject: "We have received your request", body: "Hello,\n\nthank you for describing your problem:\n\"{problem}\"\n\nWe will answer within one working day ({due}) with the next step: a fixed-price diagnosis offer, the listed solution that already covers it, or a clear explanation if it is outside what we do.\n\nYou can add details by replying to this email." + sign },
  investorReceived: { subject: "We have received your interest", body: "Hello {name},\n\nthank you for your interest in what we are building. We will answer you personally within two working days ({due}) to arrange a first conversation.\n\nTo be clear: at this stage we do not offer shares and do not collect money. We share information and documents after a call and a confidentiality agreement.\n\nYou can add details by replying to this email." + sign },
  customReply: { subject: "Our answer to your request", body: "Hello,\n\n{reply}\n\nYour request: \"{problem}\"" + sign },
  milestoneLate: { subject: "{title}: new date {due}", body: "Hello {name},\n\n{title} was due on {was}: we are late, and we are sorry. The new date is {due}. We follow the work every day and write as soon as it is ready.\n{link}\n\nQuestions? Just reply to this email." + sign },
  progressUpdate: { subject: "{title}: where we are", body: "Hello {name},\n\nan update on {title}: {done} of {total} steps are done. Next: {next}. Delivery is still planned for {due}.\n{link}\n\nQuestions? Just reply to this email." + sign },
  updateAsked: { subject: "The customer asks for an update: {title}", body: "Hi {name},\n\nthe customer of \"{title}\" asks where things stand. Write two lines in the project room within one working day (what is done, what is left, the date):\n{link}" + sign },
  projectDone: { subject: "Project complete: {title}", body: "Hello {name},\n\n{title} is complete. The summary (what we delivered, the files, the dates) is in your area.\n\nHow did it go? A rating from 1 to 5 helps us improve:\n{link}{next}" + sign },
  ratingReminder: { subject: "How did {title} go?", body: "Hello {name},\n\none click is enough: a rating from 1 to 5 for {title} tells us what to improve.\n{link}" + sign },
  agentOrderConfirm: { subject: "Your agent wants to order: {title}", body: "Hello {name},\n\nthe agent connected with the key “{key}” wants to order {title} for {setup}{monthly}.{note}\n\nNothing starts until a person at your company confirms. Confirm or decline here (within 7 days):\n{link}" + sign },
  contractReminder: { subject: "Reminder: the contract for {title} is waiting for your signature", body: "Hello {name},\n\nthe contract for {title} is not signed yet. It takes two minutes with a code by email:\n{link}\n\nWithout a signature we close the order on {date}, at no cost." + sign },
  orderExpired: { subject: "We closed your order {title}", body: "Hello {name},\n\nyour order {title} has waited 14 days without {what}, so we closed it. Nothing was charged.\nYou can order again any time: {link}" + sign },
  orderCancelled: { subject: "Order cancelled: {title}", body: "Hello {name},\n\nwe cancelled {title} as you asked.{refund}\n\nIf this was a mistake, just reply to this email." + sign },
  cancelRequested: { subject: "We received your cancel request: {title}", body: "Hello {name},\n\nwe received your request to cancel {title}. We answer within one working day with what we refund.\n{link}" + sign },
  cancelDeclined: { subject: "About your cancel request: {title}", body: "Hello {name},\n\nwe looked at your request to cancel {title} and are continuing the work.{note}\n\nIf you want to talk about it, just reply to this email.\n{link}" + sign },
  jobCancelled: { subject: "Job cancelled: {title}", body: "Hello {name},\n\nthe customer cancelled the project {title}, so the job is no longer active. Work you already delivered and we accepted is paid as agreed.\n{link}" + sign },
  reviewExtended: { subject: "More time to check: {title}", body: "Hello {name},\n\nyou have 7 more days to check {title}: now until {auto}.\n{link}" + sign },
  accountExists: { subject: "You already have an account with us", body: "Hello {name},\n\nsomeone (probably you) tried to create an account with this email, but you already have one. We did not create anything new.\n\nSign in here:\n{login}\n\nForgot your password? Choose a new one here:\n{reset}\n\nIf this was not you, ignore this email." + sign },
  invite: { subject: "Your {company} area is ready", body: "Hello {name},\n\nyour area is ready. Choose your password here (valid 7 days):\n{link}" + sign },
  projectStarted: { subject: "Payment received: your project \"{title}\" has started", body: "Hello {name},\n\nthank you, we have received your payment. Your project \"{title}\" ({code}) has started; planned ready by {due}.\n\n{needs}\n\nFollow it and write to us here:\n{link}" + sign },
  inputsReminder: { subject: "We still need something for \"{title}\"", body: "Hello {name},\n\nto move on with \"{title}\" we still need:\n{needs}\n\nUntil it arrives the work stays on hold. Just write it or upload it in the chat of your area:\n{link}" + sign },
  satisfaction: { subject: "One month of \"{product}\": are you happy with it?", body: "Hello {name},\n\n\"{product}\" has been working for you for a month. One click is enough:\n\n👍 Yes, it works well: {good}\n😐 So-so: {ok}\n👎 No: {bad}\n\nIf something is wrong, we fix it." + sign },
  accessRevoked: { subject: "Access to {system} deleted: please change the password", body: "Hello {name},\n\nthe work on \"{title}\" has ended. The access to {system} you gave us has been deleted from our secure vault.\n\nFor your safety, please change that password or key now." + sign },
  orderReceived: { subject: "Order received: {title}", body: "Hello {name},\n\nwe have received your order \"{title}\". {next}\n\nFollow it here:\n{link}" + sign },
  orderReceivedNew: { subject: "Order received: {title}", body: "Hello {name},\n\nwe have received your order \"{title}\". {next}\n\nYour area is ready. Choose your password here (valid 7 days):\n{link}" + sign },
  contract: { subject: "Contract ready to sign: {title}", body: "Hello {name},\n\nthe contract for \"{title}\" is ready. Read and sign it here with a code we email you:\n{link}\n\nAfter signing we send the deposit request ({deposit}) and start." + sign },
  code: { subject: "Signing code: {code}", body: "Your code to {what} is {code}.\nIt is valid for 15 minutes. If you did not ask for it, ignore this email." + sign },
  invoice: { subject: "Payment request {amount} – {title}", body: "Hello {name},\n\nhere is the payment request for \"{title}\".\n\nAmount: {amount}\nDue: {due}\nPayee: {holder}\nIBAN: {iban}\nReference: {reference}\n\nTo pay from your phone with the QR code:\n{link}" + sign },
  reminder1: { subject: "Reminder: {amount} due on {due}", body: "Hello {name},\n\na reminder that {amount} ({title}) is due on {due}. Reference: {reference}.\n{link}" + sign },
  reminder2: { subject: "Payment overdue: {amount}", body: "Hello {name},\n\nthe payment of {amount} ({title}) was due on {due}. If you have already paid, thank you and please ignore this.\n{link}" + sign },
  reminder3: { subject: "Reminder: {amount} a week overdue", body: "Hello {name},\n\nthe payment of {amount} ({title}) is a week overdue. Late-payment interest and the €40 compensation apply as agreed.\n{link}" + sign },
  reminder4: { subject: "Final reminder before suspension: {amount}", body: "Hello {name},\n\nthe payment of {amount} ({title}) is two weeks overdue. Without payment within 3 working days we will suspend the service as the contract allows. Reply to this email if there is a problem.\n{link}" + sign },
  issued: { subject: "Invoice {number}", body: "Hello {name},\n\nthank you for your payment. Invoice {number} for {amount} is in your area.\n{link}" + sign },
  approval: { subject: "Ready for your check: {title}", body: "Hello {name},\n\n{title} is ready. Check it and accept, or tell us what to change:\n{link}" + sign },
  approvalReminder: { subject: "Reminder: {title} waits for your OK", body: "Hello {name},\n\n{title} has been waiting for your check for {hours} hours. One click is enough:\n{link}\n\nIf we hear nothing, the step counts as accepted on {auto} (as in the contract)." + sign },
  offer: { subject: "New job for you: {title}", body: "Hi {name},\n\nthere is a new job that fits you: {title} ({pay}). Have a look and accept if you like:\n{link}" + sign },
  accepted: { subject: "Work accepted: {title}", body: "Hi {name},\n\n\"{title}\" was accepted. Payment is due by {due}.\n{link}" + sign },
  changes: { subject: "Changes requested: {title}", body: "Hi {name},\n\n\"{title}\" needs a few changes:\n{note}\n{link}" + sign },
  partnerContract: { subject: "Welcome to {company}: agreement to sign", body: "Hi {name},\n\nwelcome! Before your first job, sign the framework agreement (with NDA) here:\n{link}\n\nFirst choose your password: {invite}" + sign },
  payout: { subject: "Payment sent: {amount}", body: "Hi {name},\n\nwe sent {amount} for \"{title}\".\n{link}" + sign },
  fileShared: { subject: "New file from us: {file}", body: "Hi {name},\n\nwe sent you \"{file}\" in your workspace.{note}\n{link}" + sign },
  leadConfirm: { subject: "Please confirm your subscription", body: "Hello,\n\nto receive {what}, confirm with one click:\n{link}\n\nIf this was not you, ignore this email." + sign },
  deadlineReminder: { subject: "In {days} days: {title}", body: "Hello,\n\nas you asked, a reminder of the deadline on {date}: {title}.\n{what}\n\nHow we can help: {offer}\nAll deadlines for your trade: {link}\n\nNo more reminders? {unsubscribe}" + sign },
  monthlyReport: { subject: "Your results for {month}: {eur}", body: "Hello {name},\n\nin {month} the service brought you {eur} (fee {fee}). Since the start: {total}.\n\nThe details, month by month, are in your area:\n{link}\n\nAnything we should improve? Just reply to this email." + sign },
  autoAccepted: { subject: "Step accepted: {title}", body: "Hello {name},\n\n{title} was delivered 7 days ago and, without an answer, now counts as accepted (as in the contract). If anything is wrong, tell us in your area and we fix it.\n{link}" + sign },
  serviceChecked: { subject: "Monthly check done: {product}", body: "Hello {name},\n\nwe did the {month} check ({title}): everything checked and tuned. Your monthly results follow early next month; anything to change? Tell us in your area.\n{link}" + sign },
  renewalDue: { subject: "Contract deadline: {title}", body: "Hello {name},\n\nin your company's Persona, the contract \"{title}\" has its notice deadline on {date}{amount}. If you want to change or renegotiate it, now is the time: tell us in your area and we take care of it.\n{link}" + sign },
  cancelConfirm: { subject: "Notice received: {product}", body: "Hello {name},\n\nwe received your notice for {product}. The service runs until {ends}, then stops with no further charges. We are sorry to see you go: if you change your mind or we can put something right, tell us in your area.\n{link}" + sign },
  recruitInvite: { subject: "We have work for you: {skill}", body: "Hello {name},\n\nyou applied as a partner a while ago. We now need exactly {skill}: clear tasks, paid per accepted result, fast payouts. If you are interested, apply again in two minutes:\n{link}" + sign },
  callBooking: { subject: "We will call you, or pick the time yourself", body: "Hello,\n\nthank you for the check-up and for asking for a call. We call you back as soon as we can, within one working day.\n\nPrefer a fixed time? Pick one here with one click (20 minutes, free):\n{link}" + sign },
  buyerList: { subject: "Your possible buyers ({site})", body: "Hello,\n\nhere are the possible buyers we found for {site}:\n\n{list}\n\nIn a free 20-minute call we show you the full list, the first message for each one, and how we first win back your unanswered quotes. Pick a time here:\n{link}" + sign },
  meetingBooked: { subject: "Call booked: {when}", body: "Hello,\n\nyour free {minutes}-minute call is booked for {when} (Italian time). We call you on the number you gave us; if we do not have it, reply to this email with your number.\n\nNeed another time? Just reply to this email." + sign },
  newsletter: { subject: "{subject}", body: "{body}\n\nTake the free 3-minute check-up: {link}\n\n—\nYou get this because you subscribed to our weekly brief. Unsubscribe with one click: {unsubscribe}" + sign },
};

const de: T = {
  invoiceOnline: { subject: "Zahlungsaufforderung {amount} – {title}", body: "Guten Tag {name},\n\nanbei die Zahlungsaufforderung für „{title}“.\n\nBetrag: {amount}\nFällig am: {due}\nReferenz: {reference}\n\nIn einer Minute online bezahlen (Karte, Apple Pay, Google Pay):\n{pay}\n\nOder per Überweisung:\n\nEmpfänger: {holder}\nIBAN: {iban}\nVerwendungszweck: {reference}" + sign },
  chargeFailed: { subject: "Zahlung fehlgeschlagen: {amount}", body: "Guten Tag {name},\n\nwir konnten {amount} ({title}) nicht von Ihrer gespeicherten Karte abbuchen. Bitte hier online bezahlen:\n{pay}\n\nOder per Überweisung:\n\nEmpfänger: {holder}\nIBAN: {iban}\nVerwendungszweck: {reference}" + sign },
  paymentReceived: { subject: "Zahlung erhalten: {amount}", body: "Guten Tag {name},\n\nvielen Dank: Wir haben Ihre Zahlung für „{title}“ erhalten.\n\nBetrag: {amount}\nReferenz: {reference}\n\nDie Rechnung folgt in Ihrem Bereich:\n{link}" + sign },
  marketAgentFound: { subject: "Ihr Agent hat {n} Treffer: {agent}", body: "Hallo {name},\n\nIhr Agent im Marktplatz („{agent}“) hat {n} passende Einträge oder Ausschreibungen gefunden, mit Begründung. Sehen Sie sie sich an und sagen Sie \"Interesse\" oder \"nichts für uns\". Preise und Zusagen warten immer auf Sie.\n{link}" + sign },
  exchangeMatch: { subject: "Ein Unternehmen passt: {title}", body: "Hallo {name},\n\nwir haben ein Unternehmen gefunden, das zu „{title}“ passt. Sehen Sie, was es anbietet oder sucht (der Name bleibt vertraulich), und sagen Sie Ja oder Nein. Erst wenn beide Seiten Ja sagen, verbinden wir Sie.\n{link}" + sign },
  exchangeConnected: { subject: "Sie sind verbunden: {title}", body: "Hallo {name},\n\nbeide Seiten haben bei „{title}“ Ja gesagt. Sprechen Sie im privaten Raum: automatische Übersetzung, geschützte Kontakte, nichts Verbindliches ohne Ihren eigenen Klick.\n{link}" + sign },
  exchangeExpiring: { subject: "Noch aktuell? {title}", body: "Hallo {name},\n\nIhr Eintrag „{title}“ läuft in wenigen Tagen ab. Wenn er noch aktuell ist, halten Sie ihn mit einem Klick offen; sonst müssen Sie nichts tun.\n{link}" + sign },
  exchangeClaim: { subject: "Bestätigen Sie Ihren Eintrag: {title}", body: "Hallo {name},\n\njemand hat „{title}“ mit dieser E-Mail auf unserer Website eingestellt. Wenn Sie es waren, melden Sie sich an und bestätigen Sie ihn hier; sonst ignorieren Sie diese E-Mail, und er wird gelöscht.\n{link}" + sign },
  guestInvite: { subject: "Eine Anfrage für Sie: {title}", body: "Guten Tag {name},\n\nein Unternehmen sucht einen Lieferanten und denkt, dass Sie helfen können:\n\n„{need}“\n\nWenn Sie Interesse haben, öffnen Sie den Link: Stellen Sie Fragen und senden Sie Ihr Angebot, ohne ein Konto anzulegen. Der Name des Unternehmens bleibt bis zum Abschluss vertraulich, Ihrer ebenso. Ist es nichts für Sie, genügt ein Klick und wir schreiben nicht mehr.\n{link}\n\nDer Link gilt {days} Tage.\nWarum Sie diese E-Mail erhalten: {source}" + sign },
  guestReminder: { subject: "Noch Interesse? {title}", body: "Guten Tag {name},\n\nvor einigen Tagen haben wir Ihnen diese Anfrage gesendet: „{title}“. Das Unternehmen wartet noch auf Angebote. Bei Interesse öffnen Sie den (neuen) Link; ist es nichts für Sie, genügt ein Klick und wir schreiben nicht mehr.\n{link}\n\nWarum Sie diese E-Mail erhalten: {source}" + sign },
  guestCode: { subject: "Ihr Code: {code}", body: "Guten Tag {name},\n\nIhr Code für den Raum lautet {code}. Er gilt {minutes} Minuten. Wenn Sie ihn nicht angefordert haben, ignorieren Sie diese E-Mail." + sign },
  guestQuiet: { subject: "Noch Interesse? {title}", body: "Guten Tag {name},\n\nim Raum „{title}“ hat seit einiger Zeit niemand geschrieben. Wenn Sie noch Interesse haben, schreiben Sie eine Nachricht; sonst schließt sich der Raum in {days} Tagen für Sie und Ihre Daten werden gelöscht.\n{link}" + sign },
  buyersReady: { subject: "Erste Nachricht an {buyer} ist bereit", body: "Hallo {name},\n\nwir haben die erste Nachricht an {buyer} geprüft: Sie können sie selbst senden, über Ihr LinkedIn oder per Telefon. Dann tragen Sie ein, was passiert ist.\n{link}" + sign },
  roomNda: { subject: "NDA zu unterschreiben: {room}", body: "Hallo {name},\n\ndie andere Seite hat die Vertraulichkeitsvereinbarung (NDA) im Raum „{room}“ unterschrieben. Unterschreiben Sie mit einem Klick, um vertrauliche Dateien zwischen Ihnen zu öffnen.\n{link}" + sign },
  trustResult: { subject: "Prüfung Ihres Unternehmens: {result}", body: "Hallo {name},\n\n{result}.{note}\n\nIhre Stufe jetzt: {level}. Alle Details:\n{link}" + sign },
  roomMessage: { subject: "Neue Nachricht: {room}", body: "Hallo {name},\n\nSie haben eine neue Nachricht im Raum „{room}“.\n{link}{reply}" + sign },
  roomInvite: { subject: "Neue Angebotsanfrage: {room}", body: "Hallo {name},\n\nein Unternehmen sucht: „{room}“. Wenn Sie das übernehmen können, senden Sie Ihr Angebot im Raum (Preis, Art, Tage, Leistungsumfang). Der Name des Unternehmens bleibt vertraulich, ebenso Ihrer.\n{link}" + sign },
  appLive: { subject: "Bereit für Sie: {app}", body: "Hallo {name},\n\n„{app}“ ist bereit. Sie finden es unter „Meine Apps“; es öffnet sich mit Ihrem gewohnten Login. Wenn Sie etwas geändert haben möchten, schreiben Sie uns im Chat.\n{link}" + sign },
  accessShared: { subject: "{from} teilt Daten mit Ihnen", body: "Guten Tag,\n\n{from} gibt Ihnen Lesezugriff auf die Daten, die Sie brauchen für: {purpose}.\nDer Link ist privat und gilt bis {date}:\n{link}\n\nEin Konto ist nicht nötig. Falls Sie das nicht betrifft, ignorieren Sie diese E-Mail." + sign },
  accessOpened: { subject: "{provider} hat die geteilten Daten geöffnet", body: "Hallo {name},\n\n{provider} hat soeben die von Ihnen geteilten Daten geöffnet (Zugriff gültig bis {date}). Im Protokoll sehen Sie jeden Zugriff und können ihn jederzeit beenden.\n{link}" + sign },
  customReceived: { subject: "Wir haben Ihre Anfrage erhalten", body: "Guten Tag,\n\nvielen Dank für die Beschreibung Ihres Problems:\n„{problem}“\n\nWir antworten innerhalb eines Werktags ({due}) mit dem nächsten Schritt: einem Angebot für eine Analyse zum Festpreis, der gelisteten Lösung, die es bereits abdeckt, oder einer klaren Begründung, falls es außerhalb unseres Leistungsbereichs liegt.\n\nWeitere Details können Sie einfach als Antwort auf diese E-Mail senden." + sign },
  investorReceived: { subject: "Wir haben Ihr Interesse erhalten", body: "Guten Tag {name},\n\nvielen Dank für Ihr Interesse an unserem Vorhaben. Wir melden uns persönlich innerhalb von zwei Werktagen ({due}), um ein erstes Gespräch zu vereinbaren.\n\nZur Klarstellung: In dieser Phase bieten wir keine Anteile an und nehmen kein Geld entgegen. Informationen und Unterlagen teilen wir nach einem Gespräch und einer Vertraulichkeitsvereinbarung.\n\nWeitere Details können Sie einfach als Antwort auf diese E-Mail senden." + sign },
  customReply: { subject: "Unsere Antwort auf Ihre Anfrage", body: "Guten Tag,\n\n{reply}\n\nIhre Anfrage: „{problem}“" + sign },
  milestoneLate: { subject: "{title}: neuer Termin {due}", body: "Guten Tag {name},\n\n{title} war für den {was} geplant: wir sind im Verzug, das tut uns leid. Der neue Termin ist der {due}. Wir verfolgen die Arbeit täglich und melden uns, sobald sie fertig ist.\n{link}\n\nFragen? Antworten Sie einfach auf diese E-Mail." + sign },
  progressUpdate: { subject: "{title}: der aktuelle Stand", body: "Guten Tag {name},\n\nein Zwischenstand zu {title}: {done} von {total} Schritten sind erledigt. Als Nächstes: {next}. Die Lieferung ist weiter für den {due} geplant.\n{link}\n\nFragen? Antworten Sie einfach auf diese E-Mail." + sign },
  updateAsked: { subject: "Der Kunde bittet um einen Zwischenstand: {title}", body: "Hallo {name},\n\nder Kunde von „{title}“ fragt nach dem Stand. Schreiben Sie innerhalb eines Werktags zwei Zeilen in den Projektraum (was erledigt ist, was fehlt, der Termin):\n{link}" + sign },
  projectDone: { subject: "Projekt abgeschlossen: {title}", body: "Guten Tag {name},\n\n{title} ist abgeschlossen. Die Zusammenfassung (was wir geliefert haben, die Dateien, die Termine) finden Sie in Ihrem Bereich.\n\nWie lief es? Eine Bewertung von 1 bis 5 hilft uns, besser zu werden:\n{link}{next}" + sign },
  ratingReminder: { subject: "Wie lief {title}?", body: "Guten Tag {name},\n\nein Klick genügt: eine Bewertung von 1 bis 5 für {title} zeigt uns, was wir verbessern sollen.\n{link}" + sign },
  agentOrderConfirm: { subject: "Ihr Agent möchte bestellen: {title}", body: "Guten Tag {name},\n\nder mit dem Schlüssel „{key}“ verbundene Agent möchte {title} für {setup}{monthly} bestellen.{note}\n\nNichts startet, bevor eine Person Ihres Unternehmens bestätigt. Bestätigen oder ablehnen Sie hier (innerhalb von 7 Tagen):\n{link}" + sign },
  contractReminder: { subject: "Erinnerung: Der Vertrag für {title} wartet auf Ihre Unterschrift", body: "Guten Tag {name},\n\nder Vertrag für {title} ist noch nicht unterschrieben. Das dauert zwei Minuten mit einem Code per E-Mail:\n{link}\n\nOhne Unterschrift schließen wir den Auftrag am {date}, ohne Kosten." + sign },
  orderExpired: { subject: "Wir haben Ihren Auftrag {title} geschlossen", body: "Guten Tag {name},\n\nIhr Auftrag {title} hat 14 Tage ohne {what} gewartet, daher haben wir ihn geschlossen. Es wurde nichts berechnet.\nSie können jederzeit neu bestellen: {link}" + sign },
  orderCancelled: { subject: "Auftrag storniert: {title}", body: "Guten Tag {name},\n\nwir haben {title} wie gewünscht storniert.{refund}\n\nFalls das ein Versehen war, antworten Sie einfach auf diese E-Mail." + sign },
  cancelRequested: { subject: "Ihre Stornoanfrage ist eingegangen: {title}", body: "Guten Tag {name},\n\nwir haben Ihre Anfrage erhalten, {title} zu stornieren. Wir antworten innerhalb eines Arbeitstages mit der Erstattung.\n{link}" + sign },
  cancelDeclined: { subject: "Zu Ihrer Stornoanfrage: {title}", body: "Guten Tag {name},\n\nwir haben Ihre Anfrage, {title} zu stornieren, geprüft und arbeiten weiter.{note}\n\nWenn Sie darüber sprechen möchten, antworten Sie einfach auf diese E-Mail.\n{link}" + sign },
  jobCancelled: { subject: "Auftrag storniert: {title}", body: "Guten Tag {name},\n\nder Kunde hat das Projekt {title} storniert, der Auftrag ist nicht mehr aktiv. Bereits gelieferte und abgenommene Arbeit wird wie vereinbart bezahlt.\n{link}" + sign },
  reviewExtended: { subject: "Mehr Zeit zur Prüfung: {title}", body: "Guten Tag {name},\n\nSie haben 7 Tage mehr, um {title} zu prüfen: jetzt bis zum {auto}.\n{link}" + sign },
  accountExists: { subject: "Sie haben bereits ein Konto bei uns", body: "Guten Tag {name},\n\njemand (vermutlich Sie) wollte mit dieser E-Mail ein Konto anlegen, aber Sie haben bereits eines. Wir haben nichts Neues angelegt.\n\nHier melden Sie sich an:\n{login}\n\nPasswort vergessen? Hier wählen Sie ein neues:\n{reset}\n\nFalls Sie das nicht waren, ignorieren Sie diese E-Mail." + sign },
  invite: { subject: "Ihr {company}-Bereich ist bereit", body: "Guten Tag {name},\n\nIhr Bereich ist bereit. Wählen Sie hier Ihr Passwort (7 Tage gültig):\n{link}" + sign },
  projectStarted: { subject: "Zahlung erhalten: Ihr Projekt „{title}“ hat begonnen", body: "Guten Tag {name},\n\nvielen Dank, wir haben Ihre Zahlung erhalten. Ihr Projekt „{title}“ ({code}) hat begonnen; geplant fertig bis {due}.\n\n{needs}\n\nHier verfolgen Sie es und schreiben uns:\n{link}" + sign },
  inputsReminder: { subject: "Für „{title}“ fehlt noch etwas", body: "Guten Tag {name},\n\ndamit es mit „{title}“ weitergeht, fehlt uns noch:\n{needs}\n\nBis es da ist, ruht die Arbeit. Schreiben oder laden Sie es einfach im Chat Ihres Bereichs hoch:\n{link}" + sign },
  satisfaction: { subject: "Ein Monat „{product}“: sind Sie zufrieden?", body: "Guten Tag {name},\n\n„{product}“ arbeitet seit einem Monat für Sie. Ein Klick genügt:\n\n👍 Ja, läuft gut: {good}\n😐 Geht so: {ok}\n👎 Nein: {bad}\n\nWenn etwas nicht passt, bringen wir es in Ordnung." + sign },
  accessRevoked: { subject: "Zugang zu {system} gelöscht: bitte Passwort ändern", body: "Guten Tag {name},\n\ndie Arbeit an „{title}“ ist beendet. Der Zugang zu {system}, den Sie uns gegeben haben, wurde aus unserem sicheren Tresor gelöscht.\n\nÄndern Sie zur Sicherheit jetzt dieses Passwort oder diesen Schlüssel." + sign },
  orderReceived: { subject: "Bestellung erhalten: {title}", body: "Guten Tag {name},\n\nwir haben Ihre Bestellung „{title}“ erhalten. {next}\n\nHier verfolgen Sie den Stand:\n{link}" + sign },
  orderReceivedNew: { subject: "Bestellung erhalten: {title}", body: "Guten Tag {name},\n\nwir haben Ihre Bestellung „{title}“ erhalten. {next}\n\nIhr Bereich ist bereit. Wählen Sie hier Ihr Passwort (7 Tage gültig):\n{link}" + sign },
  contract: { subject: "Vertrag zur Unterschrift: {title}", body: "Guten Tag {name},\n\nder Vertrag für „{title}“ ist bereit. Lesen und unterschreiben Sie ihn hier mit einem Code per E-Mail:\n{link}\n\nNach der Unterschrift senden wir die Anzahlungsanforderung ({deposit}) und starten." + sign },
  code: { subject: "Signaturcode: {code}", body: "Ihr Code für {what} lautet {code}.\nEr gilt 15 Minuten. Falls Sie ihn nicht angefordert haben, ignorieren Sie diese E-Mail." + sign },
  invoice: { subject: "Zahlungsaufforderung {amount} – {title}", body: "Guten Tag {name},\n\nanbei die Zahlungsaufforderung für „{title}“.\n\nBetrag: {amount}\nFällig am: {due}\nEmpfänger: {holder}\nIBAN: {iban}\nVerwendungszweck: {reference}\n\nZum Bezahlen per Handy mit QR-Code:\n{link}" + sign },
  reminder1: { subject: "Erinnerung: {amount} fällig am {due}", body: "Guten Tag {name},\n\nzur Erinnerung: {amount} ({title}) ist am {due} fällig. Verwendungszweck: {reference}.\n{link}" + sign },
  reminder2: { subject: "Zahlung überfällig: {amount}", body: "Guten Tag {name},\n\ndie Zahlung von {amount} ({title}) war am {due} fällig. Falls schon bezahlt: danke, bitte ignorieren.\n{link}" + sign },
  reminder3: { subject: "Mahnung: {amount} seit einer Woche überfällig", body: "Guten Tag {name},\n\ndie Zahlung von {amount} ({title}) ist seit einer Woche überfällig. Verzugszinsen und die Pauschale von 40 € gelten wie vereinbart.\n{link}" + sign },
  reminder4: { subject: "Letzte Mahnung vor Aussetzung: {amount}", body: "Guten Tag {name},\n\ndie Zahlung von {amount} ({title}) ist seit zwei Wochen überfällig. Ohne Zahlung binnen 3 Arbeitstagen setzen wir den Service vertragsgemäß aus. Antworten Sie gern, falls es ein Problem gibt.\n{link}" + sign },
  issued: { subject: "Rechnung {number}", body: "Guten Tag {name},\n\ndanke für Ihre Zahlung. Rechnung {number} über {amount} liegt in Ihrem Bereich.\n{link}" + sign },
  approval: { subject: "Zur Prüfung: {title}", body: "Guten Tag {name},\n\n{title} ist fertig. Prüfen und abnehmen, oder sagen Sie uns, was zu ändern ist:\n{link}" + sign },
  approvalReminder: { subject: "Erinnerung: {title} wartet auf Ihr OK", body: "Guten Tag {name},\n\n{title} wartet seit {hours} Stunden auf Ihre Prüfung. Ein Klick genügt:\n{link}\n\nHören wir nichts, gilt die Phase am {auto} als abgenommen (laut Vertrag)." + sign },
  offer: { subject: "Neuer Auftrag für Sie: {title}", body: "Hallo {name},\n\nes gibt einen passenden Auftrag: {title} ({pay}). Ansehen und annehmen, wenn Sie möchten:\n{link}" + sign },
  accepted: { subject: "Arbeit abgenommen: {title}", body: "Hallo {name},\n\n„{title}“ wurde abgenommen. Zahlung bis {due}.\n{link}" + sign },
  changes: { subject: "Änderungen gewünscht: {title}", body: "Hallo {name},\n\nfür „{title}“ braucht es Änderungen:\n{note}\n{link}" + sign },
  partnerContract: { subject: "Willkommen bei {company}: Vertrag zur Unterschrift", body: "Hallo {name},\n\nwillkommen! Vor dem ersten Auftrag unterschreiben Sie hier den Rahmenvertrag (mit Geheimhaltung):\n{link}\n\nWählen Sie zuerst Ihr Passwort: {invite}" + sign },
  payout: { subject: "Zahlung gesendet: {amount}", body: "Hallo {name},\n\nwir haben {amount} für „{title}“ überwiesen.\n{link}" + sign },
  fileShared: { subject: "Neue Datei von uns: {file}", body: "Hallo {name},\n\nwir haben Ihnen „{file}“ in Ihren Bereich gesendet.{note}\n{link}" + sign },
  leadConfirm: { subject: "Bitte bestätigen Sie Ihre Anmeldung", body: "Guten Tag,\n\num {what} zu erhalten, bestätigen Sie mit einem Klick:\n{link}\n\nFalls Sie das nicht waren, ignorieren Sie diese E-Mail." + sign },
  deadlineReminder: { subject: "In {days} Tagen: {title}", body: "Guten Tag,\n\nwie gewünscht erinnern wir Sie an die Frist am {date}: {title}.\n{what}\n\nWie wir helfen können: {offer}\nAlle Fristen Ihrer Branche: {link}\n\nKeine Erinnerungen mehr? {unsubscribe}" + sign },
  monthlyReport: { subject: "Ihre Ergebnisse im {month}: {eur}", body: "Guten Tag {name},\n\nim {month} hat Ihnen der Service {eur} gebracht (Gebühr {fee}). Seit Beginn: {total}.\n\nDie Details, Monat für Monat, finden Sie in Ihrem Bereich:\n{link}\n\nGibt es etwas zu verbessern? Antworten Sie einfach auf diese E-Mail." + sign },
  autoAccepted: { subject: "Phase abgenommen: {title}", body: "Guten Tag {name},\n\n{title} wurde vor 7 Tagen geliefert und gilt ohne Antwort nun als abgenommen (laut Vertrag). Wenn etwas nicht passt, schreiben Sie uns in Ihrem Bereich; wir bessern nach.\n{link}" + sign },
  serviceChecked: { subject: "Monatliche Prüfung erledigt: {product}", body: "Guten Tag {name},\n\nwir haben die Prüfung für {month} gemacht ({title}): alles geprüft und eingestellt. Ihre Monatsergebnisse kommen Anfang nächsten Monats; etwas zu ändern? Schreiben Sie uns in Ihrem Bereich.\n{link}" + sign },
  renewalDue: { subject: "Vertragsfrist: {title}", body: "Guten Tag {name},\n\nin der Persona Ihres Unternehmens hat der Vertrag „{title}“ seine Kündigungsfrist am {date}{amount}. Wenn Sie ihn ändern oder neu verhandeln wollen, ist jetzt der Moment: schreiben Sie uns in Ihrem Bereich, wir kümmern uns darum.\n{link}" + sign },
  cancelConfirm: { subject: "Kündigung erhalten: {product}", body: "Guten Tag {name},\n\nwir haben Ihre Kündigung für {product} erhalten. Der Service läuft bis {ends} und endet dann ohne weitere Kosten. Schade, dass Sie gehen: Wenn Sie es sich anders überlegen oder wir etwas gutmachen können, schreiben Sie uns in Ihrem Bereich.\n{link}" + sign },
  recruitInvite: { subject: "Wir haben Arbeit für Sie: {skill}", body: "Guten Tag {name},\n\nSie hatten sich vor einiger Zeit als Partner beworben. Jetzt suchen wir genau {skill}: klare Aufgaben, bezahlt pro abgenommenem Ergebnis, schnelle Auszahlung. Wenn Sie Interesse haben, bewerben Sie sich in zwei Minuten erneut:\n{link}" + sign },
  callBooking: { subject: "Wir rufen Sie an, oder Sie wählen die Zeit", body: "Guten Tag,\n\ndanke für den Check und Ihre Bitte um einen Anruf. Wir rufen so bald wie möglich zurück, innerhalb eines Werktags.\n\nLieber eine feste Zeit? Wählen Sie hier mit einem Klick (20 Minuten, kostenlos):\n{link}" + sign },
  buyerList: { subject: "Ihre möglichen Käufer ({site})", body: "Guten Tag,\n\nhier sind die möglichen Käufer, die wir für {site} gefunden haben:\n\n{list}\n\nIn einem kostenlosen 20-Minuten-Gespräch zeigen wir Ihnen die ganze Liste, die erste Nachricht für jeden Käufer und wie wir zuerst Ihre unbeantworteten Angebote zurückholen. Termin wählen:\n{link}" + sign },
  meetingBooked: { subject: "Termin bestätigt: {when}", body: "Guten Tag,\n\nIhr kostenloses Gespräch von {minutes} Minuten ist für {when} (italienische Zeit) gebucht. Wir rufen Sie unter der angegebenen Nummer an; falls wir keine haben, antworten Sie bitte mit Ihrer Nummer.\n\nAndere Zeit? Antworten Sie einfach auf diese E-Mail." + sign },
  newsletter: { subject: "{subject}", body: "{body}\n\nKostenloser 3-Minuten-Check: {link}\n\n—\nSie erhalten diese E-Mail, weil Sie unseren Wochen-Brief abonniert haben. Abmelden mit einem Klick: {unsubscribe}" + sign },
};

const fa: T = {
  invoiceOnline: { subject: "درخواست پرداخت {amount} – {title}", body: "سلام {name}،\n\nدرخواست پرداخت «{title}» را برایتان می‌فرستیم.\n\nمبلغ: {amount}\nسررسید: {due}\nکد پیگیری: {reference}\n\nدر یک دقیقه آنلاین پرداخت کنید (کارت، Apple Pay، Google Pay):\n{pay}\n\nیا با انتقال بانکی:\n\nذی‌نفع: {holder}\nIBAN: {iban}\nشرح واریز: {reference}" + sign },
  chargeFailed: { subject: "پرداخت انجام نشد: {amount}", body: "سلام {name}،\n\nبرداشت {amount} ({title}) از کارت ذخیره‌شده شما انجام نشد. لطفاً از اینجا آنلاین پرداخت کنید:\n{pay}\n\nیا با انتقال بانکی:\n\nذی‌نفع: {holder}\nIBAN: {iban}\nشرح واریز: {reference}" + sign },
  paymentReceived: { subject: "پرداخت رسید: {amount}", body: "سلام {name}،\n\nممنون: پرداخت شما بابت «{title}» رسید.\n\nمبلغ: {amount}\nکد پیگیری: {reference}\n\nفاکتور در فضای شما قرار می‌گیرد:\n{link}" + sign },
  marketAgentFound: { subject: "ایجنت شما {n} مورد پیدا کرد: {agent}", body: "سلام {name}،\n\nایجنت شما در مارکت‌پلیس («{agent}») {n} آگهی یا مناقصه‌ی جور پیدا کرده، همراه با دلیل. نگاهشان کنید و «علاقه دارم» یا «به کار ما نمی‌آید» را بزنید. قیمت و تعهد همیشه منتظر شماست.\n{link}" + sign },
  exchangeMatch: { subject: "یک شرکت با شما جور است: {title}", body: "سلام {name}،\n\nشرکتی پیدا کردیم که با «{title}» جور است. ببینید چه عرضه می‌کند یا چه لازم دارد (نامش محرمانه می‌ماند) و «بله» یا «نه» بگویید. فقط وقتی هر دو طرف «بله» بگویند شما را به هم وصل می‌کنیم.\n{link}" + sign },
  exchangeConnected: { subject: "وصل شدید: {title}", body: "سلام {name}،\n\nهر دو طرف برای «{title}» «بله» گفتند. در اتاق خصوصی گفت‌وگو کنید: ترجمه‌ی خودکار، راه تماس محفوظ، و هیچ تعهدی بدون کلیک خود شما.\n{link}" + sign },
  exchangeExpiring: { subject: "هنوز لازم است؟ {title}", body: "سلام {name}،\n\nثبت شما «{title}» تا چند روز دیگر منقضی می‌شود. اگر هنوز لازم است با یک کلیک بازش نگه دارید؛ وگرنه لازم نیست کاری بکنید.\n{link}" + sign },
  exchangeClaim: { subject: "ثبت خود را تأیید کنید: {title}", body: "سلام {name}،\n\nکسی با این ایمیل «{title}» را در سایت ما ثبت کرده است. اگر خودتان بودید، با حسابتان وارد شوید و همین‌جا تأییدش کنید؛ وگرنه این ایمیل را نادیده بگیرید تا پاک شود.\n{link}" + sign },
  guestInvite: { subject: "یک درخواست برای شما: {title}", body: "سلام {name}،\n\nیک شرکت دنبال تأمین‌کننده است و فکر می‌کند شما می‌توانید کمک کنید:\n\n«{need}»\n\nاگر علاقه‌مندید، لینک را باز کنید: بدون ساختن حساب سؤال بپرسید و پیشنهادتان را بفرستید. نام شرکت تا زمان معامله محرمانه می‌ماند، نام شما هم همین‌طور. اگر مناسبتان نیست، با یک کلیک دیگر پیامی نمی‌گیرید.\n{link}\n\nاین لینک {days} روز اعتبار دارد.\nچرا این ایمیل را دریافت کرده‌اید: {source}" + sign },
  guestReminder: { subject: "هنوز علاقه‌مندید؟ {title}", body: "سلام {name}،\n\nچند روز پیش این درخواست را برایتان فرستادیم: «{title}». شرکت هنوز منتظر پیشنهاد است. اگر علاقه‌مندید، لینک (تازه) را باز کنید؛ اگر مناسبتان نیست، با یک کلیک دیگر پیامی نمی‌گیرید.\n{link}\n\nچرا این ایمیل را دریافت کرده‌اید: {source}" + sign },
  guestCode: { subject: "کد شما: {code}", body: "سلام {name}،\n\nکد ورود شما به اتاق {code} است و {minutes} دقیقه اعتبار دارد. اگر شما درخواستش نکرده‌اید، این ایمیل را نادیده بگیرید." + sign },
  guestQuiet: { subject: "هنوز علاقه‌مندید؟ {title}", body: "سلام {name}،\n\nمدتی است کسی در اتاق «{title}» چیزی ننوشته. اگر هنوز علاقه‌مندید، یک پیام بنویسید؛ وگرنه {days} روز دیگر اتاق برای شما بسته می‌شود و اطلاعاتتان پاک می‌شود.\n{link}" + sign },
  buyersReady: { subject: "پیام اول برای {buyer} آماده است", body: "سلام {name}،\n\nپیام اول برای {buyer} را بررسی کردیم: می‌توانید خودتان از لینکدین یا تلفن خودتان بفرستید. بعد ثبت کنید چه شد.\n{link}" + sign },
  roomNda: { subject: "NDA برای امضا: {room}", body: "سلام {name}،\n\nطرف مقابل توافق‌نامه‌ی محرمانگی (NDA) را در اتاق «{room}» امضا کرد. با یک کلیک امضا کنید تا فایل‌های محرمانه بین شما باز شود.\n{link}" + sign },
  trustResult: { subject: "بررسی شرکت شما: {result}", body: "سلام {name}،\n\n{result}.{note}\n\nسطح فعلی شما: {level}. همه‌ی جزئیات:\n{link}" + sign },
  roomMessage: { subject: "پیام تازه: {room}", body: "سلام {name}،\n\nدر اتاق «{room}» پیام تازه‌ای دارید.\n{link}{reply}" + sign },
  roomInvite: { subject: "درخواست پیشنهاد تازه: {room}", body: "سلام {name}،\n\nیک شرکت دنبال این است: «{room}». اگر از عهده‌اش برمی‌آیید، پیشنهادتان را در اتاق بفرستید (قیمت، نوع، تعداد روز، چه چیزهایی شامل است). نام شرکت محرمانه می‌ماند، نام شما هم.\n{link}" + sign },
  appLive: { subject: "آماده است: {app}", body: "سلام {name}،\n\n«{app}» برای شما آماده است. آن را در «برنامه‌های من» پیدا می‌کنید و با همان ورود همیشگی باز می‌شود. اگر تغییری می‌خواهید، در چت به ما بگویید.\n{link}" + sign },
  accessShared: { subject: "{from} داده‌هایی را با شما به اشتراک گذاشته است", body: "سلام،\n\n{from} به شما دسترسی فقط‌خواندنی به داده‌هایی داده که برای این کار لازم دارید: {purpose}.\nلینک خصوصی است و تا {date} کار می‌کند:\n{link}\n\nبه حساب کاربری نیازی نیست. اگر این پیام به شما مربوط نیست، نادیده‌اش بگیرید." + sign },
  accessOpened: { subject: "{provider} داده‌های اشتراکی را باز کرد", body: "سلام {name}،\n\n{provider} همین حالا داده‌هایی را که به اشتراک گذاشته بودید باز کرد (دسترسی معتبر تا {date}). در گزارش دسترسی‌ها هر بار باز شدن را می‌بینید و هر لحظه می‌توانید دسترسی را قطع کنید.\n{link}" + sign },
  customReceived: { subject: "درخواست شما را دریافت کردیم", body: "سلام،\n\nاز شرح مشکل‌تان سپاسگزاریم:\n«{problem}»\n\nظرف یک روز کاری ({due}) با گام بعدی پاسخ می‌دهیم: پیشنهاد ارزیابی با قیمت ثابت، راهکاری از فهرست که آن را حل می‌کند، یا توضیحی روشن اگر خارج از حوزه‌ی کار ما باشد.\n\nبرای افزودن جزئیات، کافی است به همین ایمیل پاسخ دهید." + sign },
  investorReceived: { subject: "علاقه‌ی شما را دریافت کردیم", body: "سلام {name}،\n\nاز علاقه‌ی شما به کاری که می‌سازیم سپاسگزاریم. ظرف دو روز کاری ({due}) شخصاً پاسخ می‌دهیم تا یک گفتگوی اول را هماهنگ کنیم.\n\nبرای شفافیت: در این مرحله سهمی عرضه نمی‌کنیم و پولی دریافت نمی‌کنیم. اطلاعات و اسناد را پس از یک گفتگو و یک توافق‌نامه‌ی محرمانگی به اشتراک می‌گذاریم.\n\nبرای افزودن جزئیات، کافی است به همین ایمیل پاسخ دهید." + sign },
  customReply: { subject: "پاسخ ما به درخواست شما", body: "سلام،\n\n{reply}\n\nدرخواست شما: «{problem}»" + sign },
  milestoneLate: { subject: "{title}: تاریخ جدید {due}", body: "سلام {name}،\n\n{title} قرار بود {was} آماده شود: دیر شده و عذر می‌خواهیم. تاریخ جدید {due} است. کار را هر روز پیگیری می‌کنیم و به محض آماده شدن خبر می‌دهیم.\n{link}\n\nسؤالی دارید؟ همین ایمیل را جواب دهید." + sign },
  progressUpdate: { subject: "{title}: کار کجاست", body: "سلام {name}،\n\nگزارش {title}: {done} قدم از {total} قدم انجام شده است. قدم بعدی: {next}. تحویل همچنان {due} است.\n{link}\n\nسؤالی دارید؟ همین ایمیل را جواب دهید." + sign },
  updateAsked: { subject: "مشتری گزارش کار می‌خواهد: {title}", body: "سلام {name}،\n\nمشتری «{title}» می‌پرسد کار کجاست. تا یک روز کاری دو خط در اتاق پروژه بنویسید (چه انجام شده، چه مانده، تاریخ):\n{link}" + sign },
  projectDone: { subject: "پروژه تکمیل شد: {title}", body: "سلام {name}،\n\n{title} تکمیل شد. خلاصه (چه تحویل دادیم، فایل‌ها، تاریخ‌ها) در پنل شماست.\n\nچطور بود؟ یک امتیاز ۱ تا ۵ به ما کمک می‌کند بهتر شویم:\n{link}{next}" + sign },
  ratingReminder: { subject: "{title} چطور بود؟", body: "سلام {name}،\n\nیک کلیک کافی است: امتیاز ۱ تا ۵ برای {title} به ما می‌گوید چه چیزی را بهتر کنیم.\n{link}" + sign },
  agentOrderConfirm: { subject: "ایجنت شما می‌خواهد سفارش دهد: {title}", body: "سلام {name}،\n\nایجنتی که با کلید «{key}» وصل است می‌خواهد {title} را به قیمت {setup}{monthly} سفارش دهد.{note}\n\nتا یک نفر از شرکت شما تأیید نکند، هیچ کاری شروع نمی‌شود. اینجا تأیید یا رد کنید (تا ۷ روز):\n{link}" + sign },
  contractReminder: { subject: "یادآوری: قرارداد {title} منتظر امضای شماست", body: "سلام {name}،\n\nقرارداد {title} هنوز امضا نشده است. با یک کد ایمیلی دو دقیقه طول می‌کشد:\n{link}\n\nاگر امضا نشود، سفارش را {date} بدون هیچ هزینه‌ای می‌بندیم." + sign },
  orderExpired: { subject: "سفارش {title} را بستیم", body: "سلام {name}،\n\nسفارش {title} چهارده روز بدون {what} مانده بود، برای همین آن را بستیم. هیچ مبلغی از شما گرفته نشد.\nهر وقت خواستید می‌توانید دوباره سفارش دهید: {link}" + sign },
  orderCancelled: { subject: "سفارش لغو شد: {title}", body: "سلام {name}،\n\n{title} را طبق درخواست شما لغو کردیم.{refund}\n\nاگر اشتباهی پیش آمده، کافی است به همین ایمیل جواب دهید." + sign },
  cancelRequested: { subject: "درخواست لغو شما رسید: {title}", body: "سلام {name}،\n\nدرخواست لغو {title} به دست ما رسید. تا یک روز کاری با مبلغ بازپرداخت جواب می‌دهیم.\n{link}" + sign },
  cancelDeclined: { subject: "درباره‌ی درخواست لغو: {title}", body: "سلام {name}،\n\nدرخواست لغو {title} را بررسی کردیم و کار ادامه پیدا می‌کند.{note}\n\nاگر می‌خواهید درباره‌اش صحبت کنیم، به همین ایمیل جواب دهید.\n{link}" + sign },
  jobCancelled: { subject: "کار لغو شد: {title}", body: "سلام {name}،\n\nمشتری پروژه‌ی {title} را لغو کرد و این کار دیگر فعال نیست. کاری که تحویل داده‌اید و پذیرفته شده، طبق توافق پرداخت می‌شود.\n{link}" + sign },
  reviewExtended: { subject: "زمان بیشتر برای بررسی: {title}", body: "سلام {name}،\n\n۷ روز بیشتر برای بررسی {title} دارید: حالا تا {auto}.\n{link}" + sign },
  accountExists: { subject: "شما از قبل نزد ما حساب دارید", body: "سلام {name}،\n\nکسی (احتمالاً خود شما) خواست با این ایمیل حساب بسازد، ولی شما از قبل حساب دارید. چیز تازه‌ای ساخته نشد.\n\nاز اینجا وارد شوید:\n{login}\n\nرمز را فراموش کرده‌اید؟ از اینجا رمز تازه بگذارید:\n{reset}\n\nاگر شما نبودید، این ایمیل را نادیده بگیرید." + sign },
  invite: { subject: "فضای شما در {company} آماده است", body: "سلام {name}،\n\nفضای شما آماده است. رمز عبورتان را اینجا انتخاب کنید (۷ روز اعتبار):\n{link}" + sign },
  projectStarted: { subject: "پرداخت رسید: پروژه «{title}» شروع شد", body: "سلام {name}،\n\nممنون، پرداخت شما رسید. پروژه «{title}» ({code}) شروع شد؛ تاریخ آماده شدن: {due}.\n\n{needs}\n\nپیگیری و پیام به ما از اینجا:\n{link}" + sign },
  inputsReminder: { subject: "برای «{title}» هنوز چیزی لازم داریم", body: "سلام {name}،\n\nبرای ادامه «{title}» هنوز این‌ها را لازم داریم:\n{needs}\n\nتا نرسد، کار متوقف می‌ماند. کافی است در چت فضای خودتان بنویسید یا بارگذاری کنید:\n{link}" + sign },
  satisfaction: { subject: "یک ماه با «{product}»: راضی هستید؟", body: "سلام {name}،\n\n«{product}» یک ماه است برای شما کار می‌کند. یک کلیک کافی است:\n\n👍 بله، خوب است: {good}\n😐 متوسط: {ok}\n👎 نه: {bad}\n\nاگر چیزی درست نیست، درستش می‌کنیم." + sign },
  accessRevoked: { subject: "دسترسی {system} پاک شد: لطفاً رمز را عوض کنید", body: "سلام {name}،\n\nکار روی «{title}» تمام شد. دسترسی {system} که به ما داده بودید از صندوق امن ما پاک شد.\n\nبرای امنیت، همین حالا آن رمز یا کلید را عوض کنید." + sign },
  orderReceived: { subject: "سفارش دریافت شد: {title}", body: "سلام {name}،\n\nسفارش «{title}» را دریافت کردیم. {next}\n\nپیگیری از اینجا:\n{link}" + sign },
  orderReceivedNew: { subject: "سفارش دریافت شد: {title}", body: "سلام {name}،\n\nسفارش «{title}» را دریافت کردیم. {next}\n\nفضای شما آماده است. رمز عبورتان را اینجا انتخاب کنید (۷ روز اعتبار):\n{link}" + sign },
  contract: { subject: "قرارداد آماده امضا: {title}", body: "سلام {name}،\n\nقرارداد «{title}» آماده است. اینجا بخوانید و با کدی که ایمیل می‌کنیم امضا کنید:\n{link}\n\nبعد از امضا درخواست پیش‌پرداخت ({deposit}) را می‌فرستیم و شروع می‌کنیم." + sign },
  code: { subject: "کد امضا: {code}", body: "کد شما برای {what}: {code}\n۱۵ دقیقه اعتبار دارد. اگر شما درخواست نکرده‌اید، این ایمیل را نادیده بگیرید." + sign },
  invoice: { subject: "درخواست پرداخت {amount} – {title}", body: "سلام {name}،\n\nدرخواست پرداخت «{title}» را برایتان می‌فرستیم.\n\nمبلغ: {amount}\nسررسید: {due}\nذی‌نفع: {holder}\nIBAN: {iban}\nشرح واریز: {reference}\n\nبرای پرداخت از گوشی با QR:\n{link}" + sign },
  reminder1: { subject: "یادآوری: {amount} سررسید {due}", body: "سلام {name}،\n\nیادآوری پرداخت {amount} ({title}) با سررسید {due}. شرح واریز: {reference}.\n{link}" + sign },
  reminder2: { subject: "پرداخت دیر شده: {amount}", body: "سلام {name}،\n\nسررسید پرداخت {amount} ({title}) {due} بود. اگر پرداخت کرده‌اید، ممنون و این پیام را نادیده بگیرید.\n{link}" + sign },
  reminder3: { subject: "پیگیری: {amount} یک هفته دیر شده", body: "سلام {name}،\n\nپرداخت {amount} ({title}) یک هفته دیر شده است. طبق قرارداد بهره دیرکرد و ۴۰ یورو هزینه وصول اضافه می‌شود.\n{link}" + sign },
  reminder4: { subject: "آخرین یادآوری پیش از توقف سرویس: {amount}", body: "سلام {name}،\n\nپرداخت {amount} ({title}) دو هفته دیر شده است. اگر تا ۳ روز کاری پرداخت نشود، طبق قرارداد سرویس متوقف می‌شود. اگر مشکلی هست جواب همین ایمیل را بدهید.\n{link}" + sign },
  issued: { subject: "فاکتور {number}", body: "سلام {name}،\n\nممنون از پرداخت شما. فاکتور {number} به مبلغ {amount} در فضای شماست.\n{link}" + sign },
  approval: { subject: "آماده بررسی: {title}", body: "سلام {name}،\n\n{title} آماده است. بررسی و تأیید کنید، یا بگویید چه چیزی تغییر کند:\n{link}" + sign },
  approvalReminder: { subject: "یادآوری: {title} منتظر تأیید شماست", body: "سلام {name}،\n\n{title} {hours} ساعت است منتظر بررسی شماست. یک کلیک کافی است:\n{link}\n\nاگر جوابی نرسد، این مرحله {auto} تأییدشده حساب می‌شود (طبق قرارداد)." + sign },
  offer: { subject: "کار تازه برای شما: {title}", body: "سلام {name}،\n\nیک کار مناسب شما هست: {title} ({pay}). ببینید و اگر خواستید قبول کنید:\n{link}" + sign },
  accepted: { subject: "کار قبول شد: {title}", body: "سلام {name}،\n\n«{title}» قبول شد. پرداخت تا {due}.\n{link}" + sign },
  changes: { subject: "اصلاح لازم است: {title}", body: "سلام {name}،\n\n«{title}» چند اصلاح لازم دارد:\n{note}\n{link}" + sign },
  partnerContract: { subject: "به {company} خوش آمدید: قرارداد برای امضا", body: "سلام {name}،\n\nخوش آمدید! پیش از اولین کار، قرارداد چارچوب (با محرمانگی) را اینجا امضا کنید:\n{link}\n\nاول رمز عبورتان را انتخاب کنید: {invite}" + sign },
  payout: { subject: "پرداخت شد: {amount}", body: "سلام {name}،\n\n{amount} برای «{title}» واریز شد.\n{link}" + sign },
  fileShared: { subject: "فایل تازه از طرف ما: {file}", body: "سلام {name}،\n\n«{file}» را در فضای کاری شما فرستادیم.{note}\n{link}" + sign },
  leadConfirm: { subject: "لطفاً عضویت را تأیید کنید", body: "سلام،\n\nبرای دریافت {what}، با یک کلیک تأیید کنید:\n{link}\n\nاگر شما نبودید، این ایمیل را نادیده بگیرید." + sign },
  deadlineReminder: { subject: "{days} روز دیگر: {title}", body: "سلام،\n\nهمان‌طور که خواستید، یادآوری مهلت {date}: {title}.\n{what}\n\nکاری که ما می‌توانیم بکنیم: {offer}\nهمه مهلت‌های صنف شما: {link}\n\nدیگر یادآوری نمی‌خواهید؟ {unsubscribe}" + sign },
  monthlyReport: { subject: "نتیجه‌های {month}: {eur}", body: "سلام {name}،\n\nدر {month} این سرویس {eur} برایتان آورد (هزینه ماهانه {fee}). از ابتدا: {total}.\n\nجزئیات ماه به ماه در پنل شماست:\n{link}\n\nچیزی هست که بهتر کنیم؟ همین ایمیل را جواب دهید." + sign },
  autoAccepted: { subject: "مرحله تأیید شد: {title}", body: "سلام {name}،\n\n{title} ۷ روز پیش تحویل شد و چون جوابی نرسید، حالا تأییدشده حساب می‌شود (طبق قرارداد). اگر چیزی درست نیست، در پنل‌تان بنویسید تا اصلاحش کنیم.\n{link}" + sign },
  serviceChecked: { subject: "بررسی ماهانه انجام شد: {product}", body: "سلام {name}،\n\nبررسی {month} ({title}) را انجام دادیم: همه چیز چک و تنظیم شد. نتیجه‌های ماه اول ماه بعد می‌رسد؛ چیزی باید عوض شود؟ در پنل‌تان بنویسید.\n{link}" + sign },
  renewalDue: { subject: "مهلت قرارداد: {title}", body: "سلام {name}،\n\nدر پرسونای شرکت شما، مهلت اعلام فسخ قرارداد «{title}» {date} است{amount}. اگر می‌خواهید عوضش کنید یا دوباره مذاکره کنید، الان وقتش است: در پنل‌تان بنویسید، ما پیگیری می‌کنیم.\n{link}" + sign },
  cancelConfirm: { subject: "لغو دریافت شد: {product}", body: "سلام {name}،\n\nدرخواست لغو {product} را گرفتیم. سرویس تا {ends} ادامه دارد و بعد بدون هزینه دیگری متوقف می‌شود. از رفتن‌تان متأسفیم: اگر نظرتان عوض شد یا می‌توانیم چیزی را درست کنیم، در پنل‌تان بنویسید.\n{link}" + sign },
  recruitInvite: { subject: "برای شما کار داریم: {skill}", body: "سلام {name}،\n\nمدتی پیش برای همکاری درخواست داده بودید. حالا دقیقاً {skill} لازم داریم: کارهای روشن، پرداخت برای هر نتیجه تأییدشده، پرداخت سریع. اگر علاقه دارید، در دو دقیقه دوباره درخواست دهید:\n{link}" + sign },
  callBooking: { subject: "با شما تماس می‌گیریم، یا خودتان زمان را انتخاب کنید", body: "سلام،\n\nممنون برای چک‌آپ و درخواست تماس. هر چه زودتر، حداکثر تا یک روز کاری، تماس می‌گیریم.\n\nزمان مشخصی می‌خواهید؟ با یک کلیک اینجا انتخاب کنید (۲۰ دقیقه، رایگان):\n{link}" + sign },
  buyerList: { subject: "خریدارهای احتمالی شما ({site})", body: "سلام،\n\nاین‌ها خریدارهای احتمالی هستند که برای {site} پیدا کردیم:\n\n{list}\n\nدر یک تماس رایگان ۲۰ دقیقه‌ای، فهرست کامل، اولین پیام برای هر خریدار و روش برگرداندن پیش‌فاکتورهای بی‌جواب شما را نشان می‌دهیم. زمان را اینجا انتخاب کنید:\n{link}" + sign },
  meetingBooked: { subject: "تماس رزرو شد: {when}", body: "سلام،\n\nتماس رایگان {minutes} دقیقه‌ای شما برای {when} (به وقت ایتالیا) رزرو شد. با شماره‌ای که داده‌اید تماس می‌گیریم؛ اگر شماره‌ای نداریم، همین ایمیل را با شماره‌تان جواب دهید.\n\nزمان دیگری می‌خواهید؟ همین ایمیل را جواب دهید." + sign },
  newsletter: { subject: "{subject}", body: "{body}\n\nچک‌آپ رایگان ۳ دقیقه‌ای: {link}\n\n—\nاین ایمیل را می‌گیرید چون عضو خلاصه هفتگی ما شده‌اید. لغو با یک کلیک: {unsubscribe}" + sign },
};

const ALL: Record<string, T> = { it, en, de, fa };

export const CODE_WHAT: Record<string, { sign: string; clauses: string }> = {
  it: { sign: "firmare il contratto", clauses: "approvare le clausole specifiche" },
  en: { sign: "sign the contract", clauses: "approve the specific clauses" },
  de: { sign: "die Unterschrift des Vertrags", clauses: "die Bestätigung der besonderen Klauseln" },
  fa: { sign: "امضای قرارداد", clauses: "تأیید بندهای ویژه" },
};

export function render(template: Template, lang: string, vars: Record<string, string | number | null | undefined>) {
  const t = (ALL[lang.slice(0, 2)] ?? en)[template];
  const s = sloganFor(lang);
  vars = { slogan: `${s.line}\n${s.descriptor}`, ...vars };
  const fill = (s: string) => s.replace(/\{(\w+)\}/g, (_, k: string) => (vars[k] === undefined || vars[k] === null ? "" : String(vars[k])));
  return { subject: fill(t.subject), body: fill(t.body) };
}

/** Added under a room email when replies by email are on (src/server/inbound-email.ts). */
export const REPLY_HINT: Record<string, string> = {
  en: "\n\nYou can also answer by replying to this email: your reply goes into the room.",
  it: "\n\nPotete anche rispondere a questa email: la risposta arriva nella stanza.",
  de: "\n\nSie können auch auf diese E-Mail antworten: Ihre Antwort landet im Raum.",
  fa: "\n\nمی‌توانید به همین ایمیل هم پاسخ دهید: پاسختان به اتاق می‌رسد.",
};

/** What happens after an order, in the order confirmation ({next}): a contract to sign first, or a direct purchase. */
export const ORDER_NEXT: Record<string, { contract: string; direct: string }> = {
  it: { contract: "Entro un giorno lavorativo trovate il contratto da firmare nella vostra area; il lavoro parte dopo la firma e il primo pagamento.", direct: "Le condizioni accettate nell'ordine valgono come accordo, senza contratto separato. Riceverete a parte la richiesta di pagamento (bonifico SEPA); il lavoro parte a pagamento ricevuto." },
  en: { contract: "Within one working day you will find the contract to sign in your area; work starts after signing and the first payment.", direct: "The terms you accepted with the order are our agreement; there is no separate contract. The payment request (SEPA transfer) follows in a separate email; work starts once it is paid." },
  de: { contract: "Innerhalb eines Werktags finden Sie den Vertrag zur Unterschrift in Ihrem Bereich; die Arbeit beginnt nach der Unterschrift und der ersten Zahlung.", direct: "Die bei der Bestellung akzeptierten Bedingungen sind unsere Vereinbarung; einen separaten Vertrag gibt es nicht. Die Zahlungsanforderung (SEPA-Überweisung) folgt in einer eigenen E-Mail; die Arbeit beginnt nach Zahlungseingang." },
  fa: { contract: "تا یک روز کاری قرارداد را برای امضا در فضای خودتان می‌بینید؛ کار بعد از امضا و اولین پرداخت شروع می‌شود.", direct: "شرایطی که هنگام سفارش پذیرفتید توافق ما است و قرارداد جداگانه‌ای در کار نیست. درخواست پرداخت (انتقال SEPA) در ایمیل جداگانه می‌آید؛ کار بعد از پرداخت شروع می‌شود." },
};

/** The list of material a project waits for, in the project start email and the reminders. */
export const NEEDS_COPY: Record<string, { head: string; none: string }> = {
  it: { head: "Per partire ci serve da voi:", none: "Per ora non ci serve altro da voi." },
  en: { head: "To start, we need from you:", none: "We need nothing else from you for now." },
  de: { head: "Für den Start brauchen wir von Ihnen:", none: "Im Moment brauchen wir nichts weiter von Ihnen." },
  fa: { head: "برای شروع این‌ها را از شما لازم داریم:", none: "فعلاً چیز دیگری از شما لازم نداریم." },
};
// order loop (2026-12-26): line under "project complete" when a monthly service follows, and "next step" when none is left
export const MONTHLY_NEXT: Record<string, string> = {
  en: "\n\nYour monthly service starts now; the first results report arrives at the start of next month.",
  it: "\n\nIl servizio mensile parte adesso; il primo resoconto dei risultati arriva a inizio mese prossimo.",
  de: "\n\nIhr monatlicher Service beginnt jetzt; der erste Ergebnisbericht kommt Anfang nächsten Monats.",
  fa: "\n\nخدمت ماهانه‌ی شما از همین حالا شروع می‌شود؛ اولین گزارش نتیجه اول ماه بعد می‌رسد.",
};
export const NEXT_NONE: Record<string, string> = { en: "the final check", it: "il controllo finale", de: "die Endkontrolle", fa: "بررسی نهایی" };

// order loop B (2026-12-26): the refund line under "order cancelled", and what an expired order waited for
export const REFUND_LINE: Record<string, { online: string; bank: string; none: string }> = {
  it: { online: "\n\nVi rimborsiamo {amount} sullo stesso metodo di pagamento; la banca lo mostra di solito in 5-10 giorni.", bank: "\n\nVi rimborsiamo {amount} con un bonifico entro 5 giorni lavorativi.", none: "" },
  en: { online: "\n\nWe refund {amount} to the same payment method; your bank usually shows it within 5-10 days.", bank: "\n\nWe send {amount} back to your account by bank transfer within 5 working days.", none: "" },
  de: { online: "\n\nWir erstatten {amount} auf dieselbe Zahlungsart; Ihre Bank zeigt es meist innerhalb von 5-10 Tagen.", bank: "\n\nWir überweisen {amount} innerhalb von 5 Arbeitstagen zurück.", none: "" },
  fa: { online: "\n\nمبلغ {amount} به همان روش پرداخت برمی‌گردد؛ بانک معمولاً ظرف ۵ تا ۱۰ روز نشانش می‌دهد.", bank: "\n\nمبلغ {amount} را ظرف ۵ روز کاری با حواله‌ی بانکی به حسابتان برمی‌گردانیم.", none: "" },
};
export const EXPIRED_WHAT: Record<string, { contract: string; payment: string }> = {
  it: { contract: "firma", payment: "pagamento" },
  en: { contract: "a signature", payment: "payment" },
  de: { contract: "Unterschrift", payment: "Zahlung" },
  fa: { contract: "امضا", payment: "پرداخت" },
};

// order loop C (2026-12-26): " + €X/month" after the one-off price in the agent order email
export const PER_MONTH: Record<string, string> = { it: " + {amount}/mese", en: " + {amount}/month", de: " + {amount}/Monat", fa: " + ماهانه {amount}" };
