import { maskContacts } from "./partner-rules";

/*
 * The filter in the middle of every room (Javad 2026-12-15). Rules only, no AI: it runs on every message, costs
 * nothing and never sends a customer's words to an outside model. Ordinary work (questions, files, progress) passes
 * at once; five kinds of message wait for our team (as on Fiverr/Upwork and in Alibaba's buyer agent):
 *   contact     a phone number, email or link (also hidden in what the other side reads)
 *   price       a new price, discount or cost
 *   commitment  a promise, guarantee, date or contract term
 *   complaint   dissatisfaction, a refund, something not working
 *   bypass      an attempt to work around us (directly, WhatsApp, "call me")
 * plus `limit` when an AI member writes beyond the authority its company gave it.
 * Names the author's own side would rather not show (company and people) are replaced, never held.
 */

export type Risk = "contact" | "price" | "commitment" | "complaint" | "bypass" | "limit" | "file";
export const RISKS: Risk[] = ["contact", "price", "commitment", "complaint", "bypass", "limit", "file"];

const RULES: Record<Exclude<Risk, "contact" | "limit" | "file">, RegExp[]> = {
  price: [
    /€\s?\d|\d\s?€|\b\d[\d.,]*\s?(eur|euro|k€)\b|\$\s?\d/i,
    /\b(price|pricing|cost|quote|discount|rate|fee|budget|cheaper|prezz\w*|cost[oi]|preventiv\w*|scont\w*|tariff\w*|preis\w*|kosten|angebot\w*|rabatt|honorar)\b/i,
    /(قیمت|هزینه|تخفیف|بودجه|نرخ|پیش‌فاکتور)/,
  ],
  commitment: [
    /\b(guarantee\w*|promise\w*|commit\w*|deadline|contract|penalt\w*|warrant\w*|garanti\w*|prometto|promettiamo|impegn\w*|scadenza|contratto|penale|vertrag\w*|versprech\w*|zusage|frist|termin)\b/i,
    /\b(by|before|entro|bis|innerhalb)\s+(the\s+)?(\d{1,2}([./-]\d{1,2})?|monday|tuesday|wednesday|thursday|friday|saturday|sunday|lunedì|martedì|mercoledì|giovedì|venerdì|montag|dienstag|mittwoch|donnerstag|freitag|end of|fine|ende)/i,
    /\b(within|in|entro|innerhalb von)\s+\d+\s*(days?|weeks?|giorni|settimane|tagen?|wochen)\b/i,
    /(تضمین|قول می|تعهد|قرارداد|مهلت|تا تاریخ|ظرف \d+ روز)/,
  ],
  complaint: [
    /\b(complain\w*|unhappy|not (happy|satisfied|working)|doesn'?t work|broken|refund|disappoint\w*|unacceptable|reclam\w*|lamentel\w*|insoddisf\w*|non funziona|rimbors\w*|delus\w*|inaccettabile|beschwer\w*|unzufrieden|funktioniert nicht|erstatt\w*|enttäusch\w*|inakzeptabel)\b/i,
    /(شکایت|ناراضی|کار نمی‌کند|خراب|بازپرداخت|پس بدهید|غیرقابل قبول)/,
  ],
  bypass: [
    /\b(directly|off[- ]platform|outside (the )?platform|without (legend|you)|whats\s?app|telegram|signal|skype|zoom|teams|call me|my (number|email|phone)|direttamente|fuori (dalla )?piattaforma|chiamami|il mio (numero|cellulare)|senza (di voi|legend)|direkt|außerhalb|ruf(en sie)? mich an|meine (nummer|e-?mail)|ohne (sie|legend))\b/i,
    /(مستقیم|بیرون از (پلتفرم|سایت)|واتساپ|تلگرام|شماره(‌ام| من)|ایمیل من|زنگ بزن)/,
  ],
};

/** Replaces whole-word names (company, people) with a neutral label. */
function hideNames(text: string, names: string[], label: string) {
  let out = text;
  for (const n of names.map((x) => x.trim()).filter((x) => x.length >= 3).sort((a, b) => b.length - a.length)) {
    const re = new RegExp(`(?<![\\p{L}\\p{N}])${n.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![\\p{L}\\p{N}])`, "giu");
    out = out.replace(re, label);
  }
  return out;
}

// legal forms and everyday words that are part of many company names: never hidden on their own
const COMMON = new Set("gmbh srl spa snc sas sapa srls ltd limited inc llc plc corp company group holding studio digital solutions solution services service consulting agency labs lab tech systems system partners partner team italia italy germany deutschland automazioni automation software web media design marketing".split(" "));

/**
 * A name plus its distinctive words (surname, brand word), so "Anna Neri" also hides "Neri" in "Neri Automazioni"
 * (sim test 2026-12-26: a supplier's business name passed to the customer in a white-label project room).
 */
export function nameParts(...names: (string | null | undefined)[]) {
  const out = new Set<string>();
  for (const n of names) {
    const v = n?.trim();
    if (!v) continue;
    out.add(v);
    for (const w of v.split(/[\s,.()&/+-]+/)) if (w.length >= 4 && !COMMON.has(w.toLowerCase())) out.add(w);
  }
  return [...out];
}

export type FilterResult = { shown: string; risk: Risk[]; hold: boolean };

/**
 * What the other side may read, and why (if at all) it waits for our team.
 * `hide`: the author's own names; `labels`: the words that replace contacts and names in the reader's language.
 */
export function filterMessage(text: string, opts: { hide?: string[]; labels?: { contact: string; name: string } } = {}): FilterResult {
  const labels = opts.labels ?? { contact: "[contact hidden]", name: "[name hidden]" };
  const masked = maskContacts(text, labels.contact);
  const shown = hideNames(masked.shown, opts.hide ?? [], labels.name);
  const risk: Risk[] = [];
  if (masked.flagged) risk.push("contact");
  for (const [k, list] of Object.entries(RULES) as [Risk, RegExp[]][]) if (list.some((re) => re.test(text))) risk.push(k);
  return { shown, risk, hold: risk.length > 0 };
}

/** An AI member (Persona or agent) quoting above its company's limit, or committing without leave, waits for a person. */
export function overLimit(limits: { maxPriceEur?: number; mayCommit?: boolean }, offer: { priceEur?: number } | null, risk: Risk[]) {
  if (offer?.priceEur != null && limits.maxPriceEur != null && offer.priceEur > limits.maxPriceEur) return true;
  if (risk.includes("commitment") && !limits.mayCommit) return true;
  return false;
}
