/*
 * Text inside a customer's data export (README and Persona profile headings), per dashboard language.
 * Javad 2026-12-17: the company owns its Persona and its data and can take all of it anywhere.
 */
const en = {
  title: "Your company's data: everything, yours to keep",
  intro: "This archive holds everything {company} built and stored with Legend Partner up to {date}. It belongs to you: use it in any other tool, AI assistant or provider.",
  inside: "What is inside",
  items: [
    "persona/persona.md: your Persona as one readable document. Paste it into any AI assistant (ChatGPT, Claude, Gemini, Copilot) as context and it knows your company.",
    "persona/persona.json: the same Persona in an open, documented format (legendpartner.persona v1) for other software.",
    "persona/public-profile.jsonld: only what you made public, as schema.org data that search engines and AI agents read.",
    "data.json: every record we hold about your company, machine-readable (GDPR art. 15 and 20).",
    "tables/*.csv: the main lists (facts, projects, invoices, contracts…) to open in Excel or Google Sheets.",
    "files/: the files you sent us, we sent you, and the ones your Persona learned from.",
  ],
  partsTitle: "More files",
  parts: "Your files did not fit in one download. This is part {part} of {total}; download the other parts from My data in your dashboard.",
  notes: "Good to know",
  noteList: [
    "Suppliers who worked for you appear under the names you saw in your rooms. Our internal costs and margins are not part of your data.",
    "Contracts and invoices also stay with us for 10 years, as Italian law requires.",
    "Questions or a different format: ask in the dashboard chat.",
  ],
  profile: "Persona of {company}",
  profileHint: "How to use this file: give it to any AI assistant or new provider as background about our company. Facts marked private are for your own use.",
  company: "Company",
  summary: "Summary",
  team: "Team",
  modules: "Active areas",
  tasks: "Open work",
  source: "source",
  due: "due",
  fields: { name: "Name", country: "Country", industry: "Industry", nace: "NACE code", size: "Size" },
  sources: { customer: "you", company_page: "public web", intake: "your documents", api: "your apps", team: "our team" } as Record<string, string>,
  visibility: { public: "public", private: "private", managers: "managers only" } as Record<string, string>,
};

export type ExportCopy = typeof en;

const it: ExportCopy = {
  title: "I dati della vostra impresa: tutto, vostro per sempre",
  intro: "Questo archivio contiene tutto ciò che {company} ha costruito e salvato con Legend Partner fino al {date}. È vostro: usatelo in qualsiasi altro strumento, assistente AI o fornitore.",
  inside: "Cosa contiene",
  items: [
    "persona/persona.md: la vostra Persona in un unico documento leggibile. Incollatelo in qualsiasi assistente AI (ChatGPT, Claude, Gemini, Copilot) come contesto e conoscerà la vostra impresa.",
    "persona/persona.json: la stessa Persona in un formato aperto e documentato (legendpartner.persona v1) per altri software.",
    "persona/public-profile.jsonld: solo ciò che avete reso pubblico, come dati schema.org leggibili da motori di ricerca e agenti AI.",
    "data.json: tutti i dati che conserviamo sulla vostra impresa, in formato leggibile da macchina (GDPR art. 15 e 20).",
    "tables/*.csv: gli elenchi principali (fatti, progetti, fatture, contratti…) da aprire in Excel o Google Sheets.",
    "files/: i file che ci avete inviato, che vi abbiamo inviato e quelli da cui la Persona ha imparato.",
  ],
  partsTitle: "Altri file",
  parts: "I vostri file non stavano in un solo download. Questa è la parte {part} di {total}; scaricate le altre parti da I miei dati nell'area clienti.",
  notes: "Da sapere",
  noteList: [
    "I fornitori che hanno lavorato per voi compaiono con i nomi che vedevate nelle stanze. I nostri costi e margini interni non fanno parte dei vostri dati.",
    "Contratti e fatture restano anche da noi per 10 anni, come richiede la legge italiana.",
    "Domande o un altro formato: chiedete nella chat dell'area clienti.",
  ],
  profile: "Persona di {company}",
  profileHint: "Come usare questo file: datelo a qualsiasi assistente AI o nuovo fornitore come contesto sulla nostra impresa. I fatti segnati come privati sono per uso interno.",
  company: "Impresa",
  summary: "Sintesi",
  team: "Team",
  modules: "Aree attive",
  tasks: "Lavori aperti",
  source: "fonte",
  due: "scadenza",
  fields: { name: "Nome", country: "Paese", industry: "Settore", nace: "Codice NACE", size: "Dimensione" },
  sources: { customer: "voi", company_page: "web pubblico", intake: "vostri documenti", api: "vostre app", team: "il nostro team" },
  visibility: { public: "pubblico", private: "privato", managers: "solo responsabili" },
};

const de: ExportCopy = {
  title: "Die Daten Ihres Unternehmens: alles, für immer Ihres",
  intro: "Dieses Archiv enthält alles, was {company} bis zum {date} bei Legend Partner aufgebaut und gespeichert hat. Es gehört Ihnen: Nutzen Sie es in jedem anderen Werkzeug, KI-Assistenten oder bei jedem Anbieter.",
  inside: "Inhalt",
  items: [
    "persona/persona.md: Ihre Persona als ein lesbares Dokument. Fügen Sie es in einen beliebigen KI-Assistenten (ChatGPT, Claude, Gemini, Copilot) als Kontext ein, und er kennt Ihr Unternehmen.",
    "persona/persona.json: dieselbe Persona in einem offenen, dokumentierten Format (legendpartner.persona v1) für andere Software.",
    "persona/public-profile.jsonld: nur was Sie öffentlich gemacht haben, als schema.org-Daten für Suchmaschinen und KI-Agenten.",
    "data.json: alle Daten, die wir über Ihr Unternehmen speichern, maschinenlesbar (DSGVO Art. 15 und 20).",
    "tables/*.csv: die wichtigsten Listen (Fakten, Projekte, Rechnungen, Verträge…) für Excel oder Google Sheets.",
    "files/: die Dateien, die Sie uns geschickt haben, die wir Ihnen geschickt haben, und die, aus denen Ihre Persona gelernt hat.",
  ],
  partsTitle: "Weitere Dateien",
  parts: "Ihre Dateien passten nicht in einen Download. Dies ist Teil {part} von {total}; die anderen Teile laden Sie unter Meine Daten im Kundenbereich.",
  notes: "Gut zu wissen",
  noteList: [
    "Lieferanten, die für Sie gearbeitet haben, erscheinen unter den Namen aus Ihren Räumen. Unsere internen Kosten und Margen gehören nicht zu Ihren Daten.",
    "Verträge und Rechnungen bewahren wir außerdem 10 Jahre auf, wie das italienische Recht es verlangt.",
    "Fragen oder ein anderes Format: fragen Sie im Chat des Kundenbereichs.",
  ],
  profile: "Persona von {company}",
  profileHint: "So nutzen Sie diese Datei: Geben Sie sie einem KI-Assistenten oder neuen Anbieter als Hintergrund zu unserem Unternehmen. Als privat markierte Fakten sind für den eigenen Gebrauch.",
  company: "Unternehmen",
  summary: "Zusammenfassung",
  team: "Team",
  modules: "Aktive Bereiche",
  tasks: "Offene Arbeit",
  source: "Quelle",
  due: "fällig",
  fields: { name: "Name", country: "Land", industry: "Branche", nace: "NACE-Code", size: "Größe" },
  sources: { customer: "Sie", company_page: "öffentliches Web", intake: "Ihre Dokumente", api: "Ihre Apps", team: "unser Team" },
  visibility: { public: "öffentlich", private: "privat", managers: "nur Führungskräfte" },
};

const fa: ExportCopy = {
  title: "داده‌های شرکت شما: همه‌اش، برای همیشه مال شما",
  intro: "این بسته همهٔ چیزهایی است که {company} تا {date} در Legend Partner ساخته و ذخیره کرده است. مال شماست: در هر ابزار، دستیار هوش مصنوعی یا ارائه‌دهندهٔ دیگری از آن استفاده کنید.",
  inside: "داخل این بسته",
  items: [
    "persona/persona.md: پرسونای شما در یک سند خوانا. آن را به‌عنوان زمینه در هر دستیار هوش مصنوعی (ChatGPT، Claude، Gemini، Copilot) بگذارید تا شرکت شما را بشناسد.",
    "persona/persona.json: همان پرسونا در قالبی باز و مستند (legendpartner.persona v1) برای نرم‌افزارهای دیگر.",
    "persona/public-profile.jsonld: فقط آنچه عمومی کرده‌اید، به‌صورت داده‌های schema.org برای موتورهای جستجو و عامل‌های هوش مصنوعی.",
    "data.json: همهٔ داده‌هایی که دربارهٔ شرکت شما نگه می‌داریم، قابل خواندن برای ماشین (GDPR مادهٔ ۱۵ و ۲۰).",
    "tables/*.csv: فهرست‌های اصلی (واقعیت‌ها، پروژه‌ها، فاکتورها، قراردادها…) برای باز کردن در Excel یا Google Sheets.",
    "files/: فایل‌هایی که برای ما فرستادید، ما برایتان فرستادیم، و فایل‌هایی که پرسونا از آن‌ها یاد گرفت.",
  ],
  partsTitle: "فایل‌های بیشتر",
  parts: "فایل‌های شما در یک دانلود جا نشد. این بخش {part} از {total} است؛ بخش‌های دیگر را از «داده‌های من» در داشبورد دانلود کنید.",
  notes: "خوب است بدانید",
  noteList: [
    "تأمین‌کنندگانی که برایتان کار کردند با همان نامی که در اتاق‌ها می‌دیدید آمده‌اند. هزینه‌ها و حاشیهٔ سود داخلی ما جزو داده‌های شما نیست.",
    "قراردادها و فاکتورها طبق قانون ایتالیا ۱۰ سال نزد ما هم می‌مانند.",
    "سؤال یا قالب دیگری می‌خواهید: در چت داشبورد بپرسید.",
  ],
  profile: "پرسونای {company}",
  profileHint: "طرز استفاده: این فایل را به‌عنوان پیش‌زمینه دربارهٔ شرکت ما به هر دستیار هوش مصنوعی یا ارائه‌دهندهٔ جدید بدهید. واقعیت‌های خصوصی برای استفادهٔ خودتان است.",
  company: "شرکت",
  summary: "خلاصه",
  team: "تیم",
  modules: "بخش‌های فعال",
  tasks: "کارهای باز",
  source: "منبع",
  due: "سررسید",
  fields: { name: "نام", country: "کشور", industry: "صنعت", nace: "کد NACE", size: "اندازه" },
  sources: { customer: "خودتان", company_page: "وب عمومی", intake: "اسناد شما", api: "اپ‌های شما", team: "تیم ما" },
  visibility: { public: "عمومی", private: "خصوصی", managers: "فقط مدیران" },
};

const COPY: Record<string, ExportCopy> = { en, it, de, fa };
export const exportCopy = (lang: string) => COPY[lang] ?? en;
export const fill = (s: string, vars: Record<string, string | number>) => s.replace(/\{(\w+)\}/g, (_, k) => String(vars[k] ?? ""));
