// Buying agents in the customer portal (order loop C, 2026-12-26): the buying key and the orders to confirm.
type C = {
  title: string;
  intro: string;
  name: string;
  perOrder: string;
  perMonth: string;
  webhook: string;
  webhookHint: string;
  create: string;
  shownOnce: string;
  secret: string;
  docs: string;
  keys: string;
  caps: string;
  revoke: string;
  revoked: string;
  log: string;
  logEmpty: string;
  pendingTitle: string;
  pendingIntro: string;
  by: string;
  perMonthShort: string;
  confirm: string;
  decline: string;
  confirmed: string;
  declined: string;
};

const en: C = {
  title: "Let your AI agent buy for you",
  intro: "A key for an outside AI agent (yours or your provider's) to order our services, give material, check the work and rate it. Every order waits for a person at your company to confirm it here. Your company is bound by what you confirm.",
  name: "Name of the agent",
  perOrder: "Most per order (€)",
  perMonth: "Most per month (€)",
  webhook: "Webhook for order news (optional)",
  webhookHint: "A public https address. Each message is signed with the secret shown once below (header X-LP-Signature).",
  create: "Create buying key",
  shownOnce: "Copy it now: we show this key only once.",
  secret: "Webhook secret",
  docs: "How the agent uses it: POST /api/v1/agent/orders, GET /api/v1/agent/orders/{id}, then /input, /review, /rate, /cancel.",
  keys: "Buying keys",
  caps: "{order} per order · {month} per month",
  revoke: "Revoke",
  revoked: "revoked",
  log: "Last webhook messages",
  logEmpty: "No messages yet.",
  pendingTitle: "Your agent wants to order",
  pendingIntro: "Nothing starts until you confirm. Unconfirmed requests close after 7 days.",
  by: "asked by {key}",
  perMonthShort: "{amount}/month",
  confirm: "Confirm the order",
  decline: "Decline",
  confirmed: "Confirmed: the order has started.",
  declined: "Declined.",
};

const it: C = {
  title: "Fate comprare il vostro agente AI",
  intro: "Una chiave per un agente AI esterno (vostro o del vostro fornitore) che ordina i nostri servizi, fornisce il materiale, verifica il lavoro e lo valuta. Ogni ordine aspetta che una persona della vostra azienda lo confermi qui. L'azienda è vincolata da ciò che confermate.",
  name: "Nome dell'agente",
  perOrder: "Massimo per ordine (€)",
  perMonth: "Massimo al mese (€)",
  webhook: "Webhook per le novità sugli ordini (facoltativo)",
  webhookHint: "Un indirizzo https pubblico. Ogni messaggio è firmato con il segreto mostrato una sola volta qui sotto (header X-LP-Signature).",
  create: "Crea chiave di acquisto",
  shownOnce: "Copiatela ora: mostriamo questa chiave una sola volta.",
  secret: "Segreto del webhook",
  docs: "Come la usa l'agente: POST /api/v1/agent/orders, GET /api/v1/agent/orders/{id}, poi /input, /review, /rate, /cancel.",
  keys: "Chiavi di acquisto",
  caps: "{order} per ordine · {month} al mese",
  revoke: "Revoca",
  revoked: "revocata",
  log: "Ultimi messaggi webhook",
  logEmpty: "Ancora nessun messaggio.",
  pendingTitle: "Il vostro agente vuole ordinare",
  pendingIntro: "Non parte nulla finché non confermate. Le richieste non confermate si chiudono dopo 7 giorni.",
  by: "richiesto da {key}",
  perMonthShort: "{amount}/mese",
  confirm: "Conferma l'ordine",
  decline: "Rifiuta",
  confirmed: "Confermato: l'ordine è partito.",
  declined: "Rifiutato.",
};

const de: C = {
  title: "Lassen Sie Ihren KI-Agenten einkaufen",
  intro: "Ein Schlüssel für einen externen KI-Agenten (Ihren oder den Ihres Dienstleisters), der unsere Leistungen bestellt, Material liefert, die Arbeit prüft und bewertet. Jede Bestellung wartet, bis eine Person Ihres Unternehmens sie hier bestätigt. Ihr Unternehmen ist an das gebunden, was Sie bestätigen.",
  name: "Name des Agenten",
  perOrder: "Höchstens pro Bestellung (€)",
  perMonth: "Höchstens pro Monat (€)",
  webhook: "Webhook für Bestellnachrichten (optional)",
  webhookHint: "Eine öffentliche https-Adresse. Jede Nachricht ist mit dem unten einmal gezeigten Geheimnis signiert (Header X-LP-Signature).",
  create: "Einkaufsschlüssel erstellen",
  shownOnce: "Jetzt kopieren: Wir zeigen diesen Schlüssel nur einmal.",
  secret: "Webhook-Geheimnis",
  docs: "So nutzt ihn der Agent: POST /api/v1/agent/orders, GET /api/v1/agent/orders/{id}, dann /input, /review, /rate, /cancel.",
  keys: "Einkaufsschlüssel",
  caps: "{order} pro Bestellung · {month} pro Monat",
  revoke: "Widerrufen",
  revoked: "widerrufen",
  log: "Letzte Webhook-Nachrichten",
  logEmpty: "Noch keine Nachrichten.",
  pendingTitle: "Ihr Agent möchte bestellen",
  pendingIntro: "Nichts startet, bevor Sie bestätigen. Unbestätigte Anfragen schließen nach 7 Tagen.",
  by: "angefragt von {key}",
  perMonthShort: "{amount}/Monat",
  confirm: "Bestellung bestätigen",
  decline: "Ablehnen",
  confirmed: "Bestätigt: Die Bestellung ist gestartet.",
  declined: "Abgelehnt.",
};

const fa: C = {
  title: "بگذارید ایجنت هوش مصنوعی‌تان برایتان خرید کند",
  intro: "یک کلید برای ایجنت هوش مصنوعی بیرونی (مال خودتان یا شرکت خدمات‌دهنده‌تان) که خدمات ما را سفارش می‌دهد، مدارک را می‌فرستد، کار را بررسی می‌کند و امتیاز می‌دهد. هر سفارش منتظر می‌ماند تا یک نفر از شرکت شما همین‌جا تأییدش کند. شرکت شما به چیزی که تأیید می‌کنید متعهد است.",
  name: "نام ایجنت",
  perOrder: "حداکثر برای هر سفارش (یورو)",
  perMonth: "حداکثر در ماه (یورو)",
  webhook: "وب‌هوک برای خبرهای سفارش (اختیاری)",
  webhookHint: "یک آدرس https عمومی. هر پیام با رمزی امضا می‌شود که پایین فقط یک بار نشان داده می‌شود (هدر X-LP-Signature).",
  create: "ساخت کلید خرید",
  shownOnce: "همین حالا کپی کنید: این کلید فقط یک بار نشان داده می‌شود.",
  secret: "رمز وب‌هوک",
  docs: "ایجنت این‌طور از آن استفاده می‌کند: POST /api/v1/agent/orders، GET /api/v1/agent/orders/{id}، بعد /input، /review، /rate، /cancel.",
  keys: "کلیدهای خرید",
  caps: "{order} برای هر سفارش · {month} در ماه",
  revoke: "لغو کلید",
  revoked: "لغو شده",
  log: "آخرین پیام‌های وب‌هوک",
  logEmpty: "هنوز پیامی نیست.",
  pendingTitle: "ایجنت شما می‌خواهد سفارش دهد",
  pendingIntro: "تا شما تأیید نکنید هیچ کاری شروع نمی‌شود. درخواست‌های تأییدنشده بعد از ۷ روز بسته می‌شوند.",
  by: "درخواست از {key}",
  perMonthShort: "ماهانه {amount}",
  confirm: "تأیید سفارش",
  decline: "رد کردن",
  confirmed: "تأیید شد: سفارش شروع شد.",
  declined: "رد شد.",
};

const ALL: Record<string, C> = { en, it, de, fa };
export const agentBuyCopy = (lang: string) => ALL[lang.slice(0, 2)] ?? en;
