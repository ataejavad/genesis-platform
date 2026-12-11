// Words that tell us a visitor's trade or need, in the languages of the sites (it, de, en, fa).
// Used on searches on our site, the ad keyword (utm_term) and campaign names; free, no AI call (free-first).
// A new industry site = one line here plus its research file.

export const NEEDS = ["deadlines", "tenders", "sales", "service", "money", "law", "team"] as const;
export type Need = (typeof NEEDS)[number];

export const INDUSTRY_WORDS: Record<string, string[]> = {
  installers: ["impiant", "idraul", "elettric", "caldai", "climatizz", "termoidraul", "fotovolt", "pompa di calore", "installat", "installer", "plumb", "electrician", "hvac", "heating", "heat pump", "sanitär", "elektroinstall", "heizung", "نصاب", "تاسیسات", "تأسیسات", "لوله‌کش"],
  metal: ["metal", "carpenteri", "lamier", "saldat", "officin", "torneri", "fresatur", "steel", "welding", "sheet metal", "machining", "stahlbau", "blech", "schweiß", "zerspan", "فلز", "جوشکاری"],
  glass: ["vetr", "serrament", "finestr", "glass", "glazing", "window", "glaser", "fenster", "شیشه", "پنجره"],
};

export const NEED_WORDS: Record<Need, string[]> = {
  deadlines: ["bonus", "incentiv", "scadenz", "agevolaz", "credito d'imposta", "conto termico", "förder", "frist", "zuschuss", "grant", "deadline", "incentive", "subsid", "مشوق", "مهلت", "یارانه"],
  tenders: ["gara", "gare", "appalt", "bando", "bandi", "mepa", "ausschreib", "vergabe", "tender", "procurement", "مناقصه"],
  sales: ["preventiv", "clienti", "vendit", "angebot", "kunden", "quote", "sales", "lead", "customer", "پیش‌فاکتور", "فروش", "مشتری"],
  service: ["telefon", "chiamat", "assistenz", "intervent", "anruf", "kundendienst", "phone", "call", "field service", "تلفن", "پشتیبانی"],
  money: ["costi", "fattur", "risparm", "kosten", "rechnung", "sparen", "cost", "invoice", "saving", "cash", "هزینه", "فاکتور"],
  law: ["normativ", "obblig", "sicurezza", "f-gas", "fgas", "patente", "gdpr", "nis2", "vorschrift", "pflicht", "compliance", "regulation", "قانون", "مقررات"],
  team: ["personale", "assunz", "dipendent", "mitarbeiter", "personal", "hiring", "staff", "team", "استخدام", "نیرو"],
};
