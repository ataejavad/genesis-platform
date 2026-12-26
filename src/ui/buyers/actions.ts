"use server";

import { revalidatePath } from "next/cache";
import { getDb } from "@/db";
import { requirePartner } from "@/lib/partner-auth";
import { requireCustomer } from "@/lib/portal-auth";
import type { Actor } from "@/server/actor";
import { findBuyers, parseBuyerTypes, recordBuyerOutcome, reviewBuyer, saveProfile, suggestProfile } from "@/server/buyer-finder";
import { setAutoSend } from "@/server/buyer-send";
import { buyerRoomLink } from "@/server/guests";
import { AppError } from "@/server/errors";
import type { OUTCOMES } from "@/config/buyer-finder";

type Side = "customer" | "partner";

// The company's own Buyers page in either portal: the same actions, the organization comes from the session.
async function who(side: Side): Promise<{ orgId: string; actor: Actor; path: string }> {
  if (side === "customer") {
    const { user, org, viewingAs } = await requireCustomer();
    if (viewingAs) throw new AppError(403, "read_only", "admin view is read-only");
    return { orgId: org.id, actor: { type: "user", id: user.id }, path: "/portal/buyers" };
  }
  const { user, partner, viewingAs } = await requirePartner();
  if (viewingAs) throw new AppError(403, "read_only", "admin view is read-only");
  if (!partner.orgId) throw new AppError(409, "no_org", "no company record yet");
  return { orgId: partner.orgId, actor: { type: "user", id: user.id }, path: "/partner/buyers" };
}

const fail = (e: unknown) => ({ error: e instanceof AppError ? e.code : "failed" });
const list = (s: FormDataEntryValue | null) => String(s ?? "").split(/[,\n]/).map((x) => x.trim()).filter(Boolean);

export async function saveBuyerProfile(side: Side, f: FormData) {
  try {
    const w = await who(side);
    await saveProfile(getDb(), w.actor, w.orgId, {
      sells: String(f.get("sells") ?? "").split("\n").map((x) => x.trim()).filter(Boolean),
      buyerTypes: parseBuyerTypes(String(f.get("buyerTypes") ?? "")),
      countries: list(f.get("countries")),
      regions: list(f.get("regions")),
      titles: list(f.get("titles")),
      confirm: f.get("confirm") === "1",
    }, "company");
    revalidatePath(w.path);
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}

export async function suggestBuyerProfile(side: Side) {
  try {
    const w = await who(side);
    await suggestProfile(getDb(), w.actor, w.orgId);
    revalidatePath(w.path);
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}

export async function findBuyersNow(side: Side) {
  try {
    const w = await who(side);
    const r = await findBuyers(getDb(), w.actor, w.orgId);
    revalidatePath(w.path);
    return { ok: true, added: r.added };
  } catch (e) {
    return fail(e);
  }
}

export async function reviewBuyerLead(side: Side, id: string, decision: "keep" | "drop", reason?: string) {
  try {
    const w = await who(side);
    await reviewBuyer(getDb(), w.actor, w.orgId, id, decision === "keep" ? { decision } : { decision, reason: reason ?? "other" });
    revalidatePath(w.path);
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}

export async function recordBuyerLead(side: Side, id: string, outcome: (typeof OUTCOMES)[number]) {
  try {
    const w = await who(side);
    await recordBuyerOutcome(getDb(), w.actor, w.orgId, id, outcome);
    revalidatePath(w.path);
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}

/** A private room link for an approved buyer: the company adds it to the message it sends itself. Customer portal only. */
export async function buyerRoomLinkFor(side: Side, id: string) {
  try {
    if (side !== "customer") throw new AppError(409, "customer_only", "rooms with buyers open from the customer portal");
    const w = await who(side);
    const r = await buyerRoomLink(getDb(), w.actor, w.orgId, id);
    revalidatePath(w.path);
    return { ok: true, link: r.link };
  } catch (e) {
    return fail(e);
  }
}

/** The company's choice: the system may send approved first contacts for it (email / AI call where the law allows). */
export async function setBuyerAutoSend(side: Side, on: boolean, replyTo: string) {
  try {
    const w = await who(side);
    await setAutoSend(getDb(), w.actor, w.orgId, on, replyTo);
    revalidatePath(w.path);
    return { ok: true };
  } catch (e) {
    if (e instanceof Error && e.name === "ZodError") return { error: "reply_to" };
    return fail(e);
  }
}
