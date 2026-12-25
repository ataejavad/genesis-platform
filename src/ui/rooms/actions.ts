"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { signNda } from "@/server/trust";
import { getDb } from "@/db";
import { requireAdmin } from "@/lib/auth";
import { requirePartner } from "@/lib/partner-auth";
import { requireCustomer } from "@/lib/portal-auth";
import type { Actor } from "@/server/actor";
import { AppError } from "@/server/errors";
import { draftReply } from "@/server/room-draft";
import { decideLead, markContacted, sourceOutside } from "@/server/sourcing";
import { cancelMission, chooseOffer, decideHeld, inviteSuppliers, markRead, placeOrder, postFile, postMessage, roomForReader, roomView, sendOffer, startMission, translateRoomFile, type Viewer } from "@/server/rooms";

type Side = "customer" | "partner" | "us";
type Who = { viewer: Viewer; actor: Actor; readOnly: boolean };

async function who(side: Side): Promise<Who> {
  if (side === "customer") {
    const { user, org, viewingAs } = await requireCustomer();
    return { viewer: { side: "customer", orgId: org.id, name: user.name }, actor: { type: "user", id: user.id }, readOnly: viewingAs };
  }
  if (side === "partner") {
    const { user, partner, viewingAs } = await requirePartner();
    return { viewer: { side: "partner", partnerId: partner.id, name: user.name }, actor: { type: "user", id: user.id }, readOnly: viewingAs };
  }
  const admin = await requireAdmin();
  return { viewer: { side: "us", name: admin.name }, actor: { type: "user", id: admin.id }, readOnly: false };
}

const fail = (e: unknown) => ({ error: e instanceof AppError ? e.message : "failed" });

const code = (e: unknown) => (e instanceof AppError ? e.code : "failed");

export async function loadRoom(side: Side, roomId: string, lang: string) {
  const w = await who(side);
  if (!w.readOnly) await markRead(getDb(), roomId, w.viewer);
  return roomForReader(getDb(), roomId, w.viewer, lang);
}

export async function sendInRoom(side: Side, roomId: string, text: string, toMemberId: string | null, lang: string, drafted = false) {
  try {
    const w = await who(side);
    if (w.readOnly) throw new AppError(403, "read_only", "admin view is read-only");
    await postMessage(getDb(), w.actor, roomId, w.viewer, { text, toMemberId: toMemberId || null }, { lang, drafted });
    return { view: await roomForReader(getDb(), roomId, w.viewer, lang) };
  } catch (e) {
    return fail(e);
  }
}

export async function offerInRoom(roomId: string, input: { priceEur: number; basis: "firm" | "estimate"; days: number; scope: string }, lang: string) {
  try {
    const w = await who("partner");
    if (w.readOnly) throw new AppError(403, "read_only", "admin view is read-only");
    await sendOffer(getDb(), w.actor, roomId, w.viewer, input, "person", lang);
    return { view: await roomForReader(getDb(), roomId, w.viewer, lang) };
  } catch (e) {
    return fail(e);
  }
}

/** A file into the room (held for our check unless our team sends it). */
export async function fileInRoom(side: Side, roomId: string, form: FormData, lang: string) {
  try {
    const w = await who(side);
    if (w.readOnly) throw new AppError(403, "read_only", "admin view is read-only");
    const f = form.get("file");
    if (!(f instanceof File)) throw new AppError(400, "no_file", "no file");
    const to = String(form.get("to") ?? "") || null;
    const confidential = form.get("confidential") === "1";
    await postFile(getDb(), w.actor, roomId, w.viewer, { name: f.name, type: f.type, bytes: new Uint8Array(await f.arrayBuffer()) }, { lang, toMemberId: to, confidential });
    return { view: await roomForReader(getDb(), roomId, w.viewer, lang) };
  } catch (e) {
    return { error: code(e) };
  }
}

/** A translated copy of a file in the reader's language. */
export async function translateFileIn(side: Side, roomId: string, messageId: string, lang: string) {
  try {
    const w = await who(side);
    await translateRoomFile(getDb(), w.actor, messageId, w.viewer, lang);
    return { view: await roomForReader(getDb(), roomId, w.viewer, lang) };
  } catch (e) {
    return { error: code(e) };
  }
}

/** The Persona's draft for the composer: never sent by itself. */
export async function draftInRoom(side: Side, roomId: string, lang: string) {
  try {
    const w = await who(side);
    if (w.readOnly) throw new AppError(403, "read_only", "admin view is read-only");
    return await draftReply(getDb(), roomId, w.viewer, lang);
  } catch (e) {
    return { error: code(e) };
  }
}

/** "Place the order": only the customer's own click. */
export async function orderInRoom(roomId: string, lang: string) {
  try {
    const w = await who("customer");
    if (w.readOnly || w.viewer.side !== "customer") throw new AppError(403, "read_only", "admin view is read-only");
    await placeOrder(getDb(), w.actor, w.viewer.orgId, roomId);
    return { view: await roomForReader(getDb(), roomId, w.viewer, lang) };
  } catch (e) {
    return { error: code(e) };
  }
}

/** "Work with this one": only the customer's own click. */
export async function chooseInRoom(offerId: string) {
  try {
    const w = await who("customer");
    if (w.readOnly || w.viewer.side !== "customer") throw new AppError(403, "read_only", "admin view is read-only");
    const r = await chooseOffer(getDb(), w.actor, w.viewer.orgId, offerId);
    revalidatePath("/portal/rooms");
    return r;
  } catch (e) {
    return fail(e);
  }
}

export async function newMission(input: { need: string; maxPriceEur?: number | null; days?: number | null }) {
  try {
    const w = await who("customer");
    if (w.readOnly || w.viewer.side !== "customer") throw new AppError(403, "read_only", "admin view is read-only");
    const byDate = input.days ? new Date(Date.now() + input.days * 864e5) : null;
    const m = await startMission(getDb(), w.actor, w.viewer.orgId, { need: input.need, maxPriceEur: input.maxPriceEur ?? null, byDate });
    revalidatePath("/portal/rooms");
    const v = m.roomId ? await roomView(getDb(), m.roomId, w.viewer) : null;
    return { missionId: m.id, roomId: m.roomId, invited: v?.suppliers.length ?? 0 };
  } catch (e) {
    return fail(e);
  }
}

export async function stopMission(missionId: string) {
  const w = await who("customer");
  if (w.readOnly || w.viewer.side !== "customer") return;
  await cancelMission(getDb(), w.actor, w.viewer.orgId, missionId);
  revalidatePath("/portal/rooms");
}

/* ───────────── Our team (cockpit) ───────────── */

export async function decideMessage(form: FormData) {
  const w = await who("us");
  const shown = String(form.get("shown") ?? "").trim();
  const note = String(form.get("note") ?? "").trim();
  await decideHeld(getDb(), w.actor, String(form.get("id")), { decision: form.get("decision") === "reject" ? "reject" : "release", shown: shown || undefined, note: note || undefined });
  revalidatePath("/cockpit/rooms");
}

export async function inviteForMission(form: FormData) {
  const w = await who("us");
  const ids = form.getAll("partnerId").map(String).filter(Boolean);
  if (ids.length) await inviteSuppliers(getDb(), w.actor, String(form.get("missionId")), ids);
  revalidatePath("/cockpit/rooms");
}

/** Outside sourcing: approve (with the edited first message) or dismiss one candidate. */
export async function decideSourcing(form: FormData) {
  const w = await who("us");
  const draft = String(form.get("draft") ?? "").trim();
  await decideLead(getDb(), w.actor, String(form.get("id")), { decision: form.get("decision") === "dismiss" ? "dismiss" : "approve", draft: draft || undefined });
  revalidatePath("/cockpit/rooms");
}

export async function contactedSourcing(form: FormData) {
  const w = await who("us");
  await markContacted(getDb(), w.actor, String(form.get("id")));
  revalidatePath("/cockpit/rooms");
}

/** "Search outside again" with other words (our team's choice, even when suppliers here fit). */
export async function searchOutside(form: FormData) {
  const w = await who("us");
  const term = String(form.get("term") ?? "").trim();
  await sourceOutside(getDb(), String(form.get("missionId")), { term: term || undefined, force: true, actor: w.actor });
  revalidatePath("/cockpit/rooms");
}

/** Trust hub: one click signs the room NDA (the customer with every supplier here, a supplier with the company). */
export async function ndaInRoom(side: "customer" | "partner", roomId: string, name: string, lang: string) {
  try {
    const w = await who(side);
    if (w.readOnly) throw new AppError(403, "read_only", "admin view is read-only");
    const h = await headers();
    const v = w.viewer;
    const rv = v.side === "customer" ? { side: "customer" as const, orgId: v.orgId } : { side: "partner" as const, partnerId: (v as { partnerId: string }).partnerId };
    await signNda(getDb(), w.actor, roomId, rv, { name, agree: true, lang }, { ip: h.get("x-forwarded-for")?.split(",")[0]?.trim() ?? null, ua: h.get("user-agent") });
    return { view: await roomForReader(getDb(), roomId, w.viewer, lang) };
  } catch (e) {
    return { error: code(e) };
  }
}
