/*
 * Trust hub rules (Javad 2026-12-17: "we become the trust hub between two companies that want to work together").
 * Layers built here: 1 who the company is (checks → level), 2 how it behaved with us (score), 5 confidentiality
 * (NDA per room). Layer 3 (money held by a licensed provider) and 4 (dispute) come later: escrow needs the company
 * registration; the complaint ladder already exists (complaints.ts).
 * We never write "guaranteed": the badge says what we checked and when, nothing more (EU unfair-practice rules).
 */

export type TrustKind = "vat" | "register" | "insurance" | "durc";
export type TrustLevel = "none" | "basic" | "verified";

export const TRUST = {
  kinds: ["vat", "register", "insurance", "durc"] as TrustKind[],
  // a check counts this many days after it was done (VIES/LEI are re-checked by the nightly job before they lapse)
  validDays: { vat: 365, register: 365, insurance: 365, durc: 120 } as Record<TrustKind, number>,
  // documents a company uploads; our team checks each within one working day
  documents: ["register", "insurance", "durc"] as TrustKind[],
  reviewHours: 24,
  // tell the company this many days before a check runs out (on its trust page and to our team)
  expiringDays: 14,
  // automatic re-check of VAT and LEI this many days before they lapse
  recheckDays: 30,
  // a score needs at least this many events (milestones, invoices, ratings), otherwise it shows "new"
  minEvents: 3,
  // weight of each part in the score; a part with no events is left out and the rest are scaled up
  weights: { onTime: 35, rating: 30, complaints: 20, payments: 15 } as Record<string, number>,
  // files up to 8 MB (same as rooms)
  fileMax: 8 * 1024 * 1024,
};

/** basic = VAT confirmed; verified = VAT + register + (insurance or DURC), all current. */
export function levelOf(ok: Set<TrustKind>): TrustLevel {
  if (!ok.has("vat")) return "none";
  if (ok.has("register") && (ok.has("insurance") || ok.has("durc"))) return "verified";
  return "basic";
}

/* ───────────── Mutual NDA for a room (Javad: layer 5) ───────────── */
// Template, not yet reviewed by a lawyer (same as the contract factory: shown as "not reviewed" in the cockpit).
export const NDA_VERSION = "NDA-ROOM-2026.1";

const NDA: Record<string, { title: string; body: string }> = {
  en: {
    title: "Mutual confidentiality agreement for this room",
    body: [
      "1. Parties. The company and the supplier of this room, each known to the other only through Legend Partner, who is party to this agreement and keeps the identities.",
      "2. Confidential information. Everything shared in this room that is marked confidential, and any business, technical or price information that a reasonable person would treat as confidential.",
      "3. Use. Each side uses the other side's confidential information only to prepare and carry out work in this room, and shares it only with its own staff and advisers who need it and are bound to the same duty.",
      "4. Exceptions. Information that is public, was already known, is received lawfully from someone else or must be disclosed by law (the other side is told first where allowed).",
      "5. Duration. Two years from today; for trade secrets as long as they stay secret.",
      "6. End. On request, each side deletes or returns the other side's confidential files, except copies the law requires to keep.",
      "7. Law. The law and courts of Legend Partner's seat apply. No licence or other right is granted.",
    ].join("\n"),
  },
  it: {
    title: "Accordo reciproco di riservatezza per questa stanza",
    body: [
      "1. Parti. L'azienda e il fornitore di questa stanza, che si conoscono solo tramite Legend Partner, parte di questo accordo e custode delle identità.",
      "2. Informazioni riservate. Tutto ciò che è condiviso in questa stanza con il segno «riservato» e ogni informazione commerciale, tecnica o di prezzo che una persona ragionevole considererebbe riservata.",
      "3. Uso. Ciascuna parte usa le informazioni riservate dell'altra solo per preparare e svolgere il lavoro di questa stanza e le condivide solo con collaboratori e consulenti che ne hanno bisogno e sono vincolati allo stesso obbligo.",
      "4. Eccezioni. Informazioni pubbliche, già note, ricevute lecitamente da terzi o da rivelare per legge (l'altra parte è avvisata prima, ove consentito).",
      "5. Durata. Due anni da oggi; per i segreti commerciali finché restano segreti.",
      "6. Fine. Su richiesta, ciascuna parte cancella o restituisce i file riservati dell'altra, salvo le copie che la legge impone di conservare.",
      "7. Legge. Si applicano la legge e il foro della sede di Legend Partner. Non si concede alcuna licenza né altro diritto.",
    ].join("\n"),
  },
  de: {
    title: "Gegenseitige Vertraulichkeitsvereinbarung für diesen Raum",
    body: [
      "1. Parteien. Das Unternehmen und der Anbieter dieses Raums, die einander nur über Legend Partner kennen; Legend Partner ist Partei dieser Vereinbarung und verwahrt die Identitäten.",
      "2. Vertrauliche Informationen. Alles, was in diesem Raum als vertraulich markiert geteilt wird, sowie geschäftliche, technische oder Preisinformationen, die ein vernünftiger Mensch als vertraulich ansieht.",
      "3. Nutzung. Jede Seite nutzt die vertraulichen Informationen der anderen nur, um die Arbeit in diesem Raum vorzubereiten und auszuführen, und gibt sie nur an eigene Mitarbeitende und Berater weiter, die sie brauchen und ebenso gebunden sind.",
      "4. Ausnahmen. Informationen, die öffentlich, bereits bekannt, rechtmäßig von Dritten erhalten oder gesetzlich offenzulegen sind (die andere Seite wird vorher informiert, soweit erlaubt).",
      "5. Dauer. Zwei Jahre ab heute; für Geschäftsgeheimnisse, solange sie geheim bleiben.",
      "6. Ende. Auf Verlangen löscht oder gibt jede Seite die vertraulichen Dateien der anderen zurück, außer gesetzlich aufzubewahrende Kopien.",
      "7. Recht. Es gelten das Recht und die Gerichte am Sitz von Legend Partner. Es werden keine Lizenzen oder sonstigen Rechte eingeräumt.",
    ].join("\n"),
  },
  fa: {
    title: "توافق‌نامه‌ی دوطرفه‌ی محرمانگی برای این اتاق",
    body: [
      "۱. طرفین. شرکت و تأمین‌کننده‌ی این اتاق که یکدیگر را فقط از طریق Legend Partner می‌شناسند؛ Legend Partner طرف این توافق و نگهدار هویت‌هاست.",
      "۲. اطلاعات محرمانه. هر چیزی که در این اتاق با علامت «محرمانه» به اشتراک گذاشته شود و هر اطلاعات تجاری، فنی یا قیمتی که یک فرد معقول آن را محرمانه بداند.",
      "۳. استفاده. هر طرف از اطلاعات محرمانه‌ی طرف دیگر فقط برای آماده‌سازی و انجام کار این اتاق استفاده می‌کند و آن را فقط با کارکنان و مشاورانی در میان می‌گذارد که به آن نیاز دارند و به همین تعهد پایبندند.",
      "۴. استثناها. اطلاعات عمومی، از قبل دانسته، دریافت‌شده‌ی قانونی از دیگران یا اطلاعاتی که قانون افشای آن را الزامی می‌کند (در صورت امکان، طرف دیگر پیش‌تر مطلع می‌شود).",
      "۵. مدت. دو سال از امروز؛ برای اسرار تجاری تا زمانی که محرمانه بمانند.",
      "۶. پایان. به درخواست، هر طرف فایل‌های محرمانه‌ی طرف دیگر را پاک یا بازمی‌گرداند، مگر نسخه‌هایی که قانون نگهداری‌شان را الزامی می‌کند.",
      "۷. قانون حاکم. قانون و دادگاه محل ثبت Legend Partner حاکم است. هیچ مجوز یا حق دیگری واگذار نمی‌شود.",
    ].join("\n"),
  },
};

export const ndaText = (lang: string) => NDA[lang] ?? NDA.en;
