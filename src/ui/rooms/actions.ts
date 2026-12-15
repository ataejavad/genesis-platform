"use server";

import { revalidatePath } from "next/cache";
import { getDb } from "@/db";
import { requireAdmin } from "@/lib/auth";
import { requirePartner } from "@/lib/partner-auth";
import { requireCustomer } from "@/lib/portal-auth";
import type { Actor } from "@/server/actor";
import { AppError } from "@/server/errors";
import { cancelMission, chooseOffer, decideHeld, inviteSuppliers, markRead, postMessage, roomView, sendOffer, startMission, type Viewer } from "@/server/rooms";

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

export async function loadRoom(side: Side, roomId: string) {
  const w = await who(side);
  if (!w.readOnly) await markRead(getDb(), roomId, w.viewer);
  return roomView(getDb(), roomId, w.viewer);
}

export async function sendInRoom(side: Side, roomId: string, text: string, toMemberId?: string | null) {
  try {
    const w = await who(side);
    if (w.readOnly) throw new AppError(403, "read_only", "admin view is read-only");
    await postMessage(getDb(), w.actor, roomId, w.viewer, { text, toMemberId: toMemberId || null });
    return { view: await roomView(getDb(), roomId, w.viewer) };
  } catch (e) {
    return fail(e);
  }
}

export async function offerInRoom(roomId: string, input: { priceEur: number; basis: "firm" | "estimate"; days: number; scope: string }) {
  try {
    const w = await who("partner");
    if (w.readOnly) throw new AppError(403, "read_only", "admin view is read-only");
    await sendOffer(getDb(), w.actor, roomId, w.viewer, input);
    return { view: await roomView(getDb(), roomId, w.viewer) };
  } catch (e) {
    return fail(e);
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
