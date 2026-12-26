import type { BrainCard } from "./brain";
import type { Db } from "@/db";
import { fmtEur, portalCopy } from "@/config/portal-copy";
import { normalize } from "@/lib/chat-match";
import { invoiceLabel, listGoals, listRequests, listServices, nextStep, pendingApprovals, type RequestKind, results } from "./portal";
import { INPUT_TEXTS } from "@/config/delivery-seeds";
import type { Actor } from "./actor";
import { addInput, customerNeeds, customerProjects, SILENCE } from "./projects";
import { inArray } from "drizzle-orm";
import { milestones } from "@/db/schema";
import { journeyCopy } from "@/config/journey-copy";
import { type Brief, draftBrief } from "./brief";
import { openComplaintFor, type Step } from "./complaints";
import { NOTICE_DAYS } from "./service";
import { personaCopy } from "@/config/persona-copy";
import { companyFile } from "./persona";
import { contractsFor } from "./contracts";
import { getCompany, invoicesFor, qrSvg } from "./finance";
import { paymentsFromEnv } from "@/providers/payments";
import { offerFor, onlineState } from "./payments";
import { workspaceCopy } from "@/config/workspace-copy";
import { BRAND } from "@/mock/data";
import { filesFor, type WorkspaceFile } from "./workspace";
import { APPS_RULE, appsForOrg, type AppView } from "./custom-apps";
import { appsCopy } from "@/config/apps-copy";
import { SHARE_RULE, sharingHome } from "./sharing";
import { sharingCopy } from "@/config/sharing-copy";

const fmtDay = (iso: string, lang: string) => new Intl.DateTimeFormat({ it: "it-IT", de: "de-DE", fa: "fa-IR" }[lang] ?? "en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${iso.slice(0, 10)}T12:00:00Z`));

/*
 * The dashboard home is a conversation (Javad 2026-10-25: "like Claude: the customer talks, and sees results
 * and what they need right there"). A reply is text plus cards. Cards are only these fixed types and are always
 * filled from the customer's own data on the server (generative UI that composes approved parts, never invents);
 * anything that changes something is a `confirm` card the customer presses. Without a Claude key the intent
 * comes from the multilingual word rules below; with a key Claude picks the intent and cards (portal-advisor.ts).
 */

export const INTENTS = ["complaint", "cancel", "files", "apps", "share", "contract", "about", "company", "results", "goals", "approvals", "materials", "projects", "services", "next", "problem", "support", "billing", "data", "requests", "help"] as const;
export type Intent = (typeof INTENTS)[number];

export type Card =
  | { type: "results"; data: Awaited<ReturnType<typeof results>> }
  | { type: "goals"; data: Awaited<ReturnType<typeof listGoals>> }
  | { type: "approvals"; data: { id: string; title: string; detail: string | null; link: string | null; milestone?: boolean; autoOn?: string | null }[] }
  | { type: "brief"; data: Brief }
  | { type: "complaint"; data: { text: string; step: Step | "support"; open: boolean } }
  | { type: "cancel"; data: { subs: { id: string; name: string; monthlyEur: number }[]; endsOn: string; text: string } }
  | { type: "services"; data: Awaited<ReturnType<typeof listServices>> }
  | { type: "projects"; data: Awaited<ReturnType<typeof customerProjects>> }
  | { type: "needs"; data: Awaited<ReturnType<typeof customerNeeds>> }
  | { type: "next"; data: NonNullable<Awaited<ReturnType<typeof nextStep>>> }
  | { type: "requests"; data: { id: string; kind: string; text: string; status: string; reply: string | null; createdAt: string; priceBy?: string | null }[] }
  | { type: "confirm"; kind: RequestKind; text: string }
  | { type: "files"; data: WorkspaceFile[] }
  | { type: "apps"; data: AppView[] }
  | { type: "share"; data: Awaited<ReturnType<typeof sharingHome>> }
  | { type: "teach"; data: { fileId: string; name: string } }
  | { type: "contracts"; data: ContractCardData[] }
  | { type: "invoices"; data: InvoiceCardData[] }
  | { type: "link"; href: string; label: string; download?: boolean }
  | { type: "mission"; data: { need: string } }
  | { type: "exchange"; data: { door: "need" | "offer"; text: string } }
  | BrainCard;

export type Reply = { text: string; cards: Card[] };
export type ContractCardData = { id: string; title: string; status: string; signedAt: string | null; href: string };
export type InvoiceCardData = { id: string; kind: string; title: string; totalEur: number; status: string; dueAt: string; paidAt: string | null; number: string | null; reference: string; holder: string | null; iban: string | null; bic: string | null; qr: string | null; payUrl: string | null };

// Order matters: the first rule that matches wins.
const RULES: [Intent, RegExp][] = [
  ["complaint", /non (sono|siamo) soddisf|insoddisf|delus|not (happy|satisfied)|unhappy|disappointed|dissatisf|nicht zufrieden|unzufrieden|enttausch|راضی نیستم|راضی نیستیم|ناراضی/],
  // leaving: the reason is asked on the card (complaints first: "not satisfied" goes to the fix ladder)
  ["cancel", /disdi(re|co|ciamo)|disdett|annullare (l.?)?abbonament|cancel(l?ing)? (my |our |the )?(subscription|service|plan|contract)|(end|stop) (my |our |the )?(subscription|service)|kundig|abo beenden|vertrag beenden|abonnement beenden|لغو (اشتراک|سرویس|قرارداد)|اشتراک.{0,20}لغو|(می.?خواهم|میخوام) لغو/],
  // the chat workspace (2026-12-15): files both ways, the contract, payments, questions about us
  ["files", /\bfiles\b|\bi file\b|file condivis|dateien|فایل.?ها/],
  ["about", /chi siete|cosa fate|cosa potete fare|who are you|what (do|can) you do|what does your company|wer sind sie|was (machen|konnen) sie|شما کی هستید|شما چه|چه کاری می.?توانید|چه کار می.?کنید/],
  ["support", /non funziona|non va|errore|guasto|broken|not working|doesn.?t work|error|bug|funktioniert nicht|fehler|kaputt|کار نمی.?کن|خراب|خطا/],
  // My apps (2026-12-17): dashboards, forms and tools built for this company ("the dashboard does not work" stays support)
  // One profile, shared with consent (2026-12-17): "give the finance firm access to my accounts"
  ["share", SHARE_RULE],
  ["apps", APPS_RULE],
  // the Persona (customer name since 2026-12-10; old words still match): before "materials", which also matches "file"
  ["company", /(my|our|company'?s?) persona|persona (of|della|ihres|unseres|meines)|(la (mia|nostra|vostra)|meine|unsere|ihre) persona|gemello digitale|digital(er)? (twin|zwilling)|fascicol|cervello|profilo aziendal|company (brain|file|profile)|our profile|firmen-?gehirn|firmenakte|firmenprofil|پرسونا|همزاد|مغز|پرونده|مشخصات شرکت/],
  // after "company": "add to my file: gas contract…" is a Persona fact, not our contract
  ["contract", /contratt|contract|vertrag|قرارداد/],
  ["approvals", /approv|conferm|aspett|in attesa|waiting|pending|sign.?off|freigab|bestatig|wartet|تا\u0654?یید|منتظر/],
  ["materials", /material|document|allegat|allego|file|cosa vi serve|cosa serve|what do you need|send you|unterlagen|dokument|was brauchen sie|مدارک|فایل|سند|چه چیزی لازم|چی لازم/],
  ["goals", /obiettiv|traguard|goal|target|ziel|هدف/],
  ["projects", /progett|a che punto|avanzament|project|progress|how far|projekt|fortschritt|wie weit|پروژه|پیشرفت|کجای کار/],
  ["next", /prossim|dopo|cosa conviene|next|what should|grow|crescere|nachst|als nachstes|wachsen|قدم بعد|بعدی|رشد|ارتقا|upgrade/],
  ["billing", /fattur|pagament|pagare|canone|bolletta|invoice|payment|\bpay\b|billing|fee|rechnung|zahlung|zahle|gebuhr|فاکتور|پرداخت|هزینه/],
  ["data", /\bdati\b|gdpr|privacy|esport|cancell|\bdata\b|export|delete|datenschutz|daten|losch|داده|حذف|حریم/],
  ["requests", /richiest|ticket|request|anfrage|درخواست/],
  ["services", /serviz|abbonament|service|subscription|leistung|dienst|خدمات|سرویس/],
  ["results", /risultat|recuperat|risparm|quanto|guadagn|result|saved|back this|how much|roi|worth|ergebnis|gespart|zuruck|wie viel|نتیجه|برگشت|صرفه|چقدر|سود|report|rapport|bericht|گزارش/],
  ["problem", /problem|ho bisogno|vorrei|mi serve|perdiamo|perdo|need|we lose|takes too long|costs us|brauche|verlieren|dauert|مشکل|نیاز|لازم|وقت.*می.?گیر|ضرر/],
  ["help", /^(ciao|salve|buongiorno|hi|hello|hey|hallo|guten|سلام|درود)\b|aiut|help|hilfe|کمک|cosa puoi|what can you|was kannst/],
];

export function detectIntent(text: string): Intent {
  const t = normalize(text).replace(/ي/g, "ی");
  return RULES.find(([, re]) => re.test(t))?.[0] ?? "help";
}

/** Builds the reply for an intent from the customer's own data. */
async function briefReply(db: Db, lang: string, text: string): Promise<Reply> {
  const b = await draftBrief(db, lang, text);
  return { text: b.package ? journeyCopy(lang).briefReady : journeyCopy(lang).briefQuote, cards: [{ type: "brief", data: b }] };
}

/** What waits for the customer's OK; a milestone shows the day it counts as accepted if nobody answers. */
export async function approvalCards(db: Db, orgId: string) {
  const a = await pendingApprovals(db, orgId);
  const ms = a.some((x) => x.milestoneId) ? await db.select({ id: milestones.id, readyAt: milestones.readyAt }).from(milestones).where(inArray(milestones.id, a.flatMap((x) => (x.milestoneId ? [x.milestoneId] : [])))) : [];
  return a.map((x) => {
    const r = ms.find((m) => m.id === x.milestoneId)?.readyAt;
    return { id: x.id, title: x.title, detail: x.detail, link: x.link, milestone: Boolean(x.milestoneId), autoOn: r ? new Date(r.getTime() + SILENCE.autoAcceptDays * 864e5).toISOString().slice(0, 10) : null };
  });
}

/** Contracts for the chat: open ones first, cancelled ones left out. */
export async function contractCards(db: Db, who: { orgId?: string; partnerId?: string }): Promise<ContractCardData[]> {
  const base = who.partnerId ? "/partner/contract" : "/portal/contract";
  return (await contractsFor(db, who))
    .filter((c) => c.status !== "cancelled")
    .sort((a, b) => Number(b.status === "sent") - Number(a.status === "sent"))
    .slice(0, 5)
    .map((c) => ({ id: c.id, title: c.title, status: c.status, signedAt: c.signedAt?.toISOString() ?? null, href: `${base}/${c.id}` }));
}

/** Payments for the chat: what is open (with bank details and the QR code for banking apps), then the last paid ones. */
export async function invoiceCards(db: Db, orgId: string, lang = "en"): Promise<InvoiceCardData[]> {
  const [all, co, services] = await Promise.all([invoicesFor(db, orgId), getCompany(db), listServices(db, orgId, lang)]);
  const open = all.filter((i) => i.status === "requested");
  const done = all.filter((i) => i.status === "paid" || i.status === "issued").slice(0, 3);
  const pay = paymentsFromEnv();
  const online = await onlineState(db, pay);
  return Promise.all(
    [...open, ...done].map(async (i) => {
      const payload = i.status === "requested" && co ? (await pay.howToPay(co, i)).qrPayload : null;
      return { id: i.id, kind: i.kind, title: invoiceLabel(i, services), totalEur: i.totalEur, status: i.status, dueAt: i.dueAt.toISOString(), paidAt: i.paidAt?.toISOString() ?? null, number: i.number, reference: i.reference, holder: co?.legalName ?? null, iban: co?.iban ?? null, bic: co?.bic ?? null, qr: payload ? await qrSvg(payload) : null, payUrl: offerFor(online, i).link };
    }),
  );
}

export async function replyFor(db: Db, orgId: string, lang: string, intent: Intent, userText: string): Promise<Reply> {
  const c = portalCopy(lang).r;
  const j = journeyCopy(lang);
  const p = portalCopy(lang);
  const w = workspaceCopy(lang);
  switch (intent) {
    case "share": {
      const h = await sharingHome(db, orgId, lang);
      return { text: h.grants.length ? sharingCopy(lang).reply : sharingCopy(lang).replyNone, cards: [{ type: "share", data: h }] };
    }
    case "apps": {
      const a = await appsForOrg(db, orgId);
      return { text: a.length ? appsCopy(lang).reply : appsCopy(lang).replyNone, cards: a.length ? [{ type: "apps", data: a }] : [] };
    }
    case "files": {
      const f = await filesFor(db, { orgId });
      return { text: f.length ? w.filesReply : w.filesNone, cards: f.length ? [{ type: "files", data: f }] : [] };
    }
    case "contract": {
      const k = await contractCards(db, { orgId });
      return { text: k.length ? w.contracts.reply : w.contracts.none, cards: k.length ? [{ type: "contracts", data: k }] : [] };
    }
    case "about":
      return { text: w.about.replace("{name}", BRAND), cards: [] };
    case "results": {
      const r = await results(db, orgId);
      return { text: r.month.eur ? c.results.replace("{eur}", fmtEur(r.month.eur, lang)).replace("{fee}", fmtEur(r.feeEur, lang)) : c.resultsNone, cards: [{ type: "results", data: r }] };
    }
    case "goals": {
      const g = await listGoals(db, orgId, lang);
      return g.length ? { text: c.goals, cards: [{ type: "goals", data: g }] } : { text: c.goalsNone, cards: [{ type: "confirm", kind: "change", text: userText }] };
    }
    case "approvals": {
      const a = await approvalCards(db, orgId);
      return { text: a.length ? c.approvals.replace("{n}", String(a.length)) : c.approvalsNone, cards: a.length ? [{ type: "approvals", data: a }] : [] };
    }
    case "complaint": {
      // the ladder is explained on the card; nothing changes until the customer presses it
      const open = await openComplaintFor(db, orgId);
      const step: Step | "support" = open ? (open.step === "fix" ? "swap" : "founder") : (await customerProjects(db, orgId)).length ? "fix" : "support";
      return { text: j.complaintAsk[step], cards: [{ type: "complaint", data: { text: userText, step, open: Boolean(open) } }] };
    }
    case "cancel": {
      const subs = (await listServices(db, orgId, lang)).filter((s) => s.status === "active");
      const open = subs.filter((s) => !s.endsAt);
      if (!subs.length) return { text: j.cancelNone, cards: [] };
      if (!open.length) return { text: j.cancelGiven.replace("{d}", fmtDay(subs[0].endsAt!, lang)), cards: [] };
      const endsOn = new Date(Date.now() + NOTICE_DAYS * 864e5).toISOString().slice(0, 10);
      return { text: j.cancelAsk.replace("{d}", fmtDay(endsOn, lang)), cards: [{ type: "cancel", data: { subs: open.map((s) => ({ id: s.id, name: s.name, monthlyEur: s.monthlyEur })), endsOn, text: userText } }] };
    }
    case "projects": {
      const pr = await customerProjects(db, orgId);
      const needs = await customerNeeds(db, orgId, lang);
      return { text: pr.length ? c.projects : c.projectsNone, cards: [...(pr.length ? [{ type: "projects" as const, data: pr }] : []), ...(needs.length ? [{ type: "needs" as const, data: needs }] : [])] };
    }
    case "materials": {
      const needs = await customerNeeds(db, orgId, lang);
      return needs.length ? { text: c.materials, cards: [{ type: "needs", data: needs }] } : { text: c.materialsNone, cards: [] };
    }
    case "services": {
      const s = await listServices(db, orgId, lang);
      return { text: s.length ? c.services : c.servicesNone, cards: s.length ? [{ type: "services", data: s }] : [] };
    }
    case "next": {
      const n = await nextStep(db, orgId, lang);
      return n ? { text: c.next, cards: [{ type: "next", data: n }] } : { text: c.nextNone, cards: [] };
    }
    case "problem":
      // a sentence that already says what is wrong becomes a brief to confirm; "I have a new problem" asks first
      return userText.trim().split(/\s+/).length >= 6 ? briefReply(db, lang, userText) : { text: c.newProblem, cards: [] };
    case "company": {
      const pc = personaCopy(lang);
      // "add to my company brain: …" (prefilled from the file page) becomes a request the team turns into facts
      const adding = /aggiung|add to|hinzufug|اضافه/.test(normalize(userText)) && userText.split(":").slice(1).join(":").trim().length > 2;
      if (adding) return { text: pc.chatAdd, cards: [{ type: "confirm", kind: "file", text: userText }] };
      const f = await companyFile(db, { type: "system", id: "portal-chat" }, orgId, lang);
      return { text: pc.chatFile.replace("{n}", String(f.completeness)), cards: [{ type: "link", href: "/portal/company", label: pc.title }] };
    }
    case "support":
      return { text: c.confirmSupport, cards: [{ type: "confirm", kind: "support", text: userText }] };
    case "billing": {
      // payments in the conversation (2026-12-15): what is open with bank details and QR, the last paid ones
      const inv = await invoiceCards(db, orgId, lang);
      if (inv.length) return { text: w.invoices.reply, cards: [{ type: "invoices", data: inv }] };
      const r = await results(db, orgId);
      return { text: r.feeEur ? `${c.billing.replace("{fee}", fmtEur(r.feeEur, lang))} ${w.invoices.none}` : w.invoices.none, cards: [{ type: "link", href: "/portal/billing", label: p.nav.billing }] };
    }
    case "data":
      // the company owns what it built here: the download is one tap away, in the chat too
      return { text: c.data, cards: [{ type: "link", href: "/portal/data/export", label: `⬇ ${p.page.data.export}`, download: true }, { type: "link", href: "/portal/data", label: p.nav.data }] };
    case "requests": {
      const r = (await listRequests(db, orgId)).slice(0, 5);
      return { text: r.length ? c.requests : c.requestsNone, cards: r.length ? [{ type: "requests", data: r.map((x) => ({ id: x.id, kind: x.kind, text: x.text, status: x.status, reply: x.reply, createdAt: x.createdAt.toISOString().slice(0, 10), priceBy: x.status === "open" && x.dueAt && (x.kind === "solution" || x.kind === "change") ? x.dueAt.toISOString() : null })) }] : [] };
    }
    default:
      return { text: c.fallback, cards: [] };
  }
}

/** After "I have a new problem", the next message is the problem itself. */
export const awaitingProblem = (lastBotText: string | undefined, lang: string) => lastBotText === portalCopy(lang).r.newProblem;

export async function scriptedReply(db: Db, orgId: string, lang: string, text: string, lastBotText?: string): Promise<Reply & { intent: Intent }> {
  if (awaitingProblem(lastBotText, lang) && text.trim().length > 3) return { intent: "problem", ...(await briefReply(db, lang, text)) };
  const intent = detectIntent(text);
  return { intent, ...(await replyFor(db, orgId, lang, intent, text)) };
}

/* ───────────── Project material in the conversation (step 7: customer → partner pipe) ───────────── */

const ASK_MARK = "📎 ";

/** The label the last answer asked for («…» in askInput), when it asked for one. */
export function askedLabel(lastBotText: string | undefined, lang: string) {
  if (!lastBotText) return null;
  const tail = portalCopy(lang).r.askInput.split("{label}")[1]?.trim().slice(1, 12);
  if (!tail || !lastBotText.includes(tail)) return null;
  return lastBotText.match(/«(.+?)»/)?.[1] ?? null;
}

/** The customer's words for a need back to the protocol input it answers, with its project. */
async function findNeed(db: Db, orgId: string, lang: string, shown: string | null) {
  const all = await customerNeeds(db, orgId, lang);
  for (const p of all) for (const n of p.needs) if (shown && (n.text === shown || n.label === shown)) return { projectId: p.projectId, label: n.label };
  const canonical = shown ? (Object.entries(INPUT_TEXTS).find(([, t]) => Object.values(t).includes(shown))?.[0] ?? shown) : null;
  const running = (await customerProjects(db, orgId)).find((p) => p.status === "running");
  return running ? { projectId: running.id, label: canonical ?? "Other" } : null;
}

async function nextAsk(db: Db, orgId: string, lang: string, first: string) {
  const c = portalCopy(lang).r;
  const left = (await customerNeeds(db, orgId, lang)).flatMap((p) => p.needs);
  return left.length ? `${first} ${c.askInput.replace("{label}", left[0].text)}` : `${first} ${c.materialsNone}`;
}

/**
 * Material turns come before anything else: "📎 <need>" asks for it; the answer after such a question is saved
 * (identity removed for partners). Returns null when the message is not about material.
 */
export async function materialTurn(db: Db, actor: Actor, orgId: string, lang: string, text: string, lastBotText?: string): Promise<Reply | null> {
  const c = portalCopy(lang).r;
  if (text.startsWith(ASK_MARK)) {
    const shown = text.slice(ASK_MARK.length).trim();
    return { text: c.askInput.replace("{label}", shown), cards: [] };
  }
  const asked = askedLabel(lastBotText, lang);
  if (!asked || text.trim().length < 2) return null;
  const need = await findNeed(db, orgId, lang, asked);
  if (!need) return { text: c.noProject, cards: [] };
  await addInput(db, actor, { projectId: need.projectId, label: need.label, source: "chat", text }, orgId);
  return { text: await nextAsk(db, orgId, lang, c.gotInput), cards: [] };
}

/** A file from the chat's 📎 right after we asked for a project input: it answers that question. */
export async function materialFile(db: Db, actor: Actor, orgId: string, lang: string, file: { name: string; type: string; bytes: Uint8Array }, lastBotText?: string): Promise<Reply | null> {
  const c = portalCopy(lang).r;
  const asked = askedLabel(lastBotText, lang);
  // only an answer to "please send «…»" is project material; any other file goes to the team (workspace.ts)
  if (!asked) return null;
  const need = await findNeed(db, orgId, lang, asked);
  if (!need) return null;
  const row = await addInput(db, actor, { projectId: need.projectId, label: need.label, source: "file", file }, orgId);
  return { text: await nextAsk(db, orgId, lang, row.status === "check" ? c.fileCheck : c.gotInput), cards: [] };
}
