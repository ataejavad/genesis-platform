"use server";

import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { advisorTurn } from "@/agents/portal-advisor";
import { chatAi, hideDetails, peopleNames, unhide } from "@/server/chat-model";
import { addOffering, confirmOffering, draftFromPersona, packTurn, PRICE_MODELS, removeOffering, setOfferingPublic, splitItems, updateOffering } from "@/server/offerings";
import { type BrainResult, buildTurn, createPersonaKey, disconnect, factsFromText, learn, type LearnFact, revokePersonaKey, saveWebhook, VISIBILITIES, type Visibility, visibleLevels } from "@/server/brain";
import { PORTAL_LANGS, portalCopy } from "@/config/portal-copy";
import { brainCopy } from "@/config/brain-copy";
import { getDb } from "@/db";
import { LANG_COOKIE, requireCustomer } from "@/lib/portal-auth";
import type { Actor } from "@/server/actor";
import { runAgent } from "@/server/agents";
import { createRequest, decideCustomerApproval, listGoals, nextStep, pendingApprovals, REQUEST_KINDS, type RequestKind, results, saveTurn, setOrgLocale, threadMessages } from "@/server/portal";
import { createOrder } from "@/server/projects";
import { journeyCopy } from "@/config/journey-copy";
import { draftBrief } from "@/server/brief";
import { complain } from "@/server/complaints";
import { cancelSubscription } from "@/server/service";
import { askForModule, claimPersona, decideTask, personaSnapshot, removeFact, type TaskDecision } from "@/server/persona";
import { decideSuggestion, ingest, keepAllSuggestions, setFactVisibility, type IntakeResult } from "@/server/persona-intake";
import { askForPersona, publishPersona, syncPublicListing, withdrawPersona } from "@/server/persona-public";
import { AppError } from "@/server/errors";
import { type Card, materialFile, materialTurn, replyFor, scriptedReply } from "@/server/portal-chat";
import { ourCompanyBrief, ownFile, workspaceFileReply } from "@/server/workspace";
import { workspaceCopy } from "@/config/workspace-copy";
import { roomCopy } from "@/config/room-copy";
import { wantsMission } from "@/server/rooms";
import { wantsOfferDoor } from "@/lib/exchange-rules";
import { exchangeCopy } from "@/config/exchange-copy";

const actorOf = (userId: string): Actor => ({ type: "user", id: userId });

/** One turn of the home conversation: answer, cards from the customer's data, saved to their history. */
export async function sendMessage(threadId: string | null, text: string) {
  const { user, org, lang, viewingAs, role } = await requireCustomer();
  const db = getDb();
  const msg = text.trim().slice(0, 2000);
  if (!msg) return null;
  const history = threadId ? await threadMessages(db, org.id, user.id, threadId) : null;
  const past = (history?.messages ?? []).map((m) => ({ role: m.role as "user" | "assistant", text: m.text }));
  const lastBot = past.filter((m) => m.role === "assistant").at(-1)?.text;
  // "Build your Persona" (guided questions) first, then project material: an answer to "please write X here"
  const building = viewingAs ? null : await buildTurn(db, actorOf(user.id), org.id, lang, "portal", msg, lastBot);
  // "Turn my services into packages": draft cards from the Persona, then one question at a time
  const packing = building || viewingAs ? null : await packTurn(db, actorOf(user.id), org.id, lang, msg, lastBot);
  if (packing) {
    const saved = await saveTurn(db, org.id, user.id, threadId, msg, { text: packing.text, cards: packing.cards });
    return { threadId: saved.threadId, text: packing.text, cards: packing.cards as Card[] };
  }
  // "We sell … / find us buyers": the two-door chat on the offer side, inside this conversation (one chat, many skills)
  if (!building && !viewingAs && wantsOfferDoor(msg)) {
    const text = exchangeCopy(lang).skill.offer;
    const card: Card = { type: "exchange", data: { door: "offer", text: msg } };
    const saved = await saveTurn(db, org.id, user.id, threadId, msg, { text, cards: [card] });
    return { threadId: saved.threadId, text, cards: [card] };
  }
  // "Find me a supplier …": the mission card (need prefilled, limits as chips, the customer presses Start)
  if (!building && !viewingAs && wantsMission(msg)) {
    const rc = roomCopy(lang);
    const card: Card = { type: "mission", data: { need: msg.trim().toLowerCase() === rc.mission.ask.toLowerCase() ? "" : msg } };
    const saved = await saveTurn(db, org.id, user.id, threadId, msg, { text: rc.mission.intro, cards: [card] });
    return { threadId: saved.threadId, text: rc.mission.intro, cards: [card] };
  }
  let reply: { text: string; cards: Card[] } | null = building ?? (viewingAs ? null : await materialTurn(db, actorOf(user.id), org.id, lang, msg, lastBot));
  let aiFacts: LearnFact[] = [];
  const ai = reply ? null : await chatAi(db, { demo: org.demo });
  if (!reply && ai) {
    try {
      const r = await results(db, org.id);
      const context = { ourCompany: await ourCompanyBrief(db, lang), persona: await personaSnapshot(db, org.id, lang, 40, visibleLevels(role === "owner" ? "manager" : "member")), company: org.name, monthEur: r.month.eur, lastMonthEur: r.lastMonth.eur, feeEur: r.feeEur, baselineEur: r.baselineEur, sinceStartEur: r.sinceStart.eur, goals: await listGoals(db, org.id, lang), waitingForYou: (await pendingApprovals(db, org.id)).map((a) => a.title), next: await nextStep(db, org.id, lang) };
      // free tier: names, emails, phones, IBANs … replaced before anything leaves (src/server/chat-model.ts)
      const known = { company: [org.name], people: [user.name, ...(await peopleNames(db, org.id))].filter(Boolean) };
      const hidden = (t: string) => hideDetails(ai.hide, t, known);
      const sent = { context: ai.hide ? JSON.parse(hidden(JSON.stringify(context))) : context, transcript: [...past, { role: "user" as const, text: msg }].map((m) => ({ ...m, text: hidden(m.text) })) };
      const t = await runAgent(db, "portal-advisor", "chat", () => advisorTurn({ lang, company: ai.hide ? "[CUSTOMER]" : org.name, ...sent, hidden: ai.hide }, ai.llm), { orgId: org.id, provider: ai.provider, hidden: ai.hide });
      if (ai.hide) t.reply = unhide(t.reply, org.name);
      aiFacts = t.facts.filter((f) => !f.title.includes("["));
      const built = await replyFor(db, org.id, lang, t.intent, t.request ?? msg);
      // Claude's sentence, the server's cards (a request card only when Claude extracted a clear request)
      reply = { text: t.reply, cards: (t.intent === "problem" || t.intent === "support") && !t.request ? [] : built.cards };
    } catch {
      reply = null;
    }
  }
  reply ??= await scriptedReply(db, org.id, lang, msg, lastBot);
  // what the customer just said about their company grows the Persona by risk (private + undo, or a suggestion)
  if (!building && !viewingAs) {
    const l = await learn(db, actorOf(user.id), org.id, [...factsFromText(msg, lang), ...aiFacts], "chat").catch(() => null);
    // a sentence that only told us facts gets "noted" instead of the generic menu
    const plain = reply.text === portalCopy(lang).r.fallback;
    if (l?.added.length) reply = { text: plain ? brainCopy(lang).learned.title : reply.text, cards: [...(plain ? [] : reply.cards), { type: "learned", data: l.added }] };
    if (l?.suggested.length) reply = { ...reply, cards: [...reply.cards, { type: "fresh", data: l.suggested.map((x) => ({ ...x, area: "" })) }] };
  }
  const saved = await saveTurn(db, org.id, user.id, threadId, msg, { text: reply.text, cards: reply.cards });
  revalidatePath("/portal");
  return { threadId: saved.threadId, text: reply.text, cards: reply.cards };
}

/** A file from the chat's 📎 (project material): saved, cleaned or held for a check, and answered in the conversation. */
export async function sendFile(threadId: string | null, form: FormData) {
  const { user, org, lang, viewingAs } = await requireCustomer();
  const file = form.get("file");
  if (!(file instanceof File) || file.size === 0 || viewingAs) return null;
  const db = getDb();
  const history = threadId ? await threadMessages(db, org.id, user.id, threadId) : null;
  const lastBot = history?.messages.filter((m) => m.role === "assistant").at(-1)?.text;
  let reply: { text: string; cards: Card[] };
  const incoming = { name: file.name.slice(0, 200), type: file.type, bytes: new Uint8Array(await file.arrayBuffer()) };
  const note = String(form.get("note") ?? "").trim().slice(0, 1000) || null;
  try {
    // project material when a project asked for it, otherwise a file for the team in the workspace
    reply = (await materialFile(db, actorOf(user.id), org.id, lang, incoming, lastBot)) ?? (await workspaceFileReply(db, actorOf(user.id), { orgId: org.id }, lang, incoming, note, threadId));
  } catch {
    reply = { text: portalCopy(lang).r.fileBad, cards: [] };
  }
  const saved = await saveTurn(db, org.id, user.id, threadId, `📎 ${file.name}`, reply);
  revalidatePath("/portal");
  return { threadId: saved.threadId, text: reply.text, cards: reply.cards };
}

export async function loadThread(threadId: string) {
  const { user, org } = await requireCustomer();
  const t = await threadMessages(getDb(), org.id, user.id, threadId);
  return t ? t.messages.map((m) => ({ role: m.role as "user" | "assistant", text: m.text, cards: m.cards as Card[] })) : null;
}

/** The customer pressed "send to team" on a confirm card, or used the request form. */
export async function sendRequest(kind: string, text: string) {
  const { user, org, lang } = await requireCustomer();
  if (!(REQUEST_KINDS as readonly string[]).includes(kind)) return { ok: false };
  await createRequest(getDb(), actorOf(user.id), org.id, user.id, kind as RequestKind, text);
  revalidatePath("/portal", "layout");
  return { ok: true, text: portalCopy(lang).r.sent };
}

/** The customer starts a catalogue result with one press: an order the team turns into a project (step 7). */
export async function orderPackage(slug: string) {
  const { user, org, lang } = await requireCustomer();
  await createOrder(getDb(), actorOf(user.id), { packageSlug: slug, source: "portal", orgId: org.id, locale: lang });
  revalidatePath("/portal", "layout");
  return { ok: true, text: portalCopy(lang).card.ordered };
}

export async function decide(id: string, decision: "approved" | "changes", note?: string, stars?: number, ratingNote?: string) {
  const { user, org, lang } = await requireCustomer();
  const rating = decision === "approved" && stars && stars >= 1 && stars <= 5 ? { stars, note: ratingNote?.slice(0, 500) } : undefined;
  await decideCustomerApproval(getDb(), actorOf(user.id), org.id, id, decision === "approved" ? "approved" : "changes", note?.slice(0, 2000), rating);
  revalidatePath("/portal", "layout");
  return { ok: true, text: decision === "approved" ? portalCopy(lang).r.approved : portalCopy(lang).r.changes };
}

const when = (iso: string, lang: string) => new Intl.DateTimeFormat({ it: "it-IT", de: "de-DE", fa: "fa-IR" }[lang] ?? "en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: "Europe/Rome" }).format(new Date(iso));

/** The customer confirmed the brief card: a catalogue result is ordered at once, anything else is priced within 24 hours. */
export async function confirmBrief(problem: string) {
  const { user, org, lang, viewingAs } = await requireCustomer();
  if (viewingAs) return { ok: false, text: "" };
  const db = getDb();
  // the package is matched again on the server from the customer's words, never taken from the browser
  const b = await draftBrief(db, lang, problem);
  const j = journeyCopy(lang).brief;
  if (b.package) {
    await createOrder(db, actorOf(user.id), { packageSlug: b.package.slug, source: "portal", orgId: org.id, locale: lang, note: b.problem });
    revalidatePath("/portal", "layout");
    return { ok: true, text: j.ordered };
  }
  const r = await createRequest(db, actorOf(user.id), org.id, user.id, "solution", b.problem, b);
  revalidatePath("/portal", "layout");
  return { ok: true, text: j.requested.replace("{d}", when(r.dueAt!.toISOString(), lang)) };
}

/** "Not satisfied": the next step of the complaint path (free fix → someone new → founder). */
export async function complainNow(text: string) {
  const { user, org, lang, viewingAs } = await requireCustomer();
  if (viewingAs) return { ok: false, text: "" };
  const r = await complain(getDb(), actorOf(user.id), org.id, user.id, text);
  revalidatePath("/portal", "layout");
  return { ok: true, text: journeyCopy(lang).complaintDone[r.step].replace("{d}", when(r.dueAt.toISOString(), lang)) };
}

/** The customer gives notice from the chat (contract: 30 days' notice from the dashboard), with the reason. */
export async function cancelNow(subscriptionId: string, reason: string, note: string) {
  const { user, org, lang, viewingAs } = await requireCustomer();
  if (viewingAs) return { ok: false, text: "" };
  const r = await cancelSubscription(getDb(), actorOf(user.id), org.id, subscriptionId, reason, note || undefined);
  revalidatePath("/portal", "layout");
  return { ok: true, text: journeyCopy(lang).cancel.done.replace("{d}", new Intl.DateTimeFormat({ it: "it-IT", de: "de-DE", fa: "fa-IR" }[lang] ?? "en-GB", { dateStyle: "long", timeZone: "Europe/Rome" }).format(r.endsAt)) };
}

export async function setLanguage(lang: string) {
  const { user, org, viewingAs } = await requireCustomer();
  if (!(PORTAL_LANGS as readonly string[]).includes(lang)) return;
  (await cookies()).set(LANG_COOKIE, lang, { path: "/", maxAge: 365 * 864e2, sameSite: "lax" });
  // the company's language also drives its reports and messages; an admin view only changes the cookie
  if (!viewingAs) await setOrgLocale(getDb(), actorOf(user.id), org.id, lang);
  revalidatePath("/portal", "layout");
}

/* ───────────── Company brain (persona) ───────────── */

/** "Yes, this is us": the seeded company brain becomes the customer's own. */
export async function claimFile() {
  const { user, org, viewingAs } = await requireCustomer();
  if (viewingAs) return { ok: false };
  await claimPersona(getDb(), actorOf(user.id), org.id);
  revalidatePath("/portal/company");
  return { ok: true };
}

/** "I'm interested" on a module slot: a request to the team, answered within a working day. */
export async function askModule(moduleId: string) {
  const { user, org, lang, viewingAs } = await requireCustomer();
  if (viewingAs) return { ok: false };
  await askForModule(getDb(), actorOf(user.id), org.id, user.id, moduleId, lang);
  revalidatePath("/portal", "layout");
  return { ok: true };
}

/** A manager decides on work the brain suggested (EU AI Act: suggestions only; a person decides). */
export async function decideWork(taskId: string, decision: TaskDecision) {
  const { user, org } = await requireCustomer();
  if (!["accept", "drop", "done"].includes(decision)) return { ok: false };
  try {
    await decideTask(getDb(), actorOf(user.id), org.id, user.id, taskId, decision);
  } catch (err) {
    if (err instanceof AppError) return { ok: false };
    throw err;
  }
  revalidatePath("/portal/company");
  return { ok: true };
}

/* ───────────── Teaching the Persona + its public side (2026-12-12) ───────────── */

/** One box on the Persona page: a website address, a few lines of text, or a file. */
export async function feedPersona(form: FormData): Promise<IntakeResult | { error: string }> {
  const { user, org, lang, viewingAs } = await requireCustomer();
  if (viewingAs) return { error: "view_only" };
  const file = form.get("file");
  const text = String(form.get("text") ?? "").trim();
  const looksLikeSite = /^(https?:\/\/)?[\w-]+(\.[\w-]+)+(\/\S*)?$/i.test(text) && !/\s/.test(text);
  const input =
    file instanceof File && file.size > 0
      ? { kind: "file" as const, name: file.name, type: file.type, bytes: new Uint8Array(await file.arrayBuffer()) }
      : looksLikeSite
        ? { kind: "website" as const, url: text }
        : { kind: "text" as const, text };
  try {
    const r = await ingest(getDb(), actorOf(user.id), org.id, user.id, input, { lang });
    revalidatePath("/portal/company");
    return r;
  } catch (err) {
    if (err instanceof AppError) return { error: err.code };
    throw err;
  }
}

/** Keep or drop one suggested fact (and say whether it is public). */
export async function decideFact(factId: string, decision: "keep" | "drop", visibility?: "public" | "private") {
  const { user, org, viewingAs } = await requireCustomer();
  if (viewingAs || !["keep", "drop"].includes(decision)) return { ok: false };
  try {
    await decideSuggestion(getDb(), actorOf(user.id), org.id, factId, decision, visibility === "public" || visibility === "private" ? visibility : undefined);
    await syncPublicListing(getDb(), org.id);
  } catch (err) {
    if (err instanceof AppError) return { ok: false };
    throw err;
  }
  revalidatePath("/portal/company");
  return { ok: true };
}

export async function keepAllFacts() {
  const { user, org, viewingAs } = await requireCustomer();
  if (viewingAs) return { ok: false, n: 0 };
  const n = await keepAllSuggestions(getDb(), actorOf(user.id), org.id);
  await syncPublicListing(getDb(), org.id);
  revalidatePath("/portal/company");
  return { ok: true, n };
}

/** 🌐 public / 🔒 private on a fact the company already keeps. */
export async function setPublic(factId: string, on: boolean) {
  const { user, org, viewingAs } = await requireCustomer();
  if (viewingAs) return { ok: false };
  try {
    await setFactVisibility(getDb(), actorOf(user.id), org.id, factId, on ? "public" : "private");
    await syncPublicListing(getDb(), org.id);
  } catch (err) {
    if (err instanceof AppError) return { ok: false };
    throw err;
  }
  revalidatePath("/portal/company");
  return { ok: true };
}

/** Show (or update) the company's Persona on the Persona Marketplace; a first listing waits for our short check. */
export async function publishMine(email: string, consentText: string) {
  const { user, org, viewingAs } = await requireCustomer();
  if (viewingAs) return { ok: false, error: "view_only" };
  try {
    const r = await publishPersona(getDb(), actorOf(user.id), org.id, { email, consent: true, consentText });
    revalidatePath("/portal/company");
    return { ok: true, status: r.status };
  } catch (err) {
    if (err instanceof AppError) return { ok: false, error: err.code };
    throw err;
  }
}

/** "Ask for my Persona": Persona is the paid level 5, so the company asks and the team answers within one working day. */
export async function askPersonaMine() {
  const { user, org, viewingAs } = await requireCustomer();
  if (viewingAs) return { ok: false };
  await askForPersona(getDb(), actorOf(user.id), org.id, user.id);
  revalidatePath("/portal/company");
  return { ok: true };
}

export async function withdrawMine() {
  const { user, org, viewingAs } = await requireCustomer();
  if (viewingAs) return { ok: false };
  await withdrawPersona(getDb(), actorOf(user.id), org.id).catch(() => null);
  revalidatePath("/portal/company");
  return { ok: true };
}

/**
 * "Read it for my Persona" on a file dropped into the chat: the Persona reader suggests facts for the company file;
 * nothing is kept until the customer keeps it there (the chat is how the Persona learns, Javad 2026-12-15).
 */
export async function teachFromFile(fileId: string) {
  const { user, org, lang, viewingAs } = await requireCustomer();
  const w = workspaceCopy(lang).teach;
  if (viewingAs) return { ok: false, text: "" };
  const db = getDb();
  const f = await ownFile(db, org.id, fileId);
  if (!f) return { ok: false, text: w.none };
  try {
    const r = await ingest(db, actorOf(user.id), org.id, user.id, { kind: "file", name: f.name, type: f.type, bytes: new Uint8Array(f.bytes) }, { lang });
    revalidatePath("/portal/company");
    if (r.status === "team") return { ok: true, text: w.team };
    return { ok: true, text: r.suggested ? w.done.replace("{n}", String(r.suggested)) : w.none, link: r.suggested ? "/portal/company" : null };
  } catch (err) {
    if (err instanceof AppError) return { ok: false, text: w.none };
    throw err;
  }
}

/* ───────────── Persona (Brain) from the chat and the Persona page ───────────── */

/** "Undo" on a fact the chat just added. */
export async function undoFact(factId: string) {
  const { user, org, viewingAs } = await requireCustomer();
  if (viewingAs) return false;
  await removeFact(getDb(), actorOf(user.id), org.id, factId);
  revalidatePath("/portal/company");
  return true;
}

/** Keep or drop a suggestion shown in the chat. */
export async function decideFresh(factId: string, keep: boolean) {
  const { user, org, viewingAs } = await requireCustomer();
  if (viewingAs) return false;
  await decideSuggestion(getDb(), actorOf(user.id), org.id, factId, keep ? "keep" : "drop");
  revalidatePath("/portal/company");
  return true;
}

/** Who sees a fact: managers only, the company, company + our team, public (the Face). */
export async function setVisibility(factId: string, level: string) {
  const { user, org, viewingAs } = await requireCustomer();
  if (viewingAs || !(VISIBILITIES as readonly string[]).includes(level)) return false;
  await setFactVisibility(getDb(), actorOf(user.id), org.id, factId, level as Visibility);
  revalidatePath("/portal/company");
  return true;
}

export async function connectWebhook(_prev: BrainResult, form: FormData): Promise<BrainResult> {
  const { user, org, viewingAs } = await requireCustomer();
  if (viewingAs) return null;
  try {
    const r = await saveWebhook(getDb(), actorOf(user.id), org.id, String(form.get("url") ?? ""));
    revalidatePath("/portal/company");
    return { ok: true, secret: r.signing };
  } catch (err) {
    return { ok: false, message: err instanceof Error ? err.message : "failed" };
  }
}

export async function newPersonaKey(): Promise<BrainResult> {
  const { user, org, viewingAs } = await requireCustomer();
  if (viewingAs) return null;
  const k = await createPersonaKey(getDb(), actorOf(user.id), org.id);
  revalidatePath("/portal/company");
  return { ok: true, secret: k.key };
}

export async function dropConnection(id: string) {
  const { user, org, viewingAs } = await requireCustomer();
  if (viewingAs) return false;
  await disconnect(getDb(), actorOf(user.id), org.id, id);
  revalidatePath("/portal/company");
  return true;
}

export async function dropKey(id: string) {
  const { user, org, viewingAs } = await requireCustomer();
  if (viewingAs) return false;
  await revokePersonaKey(getDb(), actorOf(user.id), org.id, id);
  revalidatePath("/portal/company");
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

async function owner() {
  const { user, org, viewingAs } = await requireCustomer();
  return viewingAs ? null : { actor: actorOf(user.id), orgId: org.id };
}
const done = () => revalidatePath("/portal/company");

export async function confirmPackage(id: string) {
  const m = await owner();
  if (!m) return false;
  try {
    await confirmOffering(getDb(), m.actor, m.orgId, id);
  } catch (err) {
    if (err instanceof AppError) return false;
    throw err;
  }
  done();
  return true;
}

export async function removePackage(id: string) {
  const m = await owner();
  if (!m) return false;
  await removeOffering(getDb(), m.actor, m.orgId, id);
  done();
  return true;
}

export async function setPackagePublic(id: string, on: boolean) {
  const m = await owner();
  if (!m) return false;
  try {
    await setOfferingPublic(getDb(), m.actor, m.orgId, id, on);
  } catch (err) {
    if (err instanceof AppError) return false;
    throw err;
  }
  done();
  return true;
}

export async function makePackages() {
  const m = await owner();
  if (!m) return 0;
  const { lang } = await requireCustomer();
  const made = await draftFromPersona(getDb(), m.actor, m.orgId, lang);
  done();
  return made.length;
}

export async function savePackage(id: string | null, f: FormData) {
  const m = await owner();
  if (!m) return false;
  const { lang } = await requireCustomer();
  try {
    if (id) await updateOffering(getDb(), m.actor, m.orgId, id, packageFields(f));
    else await addOffering(getDb(), m.actor, m.orgId, lang, packageFields(f), "persona-page");
  } catch (err) {
    if (err instanceof AppError || (err instanceof Error && err.name === "ZodError")) return false;
    throw err;
  }
  done();
  return true;
}
