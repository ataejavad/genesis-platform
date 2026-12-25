// Two-door chat words (Javad 2026-12-25), per language. Area names and questions come from the database (exchange_areas).
export type ExchangeCopy = {
  title: string;
  sub: string;
  doors: { need: { title: string; sub: string }; offer: { title: string; sub: string } };
  hello: string;
  ask: { need: string; offer: string };
  placeholder: { need: string; offer: string };
  examples: { need: string[]; offer: string[] };
  next: string;
  /** free typing under the two doors: the door is read from the words */
  freeText: string;
  /** header line of the chat panel */
  meta: string;
  /** "Question {i} of {n}" */
  stepOf: string;
  skip: string;
  typeAnswer: string;
  areaIs: string;
  change: string;
  pickArea: string;
  closedArea: string;
  card: { need: string; offer: string };
  what: string;
  confirm: { need: string; offer: string };
  edit: string;
  signupTitle: string;
  signupSub: string;
  company: string;
  email: string;
  website: string;
  websiteHint: string;
  consent: string;
  consentNeeded: string;
  send: string;
  busy: string;
  error: string;
  rateLimited: string;
  done: { need: string; offer: string };
  doneMatches: string;
  doneNone: { need: string; offer: string };
  doneMission: string;
  doneEmail: string;
  doneSent: string;
  open: string;
  again: string;
  disclosure: string;
  steps: string[];
  fromProfile: string;
  /** the dashboard chat switched to this skill */
  skill: { offer: string; label: string; need: string; offerMode: string };
  profileTag: string;
  toPersona: string;
  matches: {
    title: string;
    sub: string;
    empty: string;
    yourPosts: string;
    waitingYou: string;
    need: string;
    offer: string;
    fits: string;
    why: { area: string; country: string; word: string };
    yes: string;
    no: string;
    youSaid: string;
    waitingThem: string;
    connected: string;
    openRoom: string;
    byHand: string;
    waitingCheck: string;
    declined: string;
    expired: string;
    status: Record<string, string>;
    matchesN: string;
    until: string;
    renew: string;
    close: string;
    newPost: string;
    claimed: string;
    claimBad: string;
    privacy: string;
  };
};

const en: ExchangeCopy = {
  title: "Where business supply meets demand",
  sub: "Describe what your company needs or provides. We find the right counterpart, inside the platform first, and you negotiate here. Free to post; no lead fees.",
  doors: { need: { title: "Demand", sub: "Request a product, service or solution" }, offer: { title: "Supply", sub: "Offer a product, service, solution or capacity" } },
  hello: "Choose demand or supply, or describe it below.",
  ask: { need: "Describe your demand in one or two sentences.", offer: "Describe what you supply in one or two sentences." },
  placeholder: { need: "e.g. 2,000 printed cardboard boxes a month, delivered to Verona", offer: "e.g. we do CNC milling in steel and aluminium, small series, near Brescia" },
  examples: { need: ["A website with online shop", "Steel parts from a drawing", "Warehouse space for 3 months"], offer: ["We make packaging", "We build websites for companies", "Free machine time next month"] },
  next: "Next",
  freeText: "Or describe your demand or supply here",
  meta: "B2B · Confidential until both sides agree",
  stepOf: "Question {i} of {n}",
  skip: "Skip",
  typeAnswer: "Or type your answer",
  areaIs: "Topic",
  change: "change",
  pickArea: "Which topic fits best?",
  closedArea: "We don't cover this topic yet. We log it as demand and tell you when we do.",
  card: { need: "Your demand", offer: "Your supply" },
  what: "What",
  confirm: { need: "Confirm and find suppliers", offer: "Confirm and find buyers" },
  edit: "Edit",
  signupTitle: "Where should we send the matches?",
  signupSub: "A free company account is created; the email has a link to set your password. Your name and contacts stay hidden until both sides say yes.",
  company: "Company name",
  email: "Work email",
  website: "Website (optional)",
  websiteHint: "We read it to fill your company profile, so you type less.",
  consent: "I agree that {brand} stores this post and my contact to find matches and email me about them. I can delete it any time.",
  consentNeeded: "Please tick the box so we may store your post.",
  send: "Post and find matches",
  busy: "One moment…",
  error: "Something went wrong. Please try again.",
  rateLimited: "Too many posts from here this hour. Please try again later.",
  done: { need: "Your demand is posted.", offer: "Your supply is posted." },
  doneMatches: "{n} possible matches already. Open them and say yes or no.",
  doneNone: { need: "No match on the platform yet. Suppliers that fit get a request, and our team looks further; you hear from us within one working day.", offer: "No open request fits yet. We check every new need against your offer and tell you when one fits." },
  doneMission: "Suppliers that fit were invited to send offers; you compare them side by side.",
  doneEmail: "Check your inbox: the link sets your password and opens your dashboard.",
  doneSent: "Thank you. Check your inbox: we sent the next step to this email.",
  open: "Open my matches",
  again: "Post something else",
  disclosure: "This is an assistant, not a person. Prices, commitments and contracts always wait for your own yes.",
  steps: ["Describe", "Confirm the specification", "We find the counterpart", "Both sides agree", "Negotiate in a private room"],
  fromProfile: "From your profile",
  skill: { offer: "We will find buyers for this. A few short questions, then confirm the specification.", label: "Mode", need: "Demand", offerMode: "Supply" },
  profileTag: "from your profile",
  toPersona: "Also keep it in my Persona (private)",
  matches: {
    title: "Supply and demand",
    sub: "What you posted, and the companies that fit. Names stay hidden until both sides say yes.",
    empty: "Nothing posted yet. Post a demand or a supply.",
    yourPosts: "Your posts",
    waitingYou: "Matches for you",
    need: "Demand",
    offer: "Supply",
    fits: "fits",
    why: { area: "same topic", country: "same country", word: "both mention" },
    yes: "Yes, connect us",
    no: "Not for us",
    youSaid: "You said yes.",
    waitingThem: "Waiting for the other side.",
    connected: "Connected.",
    openRoom: "Open the room",
    byHand: "Our team introduces you within one working day.",
    waitingCheck: "Both said yes. The supplier is in our check; the room opens as soon as it is done.",
    declined: "Not taken further.",
    expired: "Expired.",
    status: { open: "open", closed: "closed", expired: "expired", unclaimed: "waiting" },
    matchesN: "{n} matches",
    until: "open until {date}",
    renew: "Still needed",
    close: "Close",
    newPost: "New demand or supply",
    claimed: "The post you made on our site is now in your account.",
    claimBad: "This link is not valid any more. Post it again here.",
    privacy: "The other side sees what you posted, your topic and country, never your name or contacts, until you both say yes.",
  },
};

const it: ExchangeCopy = {
  title: "Domanda e offerta tra aziende, su un'unica piattaforma",
  sub: "Descrivete cosa serve o cosa fornisce la vostra azienda. Troviamo la controparte giusta, prima sulla piattaforma, e trattate qui. Pubblicazione gratuita; nessun costo per contatto.",
  doors: { need: { title: "Domanda", sub: "Richiedete un prodotto, un servizio o una soluzione" }, offer: { title: "Offerta", sub: "Offrite un prodotto, un servizio, una soluzione o capacità produttiva" } },
  hello: "Scegliete domanda o offerta, oppure descrivetela qui sotto.",
  ask: { need: "Descrivete la vostra domanda in una o due frasi.", offer: "Descrivete cosa offrite in una o due frasi." },
  placeholder: { need: "es. 2.000 scatole di cartone stampate al mese, consegna a Verona", offer: "es. facciamo fresatura CNC in acciaio e alluminio, piccole serie, vicino a Brescia" },
  examples: { need: ["Un sito con negozio online", "Pezzi in acciaio da disegno", "Spazio di magazzino per 3 mesi"], offer: ["Produciamo imballaggi", "Realizziamo siti per aziende", "Ore macchina libere il mese prossimo"] },
  next: "Avanti",
  freeText: "Oppure descrivete qui la vostra domanda o offerta",
  meta: "B2B · Riservato finché entrambe le parti non accettano",
  stepOf: "Domanda {i} di {n}",
  skip: "Salta",
  typeAnswer: "Oppure scrivete la risposta",
  areaIs: "Argomento",
  change: "cambia",
  pickArea: "Quale argomento è più adatto?",
  closedArea: "Questo argomento non lo copriamo ancora. Lo registriamo come domanda e vi avvisiamo quando lo faremo.",
  card: { need: "La vostra domanda", offer: "La vostra offerta" },
  what: "Cosa",
  confirm: { need: "Confermate, cerchiamo i fornitori", offer: "Confermate, cerchiamo i clienti" },
  edit: "Modifica",
  signupTitle: "Dove inviamo le corrispondenze?",
  signupSub: "Si crea un account aziendale gratuito; nell'email c'è il link per impostare la password. Nome e contatti restano nascosti finché entrambe le parti non dicono sì.",
  company: "Nome dell'azienda",
  email: "Email di lavoro",
  website: "Sito web (facoltativo)",
  websiteHint: "Lo leggiamo per compilare il profilo aziendale, così scrivete meno.",
  consent: "Accettiamo che {brand} conservi questa richiesta e il nostro contatto per trovare corrispondenze e scriverci in merito. Possiamo cancellarla in qualsiasi momento.",
  consentNeeded: "Spuntate la casella per permetterci di conservare la richiesta.",
  send: "Pubblica e trova corrispondenze",
  busy: "Un momento…",
  error: "Qualcosa è andato storto. Riprovate.",
  rateLimited: "Troppe pubblicazioni da qui in quest'ora. Riprovate più tardi.",
  done: { need: "La vostra domanda è pubblicata.", offer: "La vostra offerta è pubblicata." },
  doneMatches: "Già {n} possibili corrispondenze. Apritele e rispondete sì o no.",
  doneNone: { need: "Ancora nessuna corrispondenza sulla piattaforma. I fornitori adatti ricevono la richiesta e il nostro team cerca oltre; vi rispondiamo entro un giorno lavorativo.", offer: "Nessuna richiesta aperta corrisponde per ora. Confrontiamo ogni nuova richiesta con la vostra offerta e vi avvisiamo." },
  doneMission: "I fornitori adatti sono stati invitati a inviare offerte; le confrontate una accanto all'altra.",
  doneEmail: "Controllate la posta: il link imposta la password e apre la vostra area.",
  doneSent: "Grazie. Controllate la posta: abbiamo inviato il passo successivo a questo indirizzo.",
  open: "Aprite le corrispondenze",
  again: "Pubblica altro",
  disclosure: "Questo è un assistente, non una persona. Prezzi, impegni e contratti aspettano sempre il vostro sì.",
  steps: ["Descrivete", "Confermate la scheda", "Troviamo la controparte", "Entrambe le parti accettano", "Trattativa in una stanza riservata"],
  fromProfile: "Dal vostro profilo",
  skill: { offer: "Troviamo clienti per questo. Poche domande brevi, poi confermate la scheda.", label: "Modalità", need: "Domanda", offerMode: "Offerta" },
  profileTag: "dal vostro profilo",
  toPersona: "Salvatelo anche nella nostra Persona (privato)",
  matches: {
    title: "Domanda e offerta",
    sub: "Cosa avete pubblicato e le aziende adatte. I nomi restano nascosti finché entrambe le parti non dicono sì.",
    empty: "Ancora nulla. Pubblicate una domanda o un'offerta.",
    yourPosts: "Le vostre pubblicazioni",
    waitingYou: "Corrispondenze per voi",
    need: "Domanda",
    offer: "Offerta",
    fits: "adatta",
    why: { area: "stesso argomento", country: "stesso paese", word: "entrambi citano" },
    yes: "Sì, metteteci in contatto",
    no: "Non fa per noi",
    youSaid: "Avete detto sì.",
    waitingThem: "In attesa dell'altra parte.",
    connected: "In contatto.",
    openRoom: "Apri la stanza",
    byHand: "Il nostro team vi presenta entro un giorno lavorativo.",
    waitingCheck: "Entrambi avete detto sì. Il fornitore è in verifica; la stanza si apre appena finita.",
    declined: "Non proseguito.",
    expired: "Scaduto.",
    status: { open: "aperta", closed: "chiusa", expired: "scaduta", unclaimed: "in attesa" },
    matchesN: "{n} corrispondenze",
    until: "aperta fino al {date}",
    renew: "Serve ancora",
    close: "Chiudi",
    newPost: "Nuova domanda o offerta",
    claimed: "La richiesta fatta sul nostro sito ora è nel vostro account.",
    claimBad: "Questo link non è più valido. Pubblicatela di nuovo qui.",
    privacy: "L'altra parte vede cosa avete pubblicato, argomento e paese, mai nome o contatti, finché non dite entrambi sì.",
  },
};

const de: ExchangeCopy = {
  title: "Angebot und Nachfrage zwischen Unternehmen, auf einer Plattform",
  sub: "Beschreiben Sie, was Ihr Unternehmen benötigt oder liefert. Wir finden das passende Gegenüber, zuerst auf der Plattform, und Sie verhandeln hier. Kostenlos einstellen; keine Gebühr pro Kontakt.",
  doors: { need: { title: "Nachfrage", sub: "Fragen Sie ein Produkt, eine Leistung oder eine Lösung an" }, offer: { title: "Angebot", sub: "Bieten Sie ein Produkt, eine Leistung, eine Lösung oder Kapazität an" } },
  hello: "Wählen Sie Nachfrage oder Angebot, oder beschreiben Sie es unten.",
  ask: { need: "Beschreiben Sie Ihre Nachfrage in ein, zwei Sätzen.", offer: "Beschreiben Sie Ihr Angebot in ein, zwei Sätzen." },
  placeholder: { need: "z. B. 2.000 bedruckte Kartons pro Monat, Lieferung nach München", offer: "z. B. wir fräsen CNC in Stahl und Aluminium, Kleinserien, bei Stuttgart" },
  examples: { need: ["Eine Website mit Onlineshop", "Stahlteile nach Zeichnung", "Lagerfläche für 3 Monate"], offer: ["Wir stellen Verpackungen her", "Wir bauen Websites für Firmen", "Freie Maschinenzeit nächsten Monat"] },
  next: "Weiter",
  freeText: "Oder beschreiben Sie hier Ihre Nachfrage oder Ihr Angebot",
  meta: "B2B · Vertraulich, bis beide Seiten zustimmen",
  stepOf: "Frage {i} von {n}",
  skip: "Überspringen",
  typeAnswer: "Oder Antwort eintippen",
  areaIs: "Thema",
  change: "ändern",
  pickArea: "Welches Thema passt am besten?",
  closedArea: "Dieses Thema decken wir noch nicht ab. Wir notieren es als Nachfrage und melden uns, sobald wir es tun.",
  card: { need: "Ihre Nachfrage", offer: "Ihr Angebot" },
  what: "Was",
  confirm: { need: "Bestätigen und Lieferanten finden", offer: "Bestätigen und Käufer finden" },
  edit: "Bearbeiten",
  signupTitle: "Wohin dürfen wir die Treffer schicken?",
  signupSub: "Ein kostenloses Firmenkonto wird angelegt; die E-Mail enthält den Link zum Passwort. Name und Kontakt bleiben verborgen, bis beide Seiten Ja sagen.",
  company: "Firmenname",
  email: "Geschäftliche E-Mail",
  website: "Website (optional)",
  websiteHint: "Wir lesen sie, um Ihr Firmenprofil zu füllen, damit Sie weniger tippen.",
  consent: "Ich bin einverstanden, dass {brand} diesen Eintrag und meinen Kontakt speichert, um Treffer zu finden und mir dazu zu schreiben. Ich kann ihn jederzeit löschen.",
  consentNeeded: "Bitte setzen Sie das Häkchen, damit wir den Eintrag speichern dürfen.",
  send: "Einstellen und Treffer finden",
  busy: "Einen Moment …",
  error: "Etwas ist schiefgegangen. Bitte erneut versuchen.",
  rateLimited: "Zu viele Einträge von hier in dieser Stunde. Bitte später erneut versuchen.",
  done: { need: "Ihre Nachfrage ist eingestellt.", offer: "Ihr Angebot ist eingestellt." },
  doneMatches: "Schon {n} mögliche Treffer. Öffnen Sie sie und sagen Sie Ja oder Nein.",
  doneNone: { need: "Noch kein Treffer auf der Plattform. Passende Anbieter erhalten eine Anfrage, und unser Team sucht weiter; Sie hören innerhalb eines Werktags von uns.", offer: "Noch passt keine offene Anfrage. Wir prüfen jeden neuen Bedarf gegen Ihr Angebot und melden uns." },
  doneMission: "Passende Anbieter wurden zu Angeboten eingeladen; Sie vergleichen sie nebeneinander.",
  doneEmail: "Schauen Sie in Ihr Postfach: Der Link setzt Ihr Passwort und öffnet Ihren Bereich.",
  doneSent: "Danke. Schauen Sie in Ihr Postfach: Den nächsten Schritt haben wir an diese Adresse geschickt.",
  open: "Meine Treffer öffnen",
  again: "Etwas anderes einstellen",
  disclosure: "Dies ist ein Assistent, kein Mensch. Preise, Zusagen und Verträge warten immer auf Ihr eigenes Ja.",
  steps: ["Beschreiben", "Spezifikation bestätigen", "Wir finden das Gegenüber", "Beide Seiten stimmen zu", "Verhandeln im privaten Raum"],
  fromProfile: "Aus Ihrem Profil",
  skill: { offer: "Wir finden Käufer dafür. Ein paar kurze Fragen, dann bestätigen Sie die Spezifikation.", label: "Modus", need: "Nachfrage", offerMode: "Angebot" },
  profileTag: "aus Ihrem Profil",
  toPersona: "Auch in meiner Persona speichern (privat)",
  matches: {
    title: "Angebot und Nachfrage",
    sub: "Was Sie eingestellt haben und die passenden Unternehmen. Namen bleiben verborgen, bis beide Seiten Ja sagen.",
    empty: "Noch nichts eingestellt. Stellen Sie eine Nachfrage oder ein Angebot ein.",
    yourPosts: "Ihre Einträge",
    waitingYou: "Treffer für Sie",
    need: "Nachfrage",
    offer: "Angebot",
    fits: "passt",
    why: { area: "gleiches Thema", country: "gleiches Land", word: "beide nennen" },
    yes: "Ja, verbinden Sie uns",
    no: "Passt nicht",
    youSaid: "Sie haben Ja gesagt.",
    waitingThem: "Wartet auf die andere Seite.",
    connected: "Verbunden.",
    openRoom: "Raum öffnen",
    byHand: "Unser Team stellt Sie innerhalb eines Werktags vor.",
    waitingCheck: "Beide haben Ja gesagt. Der Anbieter ist in unserer Prüfung; der Raum öffnet sich danach.",
    declined: "Nicht weiterverfolgt.",
    expired: "Abgelaufen.",
    status: { open: "offen", closed: "geschlossen", expired: "abgelaufen", unclaimed: "wartet" },
    matchesN: "{n} Treffer",
    until: "offen bis {date}",
    renew: "Noch aktuell",
    close: "Schließen",
    newPost: "Neue Nachfrage oder neues Angebot",
    claimed: "Ihr Eintrag von unserer Website ist jetzt in Ihrem Konto.",
    claimBad: "Dieser Link ist nicht mehr gültig. Bitte hier neu einstellen.",
    privacy: "Die andere Seite sieht Ihren Eintrag, Thema und Land, nie Namen oder Kontakt, bis Sie beide Ja sagen.",
  },
};

const fa: ExchangeCopy = {
  title: "عرضه و تقاضای کسب‌وکارها، در یک پلتفرم",
  sub: "بنویسید شرکتتان به چه نیاز دارد یا چه ارائه می‌دهد. ما طرف مقابل مناسب را، اول در خود پلتفرم، پیدا می‌کنیم و مذاکره همین‌جا انجام می‌شود. ثبت رایگان است و برای هیچ تماسی هزینه نمی‌گیریم.",
  doors: { need: { title: "ثبت تقاضا", sub: "محصول، خدمت یا راه‌حل موردنیاز کسب‌وکارتان" }, offer: { title: "ثبت عرضه", sub: "محصول، خدمت، راه‌حل یا ظرفیتی که ارائه می‌دهید" } },
  hello: "تقاضا یا عرضه را انتخاب کنید، یا پایین شرح دهید.",
  ask: { need: "تقاضای خود را در یک یا دو جمله شرح دهید.", offer: "آنچه عرضه می‌کنید را در یک یا دو جمله شرح دهید." },
  placeholder: { need: "مثلاً ماهی ۲٬۰۰۰ جعبه‌ی مقوایی چاپ‌شده، تحویل در ورونا", offer: "مثلاً تراش CNC فولاد و آلومینیوم انجام می‌دهیم، سری کوچک، نزدیک برشا" },
  examples: { need: ["سایت با فروشگاه آنلاین", "قطعه‌ی فولادی از روی نقشه", "فضای انبار برای ۳ ماه"], offer: ["بسته‌بندی تولید می‌کنیم", "برای شرکت‌ها سایت می‌سازیم", "ماه بعد دستگاهمان وقت خالی دارد"] },
  next: "ادامه",
  freeText: "یا شرح تقاضا یا عرضه‌ی خود را همین‌جا بنویسید",
  meta: "B2B · محرمانه تا وقتی هر دو طرف موافقت کنند",
  stepOf: "سؤال {i} از {n}",
  skip: "رد شدن",
  typeAnswer: "یا جواب را بنویسید",
  areaIs: "موضوع",
  change: "تغییر",
  pickArea: "کدام موضوع بهتر می‌خورد؟",
  closedArea: "این موضوع را هنوز پوشش نمی‌دهیم. آن را به‌عنوان تقاضا ثبت می‌کنیم و وقتی پوشش دادیم خبرتان می‌کنیم.",
  card: { need: "تقاضای شما", offer: "عرضه‌ی شما" },
  what: "چه",
  confirm: { need: "تأیید و یافتن تأمین‌کننده", offer: "تأیید و یافتن خریدار" },
  edit: "ویرایش",
  signupTitle: "نتیجه‌ها را کجا بفرستیم؟",
  signupSub: "یک حساب رایگان شرکت ساخته می‌شود و در ایمیل لینک تعیین رمز هست. نام و راه تماس شما تا وقتی هر دو طرف «بله» نگفته‌اند پنهان می‌ماند.",
  company: "نام شرکت",
  email: "ایمیل کاری",
  website: "وب‌سایت (اختیاری)",
  websiteHint: "آن را می‌خوانیم تا پروفایل شرکتتان پر شود و کمتر تایپ کنید.",
  consent: "موافقم که {brand} این درخواست و راه تماس مرا برای پیدا کردن طرف مقابل نگه دارد و درباره‌اش به من ایمیل بزند. هر وقت بخواهم می‌توانم پاکش کنم.",
  consentNeeded: "لطفاً تیک را بزنید تا اجازه‌ی نگه‌داشتن درخواست را داشته باشیم.",
  send: "ثبت و پیدا کردن طرف مقابل",
  busy: "یک لحظه…",
  error: "مشکلی پیش آمد. دوباره امتحان کنید.",
  rateLimited: "در این ساعت از اینجا درخواست زیادی ثبت شده. کمی بعد دوباره امتحان کنید.",
  done: { need: "تقاضای شما ثبت شد.", offer: "عرضه‌ی شما ثبت شد." },
  doneMatches: "همین حالا {n} مورد مناسب پیدا شد. بازشان کنید و «بله» یا «نه» بگویید.",
  doneNone: { need: "هنوز در پلتفرم مورد مناسبی نیست. تأمین‌کننده‌های مناسب درخواست می‌گیرند و تیم ما بیشتر می‌گردد؛ تا یک روز کاری خبرتان می‌کنیم.", offer: "هنوز درخواست بازی با پیشنهاد شما جور نیست. هر نیاز تازه را با پیشنهادتان می‌سنجیم و خبرتان می‌کنیم." },
  doneMission: "تأمین‌کننده‌های مناسب برای فرستادن پیشنهاد دعوت شدند و شما آن‌ها را کنار هم مقایسه می‌کنید.",
  doneEmail: "ایمیلتان را ببینید: لینک، رمز را تعیین می‌کند و داشبوردتان را باز می‌کند.",
  doneSent: "ممنون. ایمیلتان را ببینید: قدم بعدی را به همین نشانی فرستادیم.",
  open: "دیدن موردهای مناسب",
  again: "ثبت یک مورد دیگر",
  disclosure: "این یک دستیار است، نه یک آدم. قیمت، تعهد و قرارداد همیشه منتظر «بله»ی خود شماست.",
  steps: ["شرح دهید", "مشخصات را تأیید کنید", "طرف مقابل را پیدا می‌کنیم", "هر دو طرف موافقت می‌کنند", "مذاکره در اتاق خصوصی"],
  fromProfile: "از پروفایل شما",
  skill: { offer: "برایش خریدار پیدا می‌کنیم. چند سؤال کوتاه، سپس مشخصات را تأیید کنید.", label: "حالت", need: "تقاضا", offerMode: "عرضه" },
  profileTag: "از پروفایل شما",
  toPersona: "در پرسونای من هم نگه دار (خصوصی)",
  matches: {
    title: "عرضه و تقاضا",
    sub: "آنچه ثبت کرده‌اید و شرکت‌هایی که با آن جورند. نام‌ها تا «بله»ی هر دو طرف پنهان می‌ماند.",
    empty: "هنوز چیزی ثبت نشده. تقاضا یا عرضه‌ای ثبت کنید.",
    yourPosts: "ثبت‌های شما",
    waitingYou: "موردهای مناسب برای شما",
    need: "تقاضا",
    offer: "عرضه",
    fits: "تناسب",
    why: { area: "هم‌موضوع", country: "هم‌کشور", word: "هر دو گفته‌اند" },
    yes: "بله، وصلمان کنید",
    no: "به کار ما نمی‌آید",
    youSaid: "شما «بله» گفتید.",
    waitingThem: "منتظر طرف مقابل.",
    connected: "وصل شدید.",
    openRoom: "باز کردن اتاق",
    byHand: "تیم ما تا یک روز کاری شما را به هم معرفی می‌کند.",
    waitingCheck: "هر دو «بله» گفتید. تأمین‌کننده در حال بررسی ماست و اتاق همین که تمام شد باز می‌شود.",
    declined: "ادامه پیدا نکرد.",
    expired: "منقضی شد.",
    status: { open: "باز", closed: "بسته", expired: "منقضی", unclaimed: "در انتظار" },
    matchesN: "{n} مورد مناسب",
    until: "باز تا {date}",
    renew: "هنوز لازم است",
    close: "بستن",
    newPost: "ثبت تقاضا یا عرضه‌ی تازه",
    claimed: "درخواستی که در سایت ثبت کرده بودید حالا در حساب شماست.",
    claimBad: "این لینک دیگر معتبر نیست. همین‌جا دوباره ثبتش کنید.",
    privacy: "طرف مقابل آنچه ثبت کرده‌اید، موضوع و کشور را می‌بیند، نه نام و راه تماس شما را، تا وقتی هر دو «بله» بگویید.",
  },
};

const ALL: Record<string, ExchangeCopy> = { en, it, de, fa };
export const exchangeCopy = (lang: string) => ALL[lang.slice(0, 2)] ?? en;
