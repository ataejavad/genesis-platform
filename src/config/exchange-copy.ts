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
  title: "Have something to offer, or need something?",
  sub: "Tell us in a few words. We find the right company on the other side and you deal on our platform. Free to post; no lead fees.",
  doors: { need: { title: "I need something", sub: "a product, a service, a solution" }, offer: { title: "I have something to offer", sub: "a product, a service, spare capacity" } },
  hello: "Hello. What can we find for you?",
  ask: { need: "What do you need? Say it as you would to a colleague.", offer: "What do you offer? Say it as you would to a customer." },
  placeholder: { need: "e.g. 2,000 printed cardboard boxes a month, delivered to Verona", offer: "e.g. we do CNC milling in steel and aluminium, small series, near Brescia" },
  examples: { need: ["A website with online shop", "Steel parts from a drawing", "Warehouse space for 3 months"], offer: ["We make packaging", "We build websites for companies", "Free machine time next month"] },
  next: "Next",
  freeText: "Or just write it here: what you need or what you offer",
  meta: "B2B · Confidential until both sides agree",
  stepOf: "Question {i} of {n}",
  skip: "Skip",
  typeAnswer: "Or type your answer",
  areaIs: "Topic",
  change: "change",
  pickArea: "Which topic fits best?",
  closedArea: "We don't cover this topic yet. We log it as demand and tell you when we do.",
  card: { need: "Your need", offer: "Your offer" },
  what: "What",
  confirm: { need: "Right, find it", offer: "Right, find buyers" },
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
  done: { need: "Your need is posted.", offer: "Your offer is posted." },
  doneMatches: "{n} possible matches already. Open them and say yes or no.",
  doneNone: { need: "No match on the platform yet. Suppliers that fit get a request, and our team looks further; you hear from us within one working day.", offer: "No open request fits yet. We check every new need against your offer and tell you when one fits." },
  doneMission: "Suppliers that fit were invited to send offers; you compare them side by side.",
  doneEmail: "Check your inbox: the link sets your password and opens your dashboard.",
  doneSent: "Thank you. Check your inbox: we sent the next step to this email.",
  open: "Open my matches",
  again: "Post something else",
  disclosure: "This is an assistant, not a person. Prices, commitments and contracts always wait for your own yes.",
  steps: ["Tell us", "Confirm the card", "We find the other side", "Both say yes", "Deal in a private room"],
  fromProfile: "From your profile",
  skill: { offer: "Let's find buyers for it. Answer a few short questions and confirm the card.", label: "Mode", need: "Need", offerMode: "Offer" },
  profileTag: "from your profile",
  toPersona: "Also keep it in my Persona (private)",
  matches: {
    title: "Needs and offers",
    sub: "What you posted, and the companies that fit. Names stay hidden until both sides say yes.",
    empty: "Nothing posted yet. Tell us what you need or what you offer.",
    yourPosts: "Your posts",
    waitingYou: "Matches for you",
    need: "Need",
    offer: "Offer",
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
    newPost: "New need or offer",
    claimed: "The post you made on our site is now in your account.",
    claimBad: "This link is not valid any more. Post it again here.",
    privacy: "The other side sees what you posted, your topic and country, never your name or contacts, until you both say yes.",
  },
};

const it: ExchangeCopy = {
  title: "Avete qualcosa da offrire, o vi serve qualcosa?",
  sub: "Raccontatelo in poche parole. Troviamo l'azienda giusta dall'altra parte e trattate sulla nostra piattaforma. Pubblicare è gratis; nessun costo per contatto.",
  doors: { need: { title: "Ci serve qualcosa", sub: "un prodotto, un servizio, una soluzione" }, offer: { title: "Abbiamo qualcosa da offrire", sub: "un prodotto, un servizio, capacità libera" } },
  hello: "Buongiorno. Cosa possiamo trovare per voi?",
  ask: { need: "Di cosa avete bisogno? Ditelo come lo direste a un collega.", offer: "Cosa offrite? Ditelo come lo direste a un cliente." },
  placeholder: { need: "es. 2.000 scatole di cartone stampate al mese, consegna a Verona", offer: "es. facciamo fresatura CNC in acciaio e alluminio, piccole serie, vicino a Brescia" },
  examples: { need: ["Un sito con negozio online", "Pezzi in acciaio da disegno", "Spazio di magazzino per 3 mesi"], offer: ["Produciamo imballaggi", "Realizziamo siti per aziende", "Ore macchina libere il mese prossimo"] },
  next: "Avanti",
  freeText: "Oppure scrivetelo qui: cosa vi serve o cosa offrite",
  meta: "B2B · Riservato finché entrambe le parti non accettano",
  stepOf: "Domanda {i} di {n}",
  skip: "Salta",
  typeAnswer: "Oppure scrivete la risposta",
  areaIs: "Argomento",
  change: "cambia",
  pickArea: "Quale argomento è più adatto?",
  closedArea: "Questo argomento non lo copriamo ancora. Lo registriamo come domanda e vi avvisiamo quando lo faremo.",
  card: { need: "La vostra richiesta", offer: "La vostra offerta" },
  what: "Cosa",
  confirm: { need: "Giusto, trovalo", offer: "Giusto, trova clienti" },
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
  done: { need: "La vostra richiesta è pubblicata.", offer: "La vostra offerta è pubblicata." },
  doneMatches: "Già {n} possibili corrispondenze. Apritele e rispondete sì o no.",
  doneNone: { need: "Ancora nessuna corrispondenza sulla piattaforma. I fornitori adatti ricevono la richiesta e il nostro team cerca oltre; vi rispondiamo entro un giorno lavorativo.", offer: "Nessuna richiesta aperta corrisponde per ora. Confrontiamo ogni nuova richiesta con la vostra offerta e vi avvisiamo." },
  doneMission: "I fornitori adatti sono stati invitati a inviare offerte; le confrontate una accanto all'altra.",
  doneEmail: "Controllate la posta: il link imposta la password e apre la vostra area.",
  doneSent: "Grazie. Controllate la posta: abbiamo inviato il passo successivo a questo indirizzo.",
  open: "Aprite le corrispondenze",
  again: "Pubblica altro",
  disclosure: "Questo è un assistente, non una persona. Prezzi, impegni e contratti aspettano sempre il vostro sì.",
  steps: ["Raccontatelo", "Confermate la scheda", "Troviamo l'altra parte", "Entrambi dicono sì", "Trattativa in una stanza privata"],
  fromProfile: "Dal vostro profilo",
  skill: { offer: "Troviamo clienti per questo. Rispondete a poche domande brevi e confermate la scheda.", label: "Modalità", need: "Richiesta", offerMode: "Offerta" },
  profileTag: "dal vostro profilo",
  toPersona: "Salvatelo anche nella nostra Persona (privato)",
  matches: {
    title: "Richieste e offerte",
    sub: "Cosa avete pubblicato e le aziende adatte. I nomi restano nascosti finché entrambe le parti non dicono sì.",
    empty: "Ancora niente. Raccontate cosa vi serve o cosa offrite.",
    yourPosts: "Le vostre pubblicazioni",
    waitingYou: "Corrispondenze per voi",
    need: "Richiesta",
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
    newPost: "Nuova richiesta o offerta",
    claimed: "La richiesta fatta sul nostro sito ora è nel vostro account.",
    claimBad: "Questo link non è più valido. Pubblicatela di nuovo qui.",
    privacy: "L'altra parte vede cosa avete pubblicato, argomento e paese, mai nome o contatti, finché non dite entrambi sì.",
  },
};

const de: ExchangeCopy = {
  title: "Haben Sie etwas anzubieten, oder brauchen Sie etwas?",
  sub: "Sagen Sie es in wenigen Worten. Wir finden das passende Unternehmen auf der anderen Seite, und Sie verhandeln auf unserer Plattform. Kostenlos einstellen; keine Gebühr pro Kontakt.",
  doors: { need: { title: "Ich brauche etwas", sub: "ein Produkt, eine Leistung, eine Lösung" }, offer: { title: "Ich habe etwas anzubieten", sub: "ein Produkt, eine Leistung, freie Kapazität" } },
  hello: "Guten Tag. Was dürfen wir für Sie finden?",
  ask: { need: "Was brauchen Sie? Sagen Sie es wie einem Kollegen.", offer: "Was bieten Sie an? Sagen Sie es wie einem Kunden." },
  placeholder: { need: "z. B. 2.000 bedruckte Kartons pro Monat, Lieferung nach München", offer: "z. B. wir fräsen CNC in Stahl und Aluminium, Kleinserien, bei Stuttgart" },
  examples: { need: ["Eine Website mit Onlineshop", "Stahlteile nach Zeichnung", "Lagerfläche für 3 Monate"], offer: ["Wir stellen Verpackungen her", "Wir bauen Websites für Firmen", "Freie Maschinenzeit nächsten Monat"] },
  next: "Weiter",
  freeText: "Oder schreiben Sie es einfach hier: was Sie brauchen oder anbieten",
  meta: "B2B · Vertraulich, bis beide Seiten zustimmen",
  stepOf: "Frage {i} von {n}",
  skip: "Überspringen",
  typeAnswer: "Oder Antwort eintippen",
  areaIs: "Thema",
  change: "ändern",
  pickArea: "Welches Thema passt am besten?",
  closedArea: "Dieses Thema decken wir noch nicht ab. Wir notieren es als Nachfrage und melden uns, sobald wir es tun.",
  card: { need: "Ihr Bedarf", offer: "Ihr Angebot" },
  what: "Was",
  confirm: { need: "Stimmt, finden", offer: "Stimmt, Käufer finden" },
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
  done: { need: "Ihr Bedarf ist eingestellt.", offer: "Ihr Angebot ist eingestellt." },
  doneMatches: "Schon {n} mögliche Treffer. Öffnen Sie sie und sagen Sie Ja oder Nein.",
  doneNone: { need: "Noch kein Treffer auf der Plattform. Passende Anbieter erhalten eine Anfrage, und unser Team sucht weiter; Sie hören innerhalb eines Werktags von uns.", offer: "Noch passt keine offene Anfrage. Wir prüfen jeden neuen Bedarf gegen Ihr Angebot und melden uns." },
  doneMission: "Passende Anbieter wurden zu Angeboten eingeladen; Sie vergleichen sie nebeneinander.",
  doneEmail: "Schauen Sie in Ihr Postfach: Der Link setzt Ihr Passwort und öffnet Ihren Bereich.",
  doneSent: "Danke. Schauen Sie in Ihr Postfach: Den nächsten Schritt haben wir an diese Adresse geschickt.",
  open: "Meine Treffer öffnen",
  again: "Etwas anderes einstellen",
  disclosure: "Dies ist ein Assistent, kein Mensch. Preise, Zusagen und Verträge warten immer auf Ihr eigenes Ja.",
  steps: ["Erzählen", "Karte bestätigen", "Wir finden die andere Seite", "Beide sagen Ja", "Verhandeln im privaten Raum"],
  fromProfile: "Aus Ihrem Profil",
  skill: { offer: "Finden wir Käufer dafür. Beantworten Sie ein paar kurze Fragen und bestätigen Sie die Karte.", label: "Modus", need: "Bedarf", offerMode: "Angebot" },
  profileTag: "aus Ihrem Profil",
  toPersona: "Auch in meiner Persona speichern (privat)",
  matches: {
    title: "Bedarf und Angebote",
    sub: "Was Sie eingestellt haben und die passenden Unternehmen. Namen bleiben verborgen, bis beide Seiten Ja sagen.",
    empty: "Noch nichts eingestellt. Sagen Sie uns, was Sie brauchen oder anbieten.",
    yourPosts: "Ihre Einträge",
    waitingYou: "Treffer für Sie",
    need: "Bedarf",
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
    newPost: "Neuer Bedarf oder neues Angebot",
    claimed: "Ihr Eintrag von unserer Website ist jetzt in Ihrem Konto.",
    claimBad: "Dieser Link ist nicht mehr gültig. Bitte hier neu einstellen.",
    privacy: "Die andere Seite sieht Ihren Eintrag, Thema und Land, nie Namen oder Kontakt, bis Sie beide Ja sagen.",
  },
};

const fa: ExchangeCopy = {
  title: "چیزی برای عرضه دارید، یا چیزی لازم دارید؟",
  sub: "در چند کلمه بگویید. ما شرکت مناسب طرف مقابل را پیدا می‌کنیم و معامله در پلتفرم ما انجام می‌شود. ثبت رایگان است و برای هیچ تماسی پول نمی‌گیریم.",
  doors: { need: { title: "چیزی لازم دارم", sub: "محصول، خدمت، راه‌حل" }, offer: { title: "چیزی برای عرضه دارم", sub: "محصول، خدمت، ظرفیت خالی" } },
  hello: "سلام. چه چیزی برایتان پیدا کنیم؟",
  ask: { need: "چه چیزی لازم دارید؟ همان‌طور بگویید که به یک همکار می‌گویید.", offer: "چه چیزی عرضه می‌کنید؟ همان‌طور بگویید که به یک مشتری می‌گویید." },
  placeholder: { need: "مثلاً ماهی ۲٬۰۰۰ جعبه‌ی مقوایی چاپ‌شده، تحویل در ورونا", offer: "مثلاً تراش CNC فولاد و آلومینیوم انجام می‌دهیم، سری کوچک، نزدیک برشا" },
  examples: { need: ["سایت با فروشگاه آنلاین", "قطعه‌ی فولادی از روی نقشه", "فضای انبار برای ۳ ماه"], offer: ["بسته‌بندی تولید می‌کنیم", "برای شرکت‌ها سایت می‌سازیم", "ماه بعد دستگاهمان وقت خالی دارد"] },
  next: "ادامه",
  freeText: "یا همین‌جا بنویسید: چه لازم دارید یا چه عرضه می‌کنید",
  meta: "B2B · محرمانه تا وقتی هر دو طرف موافقت کنند",
  stepOf: "سؤال {i} از {n}",
  skip: "رد شدن",
  typeAnswer: "یا جواب را بنویسید",
  areaIs: "موضوع",
  change: "تغییر",
  pickArea: "کدام موضوع بهتر می‌خورد؟",
  closedArea: "این موضوع را هنوز پوشش نمی‌دهیم. آن را به‌عنوان تقاضا ثبت می‌کنیم و وقتی پوشش دادیم خبرتان می‌کنیم.",
  card: { need: "نیاز شما", offer: "پیشنهاد شما" },
  what: "چه",
  confirm: { need: "درست است، پیدا کن", offer: "درست است، خریدار پیدا کن" },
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
  done: { need: "نیاز شما ثبت شد.", offer: "پیشنهاد شما ثبت شد." },
  doneMatches: "همین حالا {n} مورد مناسب پیدا شد. بازشان کنید و «بله» یا «نه» بگویید.",
  doneNone: { need: "هنوز در پلتفرم مورد مناسبی نیست. تأمین‌کننده‌های مناسب درخواست می‌گیرند و تیم ما بیشتر می‌گردد؛ تا یک روز کاری خبرتان می‌کنیم.", offer: "هنوز درخواست بازی با پیشنهاد شما جور نیست. هر نیاز تازه را با پیشنهادتان می‌سنجیم و خبرتان می‌کنیم." },
  doneMission: "تأمین‌کننده‌های مناسب برای فرستادن پیشنهاد دعوت شدند و شما آن‌ها را کنار هم مقایسه می‌کنید.",
  doneEmail: "ایمیلتان را ببینید: لینک، رمز را تعیین می‌کند و داشبوردتان را باز می‌کند.",
  doneSent: "ممنون. ایمیلتان را ببینید: قدم بعدی را به همین نشانی فرستادیم.",
  open: "دیدن موردهای مناسب",
  again: "ثبت یک مورد دیگر",
  disclosure: "این یک دستیار است، نه یک آدم. قیمت، تعهد و قرارداد همیشه منتظر «بله»ی خود شماست.",
  steps: ["بگویید", "کارت را تأیید کنید", "طرف مقابل را پیدا می‌کنیم", "هر دو «بله» می‌گویید", "معامله در اتاق خصوصی"],
  fromProfile: "از پروفایل شما",
  skill: { offer: "برایش خریدار پیدا کنیم. به چند سؤال کوتاه جواب دهید و کارت را تأیید کنید.", label: "حالت", need: "نیاز", offerMode: "پیشنهاد" },
  profileTag: "از پروفایل شما",
  toPersona: "در پرسونای من هم نگه دار (خصوصی)",
  matches: {
    title: "نیازها و پیشنهادها",
    sub: "آنچه ثبت کرده‌اید و شرکت‌هایی که با آن جورند. نام‌ها تا «بله»ی هر دو طرف پنهان می‌ماند.",
    empty: "هنوز چیزی ثبت نکرده‌اید. بگویید چه لازم دارید یا چه عرضه می‌کنید.",
    yourPosts: "ثبت‌های شما",
    waitingYou: "موردهای مناسب برای شما",
    need: "نیاز",
    offer: "پیشنهاد",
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
    newPost: "نیاز یا پیشنهاد تازه",
    claimed: "درخواستی که در سایت ثبت کرده بودید حالا در حساب شماست.",
    claimBad: "این لینک دیگر معتبر نیست. همین‌جا دوباره ثبتش کنید.",
    privacy: "طرف مقابل آنچه ثبت کرده‌اید، موضوع و کشور را می‌بیند، نه نام و راه تماس شما را، تا وقتی هر دو «بله» بگویید.",
  },
};

const ALL: Record<string, ExchangeCopy> = { en, it, de, fa };
export const exchangeCopy = (lang: string) => ALL[lang.slice(0, 2)] ?? en;
