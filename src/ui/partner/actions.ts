"use server";

import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { partnerCopy } from "@/config/partner-copy";
import { PORTAL_LANGS } from "@/config/portal-copy";
import { getDb } from "@/db";
import { requirePartner } from "@/lib/partner-auth";
import { LANG_COOKIE } from "@/lib/portal-auth";
import type { Actor } from "@/server/actor";
import { AppError } from "@/server/errors";
import { type PartnerCard, partnerReply } from "@/server/partner-chat";
import { addOffering, confirmOffering, draftFromPersona, packTurn, PRICE_MODELS, removeOffering, splitItems, updateOffering } from "@/server/offerings";
import { type BrainResult, buildTurn, createPersonaKey, disconnect, factsFromText, learn, revokePersonaKey, saveWebhook, VISIBILITIES, type Visibility } from "@/server/brain";
import { removeFact } from "@/server/persona";
import { decideSuggestion, setFactVisibility } from "@/server/persona-intake";
import { addDocument, addService, deliver, removeService, respondOffer, sendPartnerMessage, setCapacity, setPartnerIban, setPartnerLocale } from "@/server/partners";
import { saveTurn, threadMessages } from "@/server/portal";
import { type LinkStatus, linkTurn, salesLinkOfPartner, setLinkStatus } from "@/server/sales-links";
import { workspaceFileReply } from "@/server/workspace";
import { workspaceCopy } from "@/config/workspace-copy";
import { exchangeCopy } from "@/config/exchange-copy";
import { wantsOfferDoor } from "@/lib/exchange-rules";

// Partner portal actions. The partner id always comes from the session, never from the browser.
const actorOf = (userId: string): Actor => ({ type: "user", id: userId });
const refresh = () => revalidatePath("/partner", "layout");

export async function sendMessage(threadId: string | null, text: string) {
  const { user, partner, lang } = await requirePartner();
  const db = getDb();
  const msg = text.trim().slice(0, 2000);
  if (!msg || !partner.orgId) return null;
  const history = threadId ? await threadMessages(db, partner.orgId, user.id, threadId) : null;
  const lastBot = history?.messages.filter((m) => m.role === "assistant").at(-1)?.text;
  const transcript = (history?.messages ?? []).map((m) => ({ role: m.role as "user" | "assistant", text: m.text }));
  // "Build your Persona" (free for partners) first; what the partner says about its company grows its Persona
  const building = await buildTurn(db, actorOf(user.id), partner.orgId, lang, "partner", msg, lastBot);
  // "Turn my services into packages": draft cards from the Persona and price list, then one question at a time
  const packing = building ? null : await packTurn(db, actorOf(user.id), partner.orgId, lang, msg, lastBot);
  // "My sales link": the supplier's own link for its own customers (Javad 2026-12-25)
  const linking = building || packing ? null : await linkTurn(db, actorOf(user.id), partner.id, lang, msg);
  // "We sell … / find us buyers": the two-door chat on the offer side, inside this conversation (one chat, many skills)
  const door: { text: string; cards: PartnerCard[] } | null = !building && !packing && !linking && wantsOfferDoor(msg) ? { text: exchangeCopy(lang).skill.offer, cards: [{ type: "exchange", data: { door: "offer", text: msg } }] } : null;
  let reply: { text: string; cards: PartnerCard[] } = building ?? packing ?? linking ?? door ?? (await partnerReply(db, partner.id, lang, msg, lastBot, transcript));
  if (!building && !packing && !linking && !door) {
    const l = await learn(db, actorOf(user.id), partner.orgId, factsFromText(msg, lang), "chat").catch(() => null);
    if (l?.added.length) reply = { ...reply, cards: [...reply.cards, { type: "learned", data: l.added }] };
  }
  const saved = await saveTurn(db, partner.orgId, user.id, threadId, msg, { text: reply.text, cards: reply.cards });
  return { threadId: saved.threadId, text: reply.text, cards: reply.cards as PartnerCard[] };
}

export async function loadThread(threadId: string) {
  const { user, partner } = await requirePartner();
  if (!partner.orgId) return null;
  const t = await threadMessages(getDb(), partner.orgId, user.id, threadId);
  return t ? t.messages.map((m) => ({ role: m.role as "user" | "assistant", text: m.text, cards: m.cards as PartnerCard[] })) : null;
}

export async function respond(offerId: string, accept: boolean) {
  const { user, partner, lang } = await requirePartner();
  const t = partnerCopy(lang).r;
  try {
    const r = await respondOffer(getDb(), actorOf(user.id), partner.id, offerId, accept);
    refresh();
    return { ok: true, text: r.assigned ? t.accepted : t.declined };
  } catch (err) {
    if (err instanceof AppError) return { ok: false, text: t.taken };
    throw err;
  }
}

export async function deliverWork(jobId: string, link: string, note: string, checks: boolean[], results?: Record<string, number>) {
  const { user, partner, lang } = await requirePartner();
  try {
    await deliver(getDb(), actorOf(user.id), partner.id, jobId, { link, note: note || undefined, selfCheck: checks, results: results && Object.keys(results).length ? results : undefined });
    refresh();
    return { ok: true, text: partnerCopy(lang).page.work.delivered };
  } catch (err) {
    if (err instanceof AppError || (err instanceof Error && err.name === "ZodError")) return { ok: false, text: err instanceof AppError ? err.message : "invalid link" };
    throw err;
  }
}

export async function messageTeam(text: string, reviewRequest = false, jobId?: string) {
  const { user, partner, lang } = await requirePartner();
  const m = await sendPartnerMessage(getDb(), actorOf(user.id), partner.id, "partner", text, { reviewRequest, jobId });
  refresh();
  return { ok: true, text: partnerCopy(lang).r.sent, flagged: m.flagged };
}

export async function saveService(f: FormData) {
  const { user, partner } = await requirePartner();
  const s = (k: string) => String(f.get(k) ?? "").trim();
  await addService(getDb(), actorOf(user.id), partner.id, { title: s("title"), skills: f.getAll("skills").map(String), priceModel: s("model") as "fixed", priceEur: Math.round(Number(s("price"))), deliveryDays: Math.round(Number(s("days"))) }).catch((e) => { if (!(e instanceof Error && e.name === "ZodError")) throw e; });
  refresh();
}

export async function dropService(f: FormData) {
  const { user, partner } = await requirePartner();
  await removeService(getDb(), actorOf(user.id), partner.id, String(f.get("id")));
  refresh();
}

export async function saveCapacity(f: FormData) {
  const { user, partner } = await requirePartner();
  await setCapacity(getDb(), actorOf(user.id), partner.id, Number(f.get("capacity") ?? 2), f.get("paused") === "on");
  refresh();
}

export async function saveDocument(f: FormData) {
  const { user, partner } = await requirePartner();
  const exp = String(f.get("expires") ?? "");
  await addDocument(getDb(), actorOf(user.id), partner.id, String(f.get("kind")), String(f.get("link")).trim(), exp ? new Date(exp) : undefined).catch((e) => { if (!(e instanceof Error && e.name === "ZodError")) throw e; });
  refresh();
}

export async function setLanguage(lang: string) {
  const { partner, viewingAs } = await requirePartner();
  if (!(PORTAL_LANGS as readonly string[]).includes(lang)) return;
  (await cookies()).set(LANG_COOKIE, lang, { path: "/", maxAge: 365 * 864e2, sameSite: "lax" });
  if (!viewingAs) await setPartnerLocale(getDb(), { type: "user", id: partner.userId ?? partner.id }, partner.id, lang);
  refresh();
}

/** Payout account for the SEPA batch. Returns "bad" for an IBAN that does not look right. */
export async function savePayoutAccount(_: string | null, f: FormData): Promise<string | null> {
  const { user, partner, viewingAs } = await requirePartner();
  if (viewingAs) return "bad";
  try {
    await setPartnerIban(getDb(), actorOf(user.id), partner.id, { iban: String(f.get("iban") ?? ""), billingName: String(f.get("name") ?? "") });
  } catch {
    return "bad";
  }
  refresh();
  return "saved";
}

/** A file dropped into the partner's chat: kept for the team, answered in the conversation (workspace 2026-12-15). */
export async function sendFile(threadId: string | null, form: FormData) {
  const { user, partner, lang, viewingAs } = await requirePartner();
  const file = form.get("file");
  if (!(file instanceof File) || file.size === 0 || viewingAs || !partner.orgId) return null;
  const db = getDb();
  let reply: { text: string; cards: PartnerCard[] };
  try {
    const r = await workspaceFileReply(db, actorOf(user.id), { orgId: partner.orgId, partnerId: partner.id }, lang, { name: file.name.slice(0, 200), type: file.type, bytes: new Uint8Array(await file.arrayBuffer()) }, String(form.get("note") ?? "").trim().slice(0, 1000) || null, threadId);
    // partners have no Persona card yet: only the files between us
    reply = { text: r.text, cards: r.cards.filter((c): c is Extract<PartnerCard, { type: "files" }> => c.type === "files") };
  } catch {
    reply = { text: workspaceCopy(lang).fileBad, cards: [] };
  }
  const saved = await saveTurn(db, partner.orgId, user.id, threadId, `📎 ${file.name}`, reply);
  return { threadId: saved.threadId, text: reply.text, cards: reply.cards };
}

/** The partner pressed "Add service" on a service card from the chat. */
export async function addServiceFromChat(d: { title: string; priceModel: string; priceEur: number; deliveryDays: number }) {
  const { user, partner, lang, viewingAs } = await requirePartner();
  if (viewingAs) return { ok: false, text: "" };
  try {
    await addService(getDb(), actorOf(user.id), partner.id, { title: d.title, skills: [], priceModel: d.priceModel as "fixed", priceEur: Math.round(d.priceEur), deliveryDays: Math.round(d.deliveryDays) });
  } catch (err) {
    if (err instanceof Error && err.name === "ZodError") return { ok: false, text: workspaceCopy(lang).partner.serviceAsk };
    throw err;
  }
  refresh();
  return { ok: true, text: workspaceCopy(lang).partner.service.added };
}

/* ───────────── The partner's Persona (free; lives on the partner's own organization) ───────────── */

async function me() {
  const { user, partner, viewingAs } = await requirePartner();
  if (viewingAs || !partner.orgId) return null;
  return { actor: actorOf(user.id), orgId: partner.orgId };
}

export async function undoFact(factId: string) {
  const m = await me();
  if (!m) return false;
  await removeFact(getDb(), m.actor, m.orgId, factId);
  revalidatePath("/partner/persona");
  return true;
}

export async function decideFresh(factId: string, keep: boolean) {
  const m = await me();
  if (!m) return false;
  await decideSuggestion(getDb(), m.actor, m.orgId, factId, keep ? "keep" : "drop");
  revalidatePath("/partner/persona");
  return true;
}

export async function setVisibility(factId: string, level: string) {
  const m = await me();
  if (!m || !(VISIBILITIES as readonly string[]).includes(level)) return false;
  await setFactVisibility(getDb(), m.actor, m.orgId, factId, level as Visibility);
  revalidatePath("/partner/persona");
  return true;
}

export async function connectWebhook(_prev: BrainResult, form: FormData): Promise<BrainResult> {
  const m = await me();
  if (!m) return null;
  try {
    const r = await saveWebhook(getDb(), m.actor, m.orgId, String(form.get("url") ?? ""));
    revalidatePath("/partner/persona");
    return { ok: true, secret: r.signing };
  } catch (err) {
    return { ok: false, message: err instanceof Error ? err.message : "failed" };
  }
}

export async function newPersonaKey(): Promise<BrainResult> {
  const m = await me();
  if (!m) return null;
  const k = await createPersonaKey(getDb(), m.actor, m.orgId);
  revalidatePath("/partner/persona");
  return { ok: true, secret: k.key };
}

export async function dropConnection(id: string) {
  const m = await me();
  if (!m) return false;
  await disconnect(getDb(), m.actor, m.orgId, id);
  revalidatePath("/partner/persona");
  return true;
}

export async function dropKey(id: string) {
  const m = await me();
  if (!m) return false;
  await revokePersonaKey(getDb(), m.actor, m.orgId, id);
  revalidatePath("/partner/persona");
  return true;
}

/* ───────────── Packages made with the Persona (2026-12-17) ───────────── */

function packageFields(f: FormData) {
  const num = (k: string) => { const n = Number(String(f.get(k) ?? "").replace(/[^\d]/g, "")); return n > 0 ? n : null; };
  return {
    title: String(f.get("title") ?? "").trim(),
    includes: splitItems(String(f.get("includes") ?? "")),
    outcome: String(f.get("outcome") ?? "").trim() || null,
    forWhom: String(f.get("forWhom") ?? "").trim() || null,
    priceModel: (PRICE_MODELS as readonly string[]).includes(String(f.get("priceModel"))) ? (String(f.get("priceModel")) as (typeof PRICE_MODELS)[number]) : "fixed",
    priceEur: num("priceEur"),
    deliveryDays: num("deliveryDays"),
  };
}

const donePartner = () => revalidatePath("/partner/persona");

export async function confirmPackage(id: string) {
  const m = await me();
  if (!m) return false;
  try {
    await confirmOffering(getDb(), m.actor, m.orgId, id);
  } catch (err) {
    if (err instanceof AppError) return false;
    throw err;
  }
  donePartner();
  return true;
}

export async function removePackage(id: string) {
  const m = await me();
  if (!m) return false;
  await removeOffering(getDb(), m.actor, m.orgId, id);
  donePartner();
  return true;
}

export async function makePackages() {
  const m = await me();
  if (!m) return 0;
  const { lang } = await requirePartner();
  const made = await draftFromPersona(getDb(), m.actor, m.orgId, lang);
  donePartner();
  return made.length;
}

export async function savePackage(id: string | null, f: FormData) {
  const m = await me();
  if (!m) return false;
  const { lang } = await requirePartner();
  try {
    if (id) await updateOffering(getDb(), m.actor, m.orgId, id, packageFields(f));
    else await addOffering(getDb(), m.actor, m.orgId, lang, packageFields(f), "persona-page");
  } catch (err) {
    if (err instanceof AppError || (err instanceof Error && err.name === "ZodError")) return false;
    throw err;
  }
  donePartner();
  return true;
}

/** The supplier pauses or turns its sales link back on (a link our team stopped stays stopped). */
export async function setMyLink(f: FormData) {
  const { user, partner, viewingAs } = await requirePartner();
  if (viewingAs) return;
  const db = getDb();
  const link = await salesLinkOfPartner(db, partner.id);
  const to = String(f.get("to")) as LinkStatus;
  if (!link || (to !== "active" && to !== "paused")) return;
  await setLinkStatus(db, actorOf(user.id), link.id, to, "partner", null, partner.id).catch((e) => { if (!(e instanceof AppError)) throw e; });
  revalidatePath("/partner/link");
}
