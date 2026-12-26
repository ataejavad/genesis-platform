import { and, eq, isNull } from "drizzle-orm";
import { z } from "zod";
import type { Db, DbOrTx } from "@/db";
import { buyerLeads, buyerProfiles, organizations } from "@/db/schema";
import type { Mailer } from "@/providers/email";
import type { VoiceCaller } from "@/providers/voice";
import type { Actor } from "./actor";
import { AppError, notFound } from "./errors";
import { audit, emit } from "./events";
import { getSwitches } from "./outreach";
import { type Channel, LEGAL_BASES, type Reach, type Switches, channelCheck, rulesFor } from "./outreach-rules";
import { getSwitch, isStopped, setSwitch } from "./switches";

/*
 * Sending by the system (Javad 2026-12-25: "it should be able to call or send messages itself, but make it possible to
 * switch this on and off"). Three locks, all off by default:
 *   1. Javad's overall switch "buyer-finder:auto-send" (Cockpit › Buyer finder),
 *   2. the company's own choice (profile.autoSend; the company or our team),
 *   3. every send passes the country rules again (channelCheck: cold email / AI call switches per country in Cockpit ›
 *      Outbound, a legal basis our team recorded for that buyer, the do-not-call register in Italy).
 * Only buyers whose first message Javad already approved are sent. LinkedIn is never automated (LinkedIn forbids it).
 * Email goes out through the email adapter with the company's reply-to address and an opt-out link; AI calls through
 * the voice adapter, which says it is an AI in its first sentence. Whatever blocks a send is shown next to the buyer.
 */

export const AUTO_SEND = "buyer-finder:auto-send";
type Lead = typeof buyerLeads.$inferSelect;

export const autoSendOn = async (db: DbOrTx) => (await getSwitch(db, AUTO_SEND))?.enabled === true;

/** Javad's overall switch. */
export async function setAutoSendAll(db: Db, actor: Actor, on: boolean) {
  await setSwitch(db, actor, AUTO_SEND, on, on ? "buyer finder may send approved first contacts itself" : "buyer finder sends nothing itself");
}

/** The company's choice (from its portal) or our team's for it. */
export async function setAutoSend(db: Db, actor: Actor, orgId: string, on: boolean, replyTo?: string | null) {
  const email = replyTo?.trim() ? z.email().parse(replyTo.trim()) : null;
  const [p] = await db.select().from(buyerProfiles).where(eq(buyerProfiles.orgId, orgId));
  if (!p) throw notFound("buyer profile");
  if (on && !(email ?? p.replyTo)) throw new AppError(400, "reply_to", "add the email address where buyers' replies should go");
  await db.transaction(async (tx) => {
    await tx.update(buyerProfiles).set({ autoSend: on, autoSendBy: `${actor.type}:${actor.id}`, ...(email ? { replyTo: email } : {}) }).where(eq(buyerProfiles.id, p.id));
    const [org] = await tx.select({ name: organizations.name, demo: organizations.demo }).from(organizations).where(eq(organizations.id, orgId));
    const facts = { on, org: orgId, company: org?.name, demo: org?.demo ?? false, allOn: await autoSendOn(tx), by: actor.type === "user" ? "person" : actor.type };
    await emit(tx, actor, "buyer_profile.auto_send", { type: "organization", id: orgId }, facts);
    await audit(tx, actor, "buyer_profile.auto_send", { type: "organization", id: orgId }, { on: p.autoSend }, facts);
  });
}

export const contactInput = z.object({
  email: z.union([z.email(), z.literal("")]).optional(),
  legalBasis: z.union([z.enum(LEGAL_BASES), z.literal("")]).optional(),
  // our team checked the number in the do-not-call register (Italy): clear or listed
  rpo: z.enum(["clear", "listed"]).optional(),
});

/** Our team completes what a send needs: the buyer's email, the legal basis, the register check. */
export async function setBuyerContact(db: Db, actor: Actor, id: string, raw: unknown, now = new Date()) {
  const v = contactInput.parse(raw);
  const [l] = await db.select().from(buyerLeads).where(eq(buyerLeads.id, id));
  if (!l) throw notFound("buyer");
  const set: Partial<Lead> = { sendBlocked: null };
  if (v.email !== undefined) set.email = v.email || null;
  if (v.legalBasis !== undefined) set.legalBasis = v.legalBasis || null;
  if (v.rpo) Object.assign(set, { rpoCheckedAt: now, rpoListed: v.rpo === "listed" });
  await db.transaction(async (tx) => {
    await tx.update(buyerLeads).set(set).where(eq(buyerLeads.id, id));
    await audit(tx, actor, "buyer.contact_set", { type: "buyer_lead", id }, { email: l.email, legalBasis: l.legalBasis }, { email: set.email, legalBasis: set.legalBasis, rpo: v.rpo });
  });
}

const reachOf = (l: Lead, switches: Switches): Reach => ({ country: l.country, email: l.email, legalBasis: l.legalBasis, phone: l.phone, rpoCheckedAt: l.rpoCheckedAt, rpoListed: l.rpoListed, doNotContact: l.optedOut, switches });

/** Which channel the system may use for this buyer now: email first, then an AI call; otherwise every reason. */
export function sendPlan(l: Lead, switches: Switches, now = new Date()): { channel: Exclude<Channel, "linkedin"> | null; why: string[] } {
  const r = reachOf(l, switches);
  const email = channelCheck("email", r, now);
  if (!email) return { channel: "email", why: [] };
  const call = channelCheck("phone", r, now, true);
  if (!call) return { channel: "phone", why: [] };
  return { channel: null, why: [email, call] };
}

const FOOT: Record<string, (company: string, url: string) => string> = {
  it: (c, u) => `—\nInviato per conto di ${c}. Il suo indirizzo proviene dal suo sito web pubblico. Se non desidera altri messaggi: ${u}`,
  de: (c, u) => `—\nGesendet im Auftrag von ${c}. Ihre Adresse stammt von Ihrer öffentlichen Website. Keine weiteren Nachrichten: ${u}`,
  en: (c, u) => `—\nSent on behalf of ${c}. Your address comes from your public website. To receive no more messages: ${u}`,
};

export type SendDeps = { mailer: Mailer | null; voice: VoiceCaller | null; appUrl: string };

/**
 * Orchestrator job "buyers.send" (every 10 minutes): approved first contacts of companies that chose sending by the
 * system go out by email or AI call where the rules allow; the rest keeps the reason it waits.
 */
export async function sendApprovedBuyers(db: Db, deps: SendDeps, now = new Date(), cap = 20) {
  if (await isStopped(db)) return { off: "emergency stop" };
  if (!(await autoSendOn(db))) return { off: "switched off" };
  const due = await db.select({ l: buyerLeads, p: buyerProfiles, org: organizations.name }).from(buyerLeads)
    .innerJoin(buyerProfiles, eq(buyerProfiles.id, buyerLeads.profileId)).innerJoin(organizations, eq(organizations.id, buyerLeads.orgId))
    .where(and(eq(buyerLeads.status, "approved"), eq(buyerProfiles.autoSend, true), isNull(buyerLeads.sentBy), eq(buyerLeads.optedOut, false), eq(organizations.demo, false)))
    .orderBy(buyerLeads.approvedAt).limit(cap * 3);
  const actor: Actor = { type: "system", id: "buyer-send" };
  let sent = 0, called = 0, blocked = 0;
  for (const { l, p, org } of due) {
    if (sent + called >= cap) break;
    // without an email sender the email route does not exist: the AI call (if allowed) is the only one
    const plan = sendPlan(deps.mailer ? l : { ...l, email: null }, await getSwitches(db, l.country), now);
    const channel = plan.channel;
    if (!channel || (channel === "phone" && !deps.voice)) {
      const why = channel === "phone"
        ? "no AI caller connected (VOICE_PROVIDER)"
        : [!deps.mailer && l.email ? "no email sender connected (EMAIL_PROVIDER)" : null, ...plan.why.filter((w) => deps.mailer || !l.email || w !== "no email")].filter(Boolean).join("; ");
      if (why !== l.sendBlocked) await db.update(buyerLeads).set({ sendBlocked: why.slice(0, 300) }).where(eq(buyerLeads.id, l.id));
      blocked++;
      continue;
    }
    try {
      let ref: string;
      if (channel === "email") {
        const optout = `${deps.appUrl}/api/v1/buyers/optout?t=${l.id}`;
        const foot = (FOOT[l.message.lang] ?? FOOT.en)(org, optout);
        ref = await deps.mailer!.send({ to: l.email!, subject: l.message.subject ?? org, text: `${l.message.local}\n\n${foot}`, unsubscribeUrl: optout, replyTo: p.replyTo ?? undefined, fromName: org, layout: "plain" });
        sent++;
      } else {
        ref = `call:${await deps.voice!.call({
          to: l.phone!,
          // AI Act art. 50: the first sentence says it is an AI, calling for the company
          firstMessage: rulesFor(l.country).aiVoiceDisclosure.replace("{brand}", org),
          script: l.message.local,
          language: l.message.lang,
          metadata: { touchId: `buyer:${l.id}`, prospectId: l.id },
        })}`;
        called++;
      }
      await db.transaction(async (tx) => {
        await tx.update(buyerLeads).set({ status: "contacted", contactedAt: now, sentBy: "system", sentVia: channel, sentRef: ref.slice(0, 200), sendBlocked: null }).where(eq(buyerLeads.id, l.id));
        const facts = { buyer: l.name, org: l.orgId, channel };
        await emit(tx, actor, "buyer.sent", { type: "buyer_lead", id: l.id }, facts);
        await audit(tx, actor, "buyer.sent", { type: "buyer_lead", id: l.id }, { status: l.status }, facts);
      });
    } catch (err) {
      // stays approved: the next run tries again; the reason is shown
      await db.update(buyerLeads).set({ sendBlocked: `send failed: ${(err as Error).message.slice(0, 200)}` }).where(eq(buyerLeads.id, l.id));
    }
  }
  return { due: due.length, sent, called, blocked };
}

/** The opt-out link in every email the system sends for a company: that buyer is never contacted again for it. */
export async function buyerOptOut(db: Db, id: string) {
  if (!z.uuid().safeParse(id).success) throw notFound("link");
  const [l] = await db.select().from(buyerLeads).where(eq(buyerLeads.id, id));
  if (!l) throw notFound("link");
  if (l.optedOut) return;
  const actor: Actor = { type: "system", id: "buyer-optout" };
  await db.transaction(async (tx) => {
    await tx.update(buyerLeads).set({ optedOut: true, ...(l.status === "won" ? {} : { status: "lost", closedAt: new Date(), note: "opted out" }) }).where(eq(buyerLeads.id, id));
    await emit(tx, actor, "buyer.opted_out", { type: "buyer_lead", id }, { buyer: l.name, org: l.orgId });
    await audit(tx, actor, "buyer.opted_out", { type: "buyer_lead", id }, { status: l.status }, null);
  });
}

const CALL_STAGE: Record<string, "replied" | "meeting" | "lost" | null> = { interested: "replied", callback: "replied", meeting: "meeting", not_interested: "lost", wrong_number: null, no_answer: null, talked: null };

/** The AI caller's end-of-call report for a buyer call (touch id "buyer:<id>"): interest moves the buyer forward. */
export async function buyerCallEnded(db: Db, touchId: string, outcome: string, now = new Date()) {
  const id = touchId.replace(/^buyer:/, "");
  const [l] = await db.select().from(buyerLeads).where(eq(buyerLeads.id, id));
  if (!l) return;
  const stage = CALL_STAGE[outcome] ?? null;
  const actor: Actor = { type: "system", id: "voice-ai" };
  await db.transaction(async (tx) => {
    const set: Partial<Lead> = { note: `AI call: ${outcome}`.slice(0, 300) };
    if (stage === "replied" && l.status === "contacted") Object.assign(set, { status: "replied", repliedAt: now });
    if (stage === "meeting" && ["contacted", "replied"].includes(l.status)) Object.assign(set, { status: "meeting", meetingAt: now, repliedAt: l.repliedAt ?? now });
    if (stage === "lost" && l.status === "contacted") Object.assign(set, { status: "lost", closedAt: now });
    if (outcome === "wrong_number") set.phone = null;
    await tx.update(buyerLeads).set(set).where(eq(buyerLeads.id, id));
    const facts = { outcome: set.status ?? l.status, call: outcome, buyer: l.name, org: l.orgId };
    await emit(tx, actor, "buyer.outcome", { type: "buyer_lead", id }, facts);
    await audit(tx, actor, "buyer.call_ended", { type: "buyer_lead", id }, { status: l.status }, facts);
  });
}
