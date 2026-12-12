// Rules of the corner "Ask us" chat that the browser, the server and the tests share. Pure: no model, no database.
// The model (when connected) writes the answer; these rules detect needs, guard the answer and answer the common
// questions without any model (free-first: the chat still talks when the AI is off or over its limit).

export type Need = "calls" | "quotes" | "paperwork" | "followup";
export const NEEDS: Need[] = ["calls", "quotes", "paperwork", "followup"];
export type Next = "check" | "human" | "solution" | "none";
export type Lang = "fa" | "en" | "de" | "it";

export const needWords: [Need, RegExp][] = [
  ["calls", /call|phone|anruf|telefon|chiamat|تماس|تلفن/i],
  ["quotes", /quote|angebot|preventiv|قیمت‌دهی|پیش‌فاکتور|استعلام/i],
  ["paperwork", /paper|papier|burocr|ecobonus|invoice|rechnung|fattur|کاغذ|اسناد|مدارک|مشوق|فاکتور/i],
  ["followup", /follow|nachfass|segui|پیگیری|جواب نمی/i],
];

export const detectNeeds = (text: string): Need[] => needWords.filter(([, re]) => re.test(text)).map(([n]) => n);

/** Language the visitor writes in (script and a few common words); the page language when unclear. */
export function langOf(text: string, fallback: string): Lang {
  const fb = (["fa", "en", "de", "it"].includes(fallback) ? fallback : "en") as Lang;
  if (/[؀-ۿ]/.test(text)) return "fa";
  const t = ` ${text.toLowerCase()} `;
  const score = (re: RegExp) => (t.match(re) ?? []).length;
  const s = {
    it: score(/\s(il|lo|la|che|non|sono|per|come|quanto|costa|avete|vorrei|ciao|grazie|di|un|una)\s/g),
    de: score(/\s(der|die|das|und|ist|nicht|ich|wie|was|kostet|haben|sie|wir|hallo|danke|ein|eine)\s/g),
    en: score(/\s(the|and|is|not|i|how|what|much|does|do|you|we|hello|hi|thanks|a|an|can)\s/g),
  };
  const best = (Object.entries(s) as [Lang, number][]).sort((a, b) => b[1] - a[1])[0];
  return best[1] > 0 && best[1] > s[fb as "it" | "de" | "en"] ? best[0] : fb;
}

/** What the model may never send to a stranger: prices that are not in the catalogue, and promises. */
export function safeReply(reply: string, allowedEur: number[]): string | null {
  const text = reply.replace(/\s+/g, " ").trim();
  if (!text) return null;
  const eur = [...text.matchAll(/(?:€\s?(\d[\d.,]*)|(\d[\d.,]*)\s?(?:€|eur\b|euro))/gi)].map((m) => Number((m[1] ?? m[2]).replace(/[.,](?=\d{3}\b)/g, "").replace(",", ".")));
  if (eur.some((n) => !allowedEur.includes(n))) return null;
  // no figures we cannot source (Javad 2026-12-11): percentages are never ours to claim in a chat
  if (/\d\s?%|٪/.test(text)) return null;
  if (/\b(guarantee|garantiert|garantiamo|garantito|contract is|vertrag ist|we promise|versprechen|promettiamo)\b|تضمین می‌کنیم/i.test(text)) return null;
  return cut(text, 420);
}

/** Short answers: at most `max` characters, ended at a sentence where possible. */
export function cut(text: string, max: number) {
  if (text.length <= max) return text;
  const head = text.slice(0, max);
  const end = Math.max(head.lastIndexOf(". "), head.lastIndexOf("? "), head.lastIndexOf("! "), head.lastIndexOf("。"), head.lastIndexOf("؟ "));
  return end > max * 0.5 ? head.slice(0, end + 1) : `${head.slice(0, max - 1).trimEnd()}…`;
}

type Intent = "human" | "price" | "who" | "ai" | "privacy" | "where" | "hello" | "thanks";
const INTENTS: [Intent, RegExp][] = [
  ["human", /\b(human|person|someone|real people|operator|mensch|mitarbeiter|operatore|umano|qualcuno)\b|\bcon una persona\b|\bpersona (vera|reale)\b|انسان|آدم|اپراتور|شخص|کارشناس/i],
  ["price", /\b(price|cost|how much|fee|preis|kosten|kostet|wie viel|prezzo|costo|costa|quanto|tariff)|قیمت|هزینه|چقدر|تعرفه/i],
  ["ai", /\b(are you (a )?(bot|ai|robot|human)|bist du|sei un|ki\b|ia\b|bot\b|chatgpt|gemini)|ربات|هوش مصنوعی/i],
  ["privacy", /\b(gdpr|dsgvo|privacy|datenschutz|data|dati|daten)\b|حریم|اطلاعات من|داده/i],
  ["who", /\b(who are you|what do you do|what is|wer seid|was macht|chi siete|cosa fate|di cosa)|شما کی|چه کار|چیکار|کی هستید|چی هستید/i],
  ["where", /\b(country|countries|where|land|länder|wo |paese|paesi|dove|italy|germany|italia|deutschland)\b|کشور|کجا/i],
  ["thanks", /^(thanks?|thank you|danke|grazie|merci|ok|okay|perfect|perfetto|super)\b|ممنون|مرسی|سپاس/i],
  ["hello", /^(hi|hello|hey|hallo|ciao|salve|buongiorno|guten tag|moin)\b|^سلام|^درود/i],
];

const FAQ: Record<Lang, Record<Intent | "other", string>> = {
  en: {
    human: "Of course. Leave your email address and a member of our team will reply within one working day.",
    price: "Each solution has a fixed monthly fee, shown as \"from €\" on its page. You get the exact price after the free check, with no long-term contract.",
    who: "We find, set up and run the solution that best fixes a specific problem in your business, such as missed calls, slow quotes or paperwork, for a fixed monthly fee.",
    ai: "Yes, I am an AI assistant. Every offer is reviewed by a member of our team, and you can ask to speak to a person at any time.",
    privacy: "Your data stays in the EU and we only use what you choose to share. Please do not enter personal details in this chat.",
    where: "We currently work with small and medium-sized businesses in Italy and Germany. The site is also available in English and Persian.",
    hello: "Hello. Ask me anything about your business, or choose one of the options below.",
    thanks: "You are welcome. Is there anything else I can help you with?",
    other: "I cannot answer that precisely here. The free 60-second check shows what fits your business, or a member of our team can reply to you.",
  },
  it: {
    human: "Certamente. Lasciaci il tuo indirizzo email e una persona del nostro team ti risponderà entro un giorno lavorativo.",
    price: "Ogni soluzione ha un canone mensile fisso, indicato come \"da €\" nella sua pagina. Il prezzo esatto lo ricevi dopo il check gratuito, senza vincoli di lunga durata.",
    who: "Individuiamo, attiviamo e gestiamo la soluzione più adatta a risolvere un problema concreto della tua impresa, come chiamate perse, preventivi lenti o pratiche, a canone mensile fisso.",
    ai: "Sì, sono un assistente basato sull'intelligenza artificiale. Ogni offerta viene verificata da una persona del nostro team e puoi chiedere di parlare con noi in qualsiasi momento.",
    privacy: "I tuoi dati restano nell'Unione europea e usiamo solo ciò che scegli di condividere. Ti chiediamo di non inserire dati personali in questa chat.",
    where: "Al momento lavoriamo con piccole e medie imprese in Italia e in Germania. Il sito è disponibile anche in inglese e in persiano.",
    hello: "Buongiorno. Chiedimi pure qualsiasi cosa sulla tua impresa, oppure scegli una delle opzioni qui sotto.",
    thanks: "Di nulla. Posso aiutarti in altro?",
    other: "Su questo non posso darti una risposta precisa qui. Il check gratuito di 60 secondi mostra cosa è adatto alla tua impresa; in alternativa, una persona del nostro team può risponderti.",
  },
  de: {
    human: "Selbstverständlich. Hinterlassen Sie Ihre E-Mail-Adresse, und eine Person aus unserem Team antwortet Ihnen innerhalb eines Werktags.",
    price: "Jede Lösung hat eine feste Monatsgebühr, die auf ihrer Seite als \"ab €\" angegeben ist. Den genauen Preis erhalten Sie nach dem kostenlosen Check, ohne lange Vertragsbindung.",
    who: "Wir finden, richten ein und betreiben die Lösung, die ein konkretes Problem Ihres Betriebs am besten behebt, etwa verpasste Anrufe, langsame Angebote oder Papierkram, zu einer festen Monatsgebühr.",
    ai: "Ja, ich bin ein KI-Assistent. Jedes Angebot wird von einer Person aus unserem Team geprüft, und Sie können jederzeit mit uns persönlich sprechen.",
    privacy: "Ihre Daten bleiben in der EU, und wir verwenden nur, was Sie uns mitteilen. Bitte geben Sie in diesem Chat keine persönlichen Daten ein.",
    where: "Derzeit arbeiten wir mit kleinen und mittleren Unternehmen in Italien und Deutschland. Die Website gibt es auch auf Englisch und Persisch.",
    hello: "Guten Tag. Fragen Sie mich gern alles zu Ihrem Betrieb, oder wählen Sie unten eine Option.",
    thanks: "Gern geschehen. Kann ich Ihnen sonst noch helfen?",
    other: "Das kann ich Ihnen hier nicht genau beantworten. Der kostenlose 60-Sekunden-Check zeigt, was zu Ihrem Betrieb passt, oder eine Person aus unserem Team antwortet Ihnen.",
  },
  fa: {
    human: "حتماً. نشانی ایمیل خود را بگذارید تا یکی از کارشناسان ما حداکثر تا یک روز کاری به شما پاسخ دهد.",
    price: "هر راه‌حل هزینهٔ ماهانهٔ ثابتی دارد که در صفحهٔ آن با عبارت «از … یورو» آمده است. قیمت دقیق پس از چک رایگان اعلام می‌شود و قرارداد بلندمدتی لازم نیست.",
    who: "ما راه‌حلی را که یک مشکل مشخص کسب‌وکار شما را بهتر از همه حل می‌کند، مانند تماس‌های بی‌پاسخ، پیش‌فاکتورهای کند یا کارهای اداری، پیدا، راه‌اندازی و اداره می‌کنیم؛ با هزینهٔ ماهانهٔ ثابت.",
    ai: "بله، من دستیار هوش مصنوعی هستم. هر پیشنهاد را یکی از کارشناسان ما بررسی می‌کند و هر زمان بخواهید می‌توانید با کارشناس گفت‌وگو کنید.",
    privacy: "داده‌های شما در اتحادیهٔ اروپا نگهداری می‌شود و فقط از اطلاعاتی استفاده می‌کنیم که خودتان در اختیارمان می‌گذارید. لطفاً در این گفت‌وگو اطلاعات شخصی وارد نکنید.",
    where: "در حال حاضر با کسب‌وکارهای کوچک و متوسط در ایتالیا و آلمان کار می‌کنیم. سایت به زبان‌های انگلیسی و فارسی هم در دسترس است.",
    hello: "سلام، خوش آمدید. هر پرسشی دربارهٔ کسب‌وکارتان دارید مطرح کنید، یا یکی از گزینه‌های زیر را انتخاب کنید.",
    thanks: "خواهش می‌کنم. کار دیگری هست که بتوانم انجام دهم؟",
    other: "پاسخ دقیق این پرسش را اینجا نمی‌توانم بدهم. چک رایگان ۶۰ ثانیه‌ای نشان می‌دهد چه راه‌حلی برای کسب‌وکار شما مناسب است؛ یا یکی از کارشناسان ما پاسخ می‌دهد.",
  },
};

const NEXT: Record<Intent | "other", Next> = { human: "human", price: "check", who: "check", ai: "human", privacy: "none", where: "check", hello: "none", thanks: "none", other: "check" };

/** Answer without a model: the common questions in the visitor's language, else a short honest steer. */
export function faqReply(text: string, lang: Lang): { reply: string; next: Next; intent: Intent | "other" } {
  const t = text.trim();
  const intent = INTENTS.find(([, re]) => re.test(t))?.[0] ?? "other";
  return { reply: FAQ[lang][intent], next: NEXT[intent], intent };
}

const NEED_REPLY: Record<Lang, string> = {
  en: "We have a ready solution for this; you can see it below. The free 60-second check shows what this problem costs your business today.",
  it: "Per questo abbiamo una soluzione già pronta, che trovi qui sotto. Il check gratuito di 60 secondi ti mostra quanto ti costa oggi questo problema.",
  de: "Dafür haben wir eine fertige Lösung, die Sie unten sehen. Der kostenlose 60-Sekunden-Check zeigt, was Sie dieses Problem heute kostet.",
  fa: "برای این مشکل راه‌حل آماده‌ای داریم که در پایین می‌بینید. چک رایگان ۶۰ ثانیه‌ای نشان می‌دهد این مشکل امروز چقدر برای کسب‌وکار شما هزینه دارد.",
};
/** Solutions that answer each need, best first (the catalogue decides which are sold to the visitor's trade). */
export const solutionsFor: Record<Need, string[]> = {
  calls: ["phone-agent"],
  quotes: ["quote-agent", "drawing-quote", "followup-agent"],
  paperwork: ["incentive-docs", "compliance-pack", "field-reports"],
  followup: ["followup-agent"],
};
export const needReply = (lang: Lang) => NEED_REPLY[lang];

/** The visitor asks for a person: the chat offers the email hand-over instead of guessing. */
export const wantsHuman = (text: string) => INTENTS[0][1].test(text);

/* ───────── Hero smart box (Javad 2026-12-11): one field for "my company" or "my problem" ───────── */

const LEGAL_FORM = /\b(s\.?r\.?l\.?s?|s\.?p\.?a\.?|s\.?n\.?c\.?|s\.?a\.?s\.?|gmbh|ag|kg|ug|ohg|e\.?k\.?|ltd|llc|inc|bv|sarl)\b/i;
const PROBLEM_WORDS = /\?|\b(we|our|us|i|my|how|why|what|can|lose|losing|lost|slow|too|problem|need|help|want|noi|nostr[aio]|abbiamo|perdiamo|perdo|come|perch[eé]|troppo|troppa|problema|serve|aiuto|vorrei|non|wir|unser[e]?|ich|wie|warum|was|zu|problem|brauchen|hilfe|keine?|nicht|costs?|costi|costano|kosten|teuer|car[oi]|expensive|lent[oi]|langsam|ritard\w*|late|errors?|errori|fehler)\b|هزینه|گران|کند|مشکل|چطور|چرا|کمک|زیاد|نمی|داریم|ما /i;

/** What the visitor typed into the hero box: a company (name or VAT number) for the check, or a problem for the chat. */
export function classifyEntry(text: string): "company" | "problem" {
  const t = text.trim();
  if (/^([A-Za-z]{2})?[\d\s.-]{8,15}$/.test(t)) return "company";
  if (LEGAL_FORM.test(t)) return "company";
  if (detectNeeds(t).length || PROBLEM_WORDS.test(t)) return "problem";
  return t.split(/\s+/).length <= 4 ? "company" : "problem";
}

/** Short labels for the pains we solve; each one contains its need's keyword, so a tap is understood like typing it. */
export const PAIN_LABELS: Record<Lang, Record<Need, string>> = {
  en: { calls: "Missed phone calls", quotes: "Quotes take too long", paperwork: "Too much paperwork", followup: "No follow-up on offers" },
  it: { calls: "Chiamate perse", quotes: "Preventivi troppo lenti", paperwork: "Troppa burocrazia e fatture", followup: "Nessun seguito alle offerte" },
  de: { calls: "Verpasste Anrufe", quotes: "Angebote dauern zu lange", paperwork: "Zu viel Papierkram", followup: "Kein Nachfassen" },
  fa: { calls: "تماس‌های بی‌پاسخ", quotes: "پیش‌فاکتور دیر آماده می‌شود", paperwork: "کارهای اداری و مدارک زیاد", followup: "پیگیری نشدن پیشنهادها" },
};

const DISCOVER: Record<Lang, { trade: string; pain: string; other: string }> = {
  en: { trade: "Gladly. To understand your situation: which sector does your business work in?", pain: "Thank you. Where does your business lose the most time or money today?", other: "Another sector" },
  it: { trade: "Volentieri. Per capire meglio la tua situazione: in quale settore opera la tua impresa?", pain: "Grazie. Dove perde più tempo o denaro la tua impresa oggi?", other: "Un altro settore" },
  de: { trade: "Gern. Damit ich Ihre Lage verstehe: In welcher Branche ist Ihr Betrieb tätig?", pain: "Vielen Dank. Wo verliert Ihr Betrieb heute am meisten Zeit oder Geld?", other: "Eine andere Branche" },
  fa: { trade: "با کمال میل. برای اینکه وضعیت شما را بهتر بشناسم: کسب‌وکار شما در چه حوزه‌ای فعالیت می‌کند؟", pain: "سپاسگزارم. کسب‌وکار شما امروز بیشترین زمان یا هزینه را کجا از دست می‌دهد؟", other: "حوزهٔ دیگر" },
};

/**
 * Problem discovery without a model: when the visitor is vague, ask at most two short questions (sector, then where
 * time or money is lost) with answer buttons, until the need is clear. Returns null when there is nothing to ask.
 */
export function discoverStep(input: { lang: Lang; userTexts: string[]; assistantTexts: string[]; industryKnown: boolean; trades: string[] }) {
  const d = DISCOVER[input.lang];
  if (input.userTexts.some((t) => detectNeeds(t).length)) return null;
  const asked = (q: string) => input.assistantTexts.includes(q);
  if (!input.industryKnown && !asked(d.trade)) return { reply: d.trade, options: [...input.trades, d.other] };
  if (!asked(d.pain)) return { reply: d.pain, options: NEEDS.map((n) => PAIN_LABELS[input.lang][n]) };
  return null;
}
