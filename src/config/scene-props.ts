/*
 * Objects the general opening scene can draw (src/ui/trade/scenes.ts), so a new industry gets a scene from its own
 * work without anyone coding it (2026-12-31: the bakery page opened on plain slabs). Each of a segment's four stages
 * shows one to three of these objects. The pack writer picks them per stage; a pack without a choice gets them from
 * the stage names by the word lists below (the trade's own words in each language). Unknown words fall back to crates.
 */

export const SCENE_PROPS = ["sack", "mixer", "dough", "oven", "tray", "bread", "counter", "van", "crates", "document", "screen", "shelf", "machine", "tank", "chair", "calendar", "phone", "truck"] as const;
export type SceneProp = (typeof SCENE_PROPS)[number];

// word stems per object, all languages together (stage names are short and the stems rarely collide)
const WORDS: [SceneProp, RegExp][] = [
  // service trades (clinics, salons, offices) and haulage, added after dental practices DE and road haulage GB
  ["chair", /treat|patient|chair|clinic|dental|surgery|salon|hair|beauty|therap|consult|check-?up|prophyla|behandl|stuhl|paziente|poltron|visita|cura\b|درمان|بیمار|صندلی/i],
  ["calendar", /appoint|book(?!keep)|schedul|calendar|recall|roster|shift|termin|kalender|dienstplan|appuntament|agenda|turni|نوبت|تقویم/i],
  ["phone", /phone|call|inquir|enquir|reception|front desk|telefon|anruf|empfang|chiamat|accoglien|تلفن|تماس|پذیرش/i],
  ["truck", /truck|lorry|haul|freight|trailer|fleet|tachograph|lkw|fracht|camion|autotrasport|flotta|کامیون|باربری/i],
  ["oven", /oven|bak|roast|forn|cott|ofen|back|brenn|تنور|پخت|کوره/i],
  ["dough", /dough|ferment|proof|rise|lievit|impast|teig|gär|خمیر/i],
  ["mixer", /mix|knead|prepar|blend|kneten|misch|مخلوط|ورز/i],
  ["sack", /flour|grain|ingredient|raw material|intake|farin|mehl|zutat|materia prima|آرد|مواد اولیه/i],
  ["bread", /bread|loa[fv]|roll|pane|brot|نان/i],
  ["tray", /pastr|tray|cake|lamina|teglia|pasticc|gebäck|torte|شیرینی/i],
  ["counter", /counter|retail|shop|store front|storefront|display|sale|banco|negozi|vendit|laden|theke|verkauf|فروش|ویترین/i],
  ["van", /deliver|transport|route|dispatch|ship|consegn|spedi|liefer|versand|ارسال|تحویل|حمل/i],
  ["crates", /pack|order|stock|batch|ordin|confez|bestell|verpack|سفارش|بسته/i],
  ["document", /invoice|bill|plan\b|receipt|till|scontrin|corrispettiv|kasse|بن فروش|رسید|document|record|log|haccp|complian|certif|trace|quote|permit|fattur|registr|preventiv|rechnung|nachweis|angebot|فاکتور|سند|مدرک/i],
  ["screen", /digital|online|portal|app\b|software|monitor|booking|prenot|buchung|سامانه|نرم‌افزار/i],
  ["shelf", /storage|warehouse|shelf|magazzin|scaffal|lager|regal|انبار/i],
  ["machine", /machin|cnc|cut|weld|press|bend|install|macchin|maschin|montag|دستگاه|برش|جوش/i],
  ["tank", /tank|boiler|cylinder|silo|serbato|kessel|مخزن/i],
];

/** Objects for one stage name: the first two that match its words, else crates. */
export function propsForStage(stage: string): SceneProp[] {
  const hit = WORDS.filter(([, re]) => re.test(stage)).map(([p]) => p);
  return hit.length ? hit.slice(0, 2) : ["crates"];
}

/** Objects for a segment's four stages: the writer's choice where it made one, else from the stage names. */
export const propsFor = (stages: string[], chosen?: SceneProp[][]): SceneProp[][] => stages.map((s, i) => (chosen?.[i]?.length ? chosen[i].slice(0, 3) : propsForStage(s)));
