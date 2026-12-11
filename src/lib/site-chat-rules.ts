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
    human: "Of course. Leave your email and a person from our team writes back within one working day.",
    price: "Every solution has a fixed monthly fee, shown as \"from €\" on its card; the exact price comes after the free check, with no long contract.",
    who: "We find, set up and run whatever best solves a concrete problem in your trade (calls, quotes, paperwork, deadlines) for a fixed monthly fee.",
    ai: "Yes, I am an AI assistant. A person from our team checks every offer, and you can ask for a person any time.",
    privacy: "Data stays in the EU and we only use what you choose to give us. Please do not type personal details here.",
    where: "We start with small firms in Italy and Germany; the site also speaks English and Persian.",
    hello: "Hello! Ask me anything about your firm, or pick one of the options below.",
    thanks: "You are welcome. Anything else I can help with?",
    other: "Good question. In short: the free 60-second check shows what fits your firm; or ask a person from our team.",
  },
  it: {
    human: "Certo. Lascia la tua email e una persona del nostro team ti risponde entro un giorno lavorativo.",
    price: "Ogni soluzione ha un canone mensile fisso, indicato come \"da €\" sulla scheda; il prezzo esatto arriva dopo il check gratuito, senza contratti lunghi.",
    who: "Troviamo, attiviamo e gestiamo ciò che risolve meglio un problema concreto del tuo settore (chiamate, preventivi, pratiche, scadenze) a canone mensile fisso.",
    ai: "Sì, sono un assistente IA. Una persona del nostro team verifica ogni offerta e puoi chiedere una persona quando vuoi.",
    privacy: "I dati restano nell'UE e usiamo solo ciò che scegli di darci. Per favore non scrivere qui dati personali.",
    where: "Partiamo dalle piccole imprese in Italia e Germania; il sito parla anche inglese e persiano.",
    hello: "Ciao! Chiedimi pure qualcosa sulla tua impresa, o scegli un'opzione qui sotto.",
    thanks: "Prego. Posso aiutarti in altro?",
    other: "Bella domanda. In breve: il check gratuito di 60 secondi mostra cosa fa per te; oppure chiedi una persona del team.",
  },
  de: {
    human: "Gern. Hinterlassen Sie Ihre E-Mail, und eine Person aus unserem Team antwortet innerhalb eines Werktags.",
    price: "Jede Lösung hat eine feste Monatsgebühr, als \"ab €\" auf der Karte; den genauen Preis gibt es nach dem Gratis-Check, ohne lange Bindung.",
    who: "Wir finden, richten ein und betreiben, was ein konkretes Problem Ihres Gewerks am besten löst (Anrufe, Angebote, Papierkram, Fristen), zum festen Monatspreis.",
    ai: "Ja, ich bin ein KI-Assistent. Jedes Angebot prüft ein Mensch, und Sie können jederzeit eine Person verlangen.",
    privacy: "Daten bleiben in der EU, und wir nutzen nur, was Sie uns geben. Bitte geben Sie hier keine persönlichen Daten ein.",
    where: "Wir starten mit kleinen Betrieben in Italien und Deutschland; die Seite gibt es auch auf Englisch und Persisch.",
    hello: "Hallo! Fragen Sie mich etwas zu Ihrem Betrieb, oder wählen Sie unten eine Option.",
    thanks: "Gern geschehen. Kann ich sonst noch helfen?",
    other: "Gute Frage. Kurz: Der 60-Sekunden-Gratis-Check zeigt, was zu Ihnen passt; oder fragen Sie eine Person aus dem Team.",
  },
  fa: {
    human: "حتماً. ایمیلتان را بگذارید، یکی از همکاران ما تا یک روز کاری جواب می‌دهد.",
    price: "هر راه‌حل یک هزینهٔ ماهانهٔ ثابت دارد که با «از €» روی کارتش آمده؛ قیمت دقیق بعد از چک رایگان مشخص می‌شود، بدون قرارداد طولانی.",
    who: "ما هر چیزی را که یک مشکل مشخص صنف شما (تماس‌ها، پیش‌فاکتور، کاغذبازی، مهلت‌ها) را بهتر حل می‌کند پیدا، راه‌اندازی و اداره می‌کنیم، با هزینهٔ ماهانهٔ ثابت.",
    ai: "بله، من دستیار هوش مصنوعی هستم. هر پیشنهاد را یک انسان بررسی می‌کند و هر وقت بخواهید می‌توانید با یک نفر صحبت کنید.",
    privacy: "داده‌ها در اتحادیهٔ اروپا می‌ماند و فقط از چیزی که خودتان بدهید استفاده می‌کنیم. لطفاً اینجا اطلاعات شخصی ننویسید.",
    where: "از شرکت‌های کوچک ایتالیا و آلمان شروع کرده‌ایم؛ سایت به انگلیسی و فارسی هم هست.",
    hello: "سلام! هر سؤالی دربارهٔ شرکتتان دارید بپرسید، یا یکی از گزینه‌های پایین را بزنید.",
    thanks: "خواهش می‌کنم. کار دیگری هست که کمک کنم؟",
    other: "سؤال خوبی است. خلاصه: چک رایگان ۶۰ ثانیه‌ای نشان می‌دهد چه چیزی به کار شما می‌آید؛ یا با یکی از همکاران ما صحبت کنید.",
  },
};

const NEXT: Record<Intent | "other", Next> = { human: "human", price: "check", who: "check", ai: "human", privacy: "none", where: "check", hello: "none", thanks: "none", other: "check" };

/** Answer without a model: the common questions in the visitor's language, else a short honest steer. */
export function faqReply(text: string, lang: Lang): { reply: string; next: Next; intent: Intent | "other" } {
  const t = text.trim();
  const intent = INTENTS.find(([, re]) => re.test(t))?.[0] ?? "other";
  return { reply: FAQ[lang][intent], next: NEXT[intent], intent };
}

/** The visitor asks for a person: the chat offers the email hand-over instead of guessing. */
export const wantsHuman = (text: string) => INTENTS[0][1].test(text);
