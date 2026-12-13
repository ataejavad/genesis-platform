/*
 * A company's public Persona (/[locale]/persona/marketplace/[slug], 2026-12-12): the page where a listed company's Persona
 * presents it and answers visitors. AI Act art. 50: it always says it is an AI. It only uses what the company made
 * public; prices, dates and commitments are confirmed by the company itself. No invented numbers, no price claims.
 */
export type PersonaPublicCopy = {
  eyebrow: string;
  aiBadge: string;
  disclosure: string;
  offers: string;
  needs: string;
  about: string;
  facts: string;
  askTitle: string;
  askSub: string;
  placeholder: string;
  send: string;
  chips: string[];
  thinking: string;
  error: string;
  requestCta: string;
  back: string;
  /** "Open your free company file" (/[locale]/persona/start). Not called Persona: Persona is the paid level 5 (Javad 2026-12-13). */
  start: { title: string; sub: string; steps: { company: string; website: string; websiteHint: string; industry: string; industryNone: string; email: string }; next: string; back: string; skip: string; send: string; consent: string; sent: string; error: string; note: string };
  /** built-in answers (no AI): {company}, {items} */
  rules: { intro: string; offers: string; needs: string; where: string; price: string; unknown: string; request: string };
};

const en: PersonaPublicCopy = {
  eyebrow: "Persona Marketplace · company Persona",
  aiBadge: "AI Persona",
  disclosure: "You are talking to the AI Persona of {company}. It answers only from what {company} has made public. Prices, dates and commitments are always confirmed by people at {company}.",
  offers: "What {company} offers",
  needs: "What {company} is looking for",
  about: "About",
  facts: "More about {company}",
  askTitle: "Ask {company}'s Persona",
  askSub: "Answers in seconds, in your language. For a quote, send a request: the company answers you directly.",
  placeholder: "Your question, e.g. do you work in my area?",
  send: "Ask",
  chips: ["What do you offer?", "Which areas do you serve?", "How do I get a quote?"],
  thinking: "The Persona is answering…",
  error: "The Persona could not answer right now. Please send a request instead.",
  requestCta: "Send a request to {company}",
  back: "All companies",
  start: {
    title: "Open your free company file",
    sub: "Four short questions. We read your website, and your company file is waiting for you at your first login.",
    steps: { company: "What is your company called?", website: "Your website (we read it first)", websiteHint: "www.yourcompany.com", industry: "Which trade are you in?", industryNone: "Another trade", email: "Your work email (we send the link to open your company file)" },
    next: "Next", back: "Back", skip: "Skip", send: "Open my company file",
    consent: "I agree that {brand} creates a free account for my company, reads my website for my company file and emails me about it. Nothing is public until I decide.",
    sent: "Done. Check your inbox: the link to open your company file is on its way (it is valid for 7 days).",
    error: "Something went wrong. Please try again in a moment.",
    note: "Free, no card, no contract. Paid services and your company's Persona (level 5) only if you ask for them later.",
  },
  rules: {
    intro: "Here is what {company} has made public.",
    offers: "{company} offers: {items}.",
    needs: "{company} is looking for: {items}.",
    where: "{company} is based in {items}.",
    price: "Prices and dates are confirmed by people at {company} for each request. Send a request and they will answer you directly.",
    unknown: "{company} has not made that public. Send a request and people at {company} will answer you directly.",
    request: "Would you like to send a request to {company}?",
  },
};

const it: PersonaPublicCopy = {
  eyebrow: "Persona Marketplace · Persona aziendale",
  aiBadge: "Persona AI",
  disclosure: "Stai parlando con la Persona AI di {company}. Risponde solo con ciò che {company} ha reso pubblico. Prezzi, date e impegni sono sempre confermati dalle persone di {company}.",
  offers: "Cosa offre {company}",
  needs: "Cosa cerca {company}",
  about: "Chi è",
  facts: "Altro su {company}",
  askTitle: "Chiedi alla Persona di {company}",
  askSub: "Risposte in pochi secondi, nella tua lingua. Per un preventivo invia una richiesta: l'azienda ti risponde direttamente.",
  placeholder: "La tua domanda, es. lavorate nella mia zona?",
  send: "Chiedi",
  chips: ["Cosa offrite?", "In quali zone lavorate?", "Come ricevo un preventivo?"],
  thinking: "La Persona sta rispondendo…",
  error: "Al momento la Persona non riesce a rispondere. Invia una richiesta.",
  requestCta: "Invia una richiesta a {company}",
  back: "Tutte le aziende",
  start: {
    title: "Apri il fascicolo gratuito della tua azienda",
    sub: "Quattro domande brevi. Leggiamo il tuo sito e il fascicolo della tua azienda ti aspetta al primo accesso.",
    steps: { company: "Come si chiama la tua azienda?", website: "Il tuo sito (lo leggiamo per primo)", websiteHint: "www.tuaazienda.it", industry: "In quale settore lavori?", industryNone: "Un altro settore", email: "La tua email di lavoro (ti inviamo il link per aprire il fascicolo)" },
    next: "Avanti", back: "Indietro", skip: "Salta", send: "Apri il mio fascicolo",
    consent: "Accetto che {brand} crei un account gratuito per la mia azienda, legga il mio sito per il fascicolo aziendale e mi scriva via email. Niente è pubblico finché non lo decido io.",
    sent: "Fatto. Controlla la tua casella: il link per aprire il fascicolo sta arrivando (valido 7 giorni).",
    error: "Qualcosa non ha funzionato. Riprova tra un momento.",
    note: "Gratis, senza carta e senza contratto. I servizi a pagamento e la Persona della tua azienda (livello 5) solo se li richiedi in seguito.",
  },
  rules: {
    intro: "Ecco cosa ha reso pubblico {company}.",
    offers: "{company} offre: {items}.",
    needs: "{company} cerca: {items}.",
    where: "{company} ha sede in {items}.",
    price: "Prezzi e date vengono confermati dalle persone di {company} per ogni richiesta. Invia una richiesta e ti risponderanno direttamente.",
    unknown: "{company} non ha reso pubblica questa informazione. Invia una richiesta e le persone di {company} ti risponderanno direttamente.",
    request: "Vuoi inviare una richiesta a {company}?",
  },
};

const de: PersonaPublicCopy = {
  eyebrow: "Persona Marketplace · Unternehmens-Persona",
  aiBadge: "KI-Persona",
  disclosure: "Sie sprechen mit der KI-Persona von {company}. Sie antwortet nur mit dem, was {company} veröffentlicht hat. Preise, Termine und Zusagen bestätigen immer Menschen bei {company}.",
  offers: "Was {company} anbietet",
  needs: "Was {company} sucht",
  about: "Über das Unternehmen",
  facts: "Mehr über {company}",
  askTitle: "Fragen Sie die Persona von {company}",
  askSub: "Antworten in Sekunden, in Ihrer Sprache. Für ein Angebot senden Sie eine Anfrage: das Unternehmen antwortet Ihnen direkt.",
  placeholder: "Ihre Frage, z. B. arbeiten Sie in meiner Region?",
  send: "Fragen",
  chips: ["Was bieten Sie an?", "In welchen Regionen arbeiten Sie?", "Wie bekomme ich ein Angebot?"],
  thinking: "Die Persona antwortet…",
  error: "Die Persona kann gerade nicht antworten. Bitte senden Sie eine Anfrage.",
  requestCta: "Anfrage an {company} senden",
  back: "Alle Unternehmen",
  start: {
    title: "Kostenlose Firmenakte anlegen",
    sub: "Vier kurze Fragen. Wir lesen Ihre Website, und Ihre Firmenakte wartet beim ersten Login auf Sie.",
    steps: { company: "Wie heißt Ihr Unternehmen?", website: "Ihre Website (wir lesen sie zuerst)", websiteHint: "www.ihrefirma.de", industry: "In welcher Branche sind Sie?", industryNone: "Eine andere Branche", email: "Ihre geschäftliche E-Mail (wir senden den Link zu Ihrer Firmenakte)" },
    next: "Weiter", back: "Zurück", skip: "Überspringen", send: "Meine Firmenakte anlegen",
    consent: "Ich bin einverstanden, dass {brand} ein kostenloses Konto für mein Unternehmen anlegt, meine Website für meine Firmenakte liest und mir dazu E-Mails sendet. Nichts ist öffentlich, bevor ich es entscheide.",
    sent: "Erledigt. Schauen Sie in Ihr Postfach: der Link zu Ihrer Firmenakte ist unterwegs (7 Tage gültig).",
    error: "Etwas ist schiefgelaufen. Bitte gleich noch einmal versuchen.",
    note: "Kostenlos, ohne Karte, ohne Vertrag. Kostenpflichtige Leistungen und die Persona Ihres Unternehmens (Stufe 5) nur, wenn Sie sie später anfragen.",
  },
  rules: {
    intro: "Das hat {company} veröffentlicht.",
    offers: "{company} bietet an: {items}.",
    needs: "{company} sucht: {items}.",
    where: "{company} sitzt in {items}.",
    price: "Preise und Termine bestätigen Menschen bei {company} für jede Anfrage. Senden Sie eine Anfrage, man antwortet Ihnen direkt.",
    unknown: "Das hat {company} nicht veröffentlicht. Senden Sie eine Anfrage, Menschen bei {company} antworten Ihnen direkt.",
    request: "Möchten Sie eine Anfrage an {company} senden?",
  },
};

const fa: PersonaPublicCopy = {
  eyebrow: "بازار پرسوناها · پرسونای شرکت",
  aiBadge: "پرسونای هوش مصنوعی",
  disclosure: "شما با پرسونای هوش مصنوعی {company} صحبت می‌کنید. فقط از روی اطلاعاتی پاسخ می‌دهد که {company} عمومی کرده است. قیمت، تاریخ و هر تعهدی را همیشه افراد {company} تأیید می‌کنند.",
  offers: "آنچه {company} ارائه می‌دهد",
  needs: "آنچه {company} به دنبالش است",
  about: "درباره",
  facts: "بیشتر درباره {company}",
  askTitle: "از پرسونای {company} بپرسید",
  askSub: "پاسخ در چند ثانیه، به زبان شما. برای پیش‌فاکتور درخواست بفرستید: خود شرکت مستقیم پاسخ می‌دهد.",
  placeholder: "سؤال شما، مثلاً در منطقه من کار می‌کنید؟",
  send: "بپرس",
  chips: ["چه خدماتی ارائه می‌دهید؟", "در چه مناطقی کار می‌کنید؟", "چطور پیش‌فاکتور بگیرم؟"],
  thinking: "پرسونا در حال پاسخ است…",
  error: "پرسونا الان نمی‌تواند پاسخ دهد. لطفاً درخواست بفرستید.",
  requestCta: "ارسال درخواست به {company}",
  back: "همه شرکت‌ها",
  start: {
    title: "پرونده‌ی رایگان شرکت خود را باز کنید",
    sub: "چهار سؤال کوتاه. سایت شما را می‌خوانیم و پرونده‌ی شرکت‌تان در اولین ورود منتظر شماست.",
    steps: { company: "نام شرکت شما چیست؟", website: "سایت شما (اول آن را می‌خوانیم)", websiteHint: "www.company.com", industry: "در چه صنفی کار می‌کنید؟", industryNone: "صنف دیگر", email: "ایمیل کاری شما (لینک باز کردن پرونده‌ی شرکت را می‌فرستیم)" },
    next: "بعدی", back: "قبلی", skip: "رد شدن", send: "باز کردن پرونده‌ی شرکت من",
    consent: "موافقم که {brand} یک حساب رایگان برای شرکت من بسازد، سایتم را برای پرونده‌ی شرکت بخواند و در این باره به من ایمیل بزند. تا من تصمیم نگیرم هیچ چیز عمومی نمی‌شود.",
    sent: "انجام شد. صندوق ایمیل خود را ببینید: لینک باز کردن پرونده‌ی شرکت در راه است (۷ روز معتبر).",
    error: "مشکلی پیش آمد. لطفاً کمی بعد دوباره تلاش کنید.",
    note: "رایگان، بدون کارت و بدون قرارداد. خدمات پولی و پرسونای شرکت (سطح ۵) فقط اگر بعداً درخواست کنید.",
  },
  rules: {
    intro: "این‌ها را {company} عمومی کرده است.",
    offers: "{company} ارائه می‌دهد: {items}.",
    needs: "{company} به دنبال این است: {items}.",
    where: "محل فعالیت {company}: {items}.",
    price: "قیمت و تاریخ را برای هر درخواست افراد {company} تأیید می‌کنند. درخواست بفرستید تا مستقیم به شما پاسخ دهند.",
    unknown: "{company} این را عمومی نکرده است. درخواست بفرستید تا افراد {company} مستقیم به شما پاسخ دهند.",
    request: "می‌خواهید به {company} درخواست بفرستید؟",
  },
};

const ALL: Record<string, PersonaPublicCopy> = { en, it, de, fa };
export const personaPublicCopy = (localeOrLang: string) => ALL[localeOrLang.slice(0, 2)] ?? en;
export const fill = (s: string, company: string, items = "") => s.replaceAll("{company}", company).replaceAll("{items}", items);
