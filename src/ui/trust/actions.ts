"use server";

import { revalidatePath } from "next/cache";
import { getDb } from "@/db";
import { requireAdmin } from "@/lib/auth";
import { requirePartner } from "@/lib/partner-auth";
import { requireCustomer } from "@/lib/portal-auth";
import type { Actor } from "@/server/actor";
import { AppError } from "@/server/errors";
import { reviewDocument, setTrustPublic, submitDocument, type Subject, verifyLei, verifyVat } from "@/server/trust";

type Side = "customer" | "partner";

async function who(side: Side): Promise<{ s: Subject; actor: Actor; path: string }> {
  if (side === "customer") {
    const { user, org, viewingAs } = await requireCustomer();
    if (viewingAs) throw new AppError(403, "read_only", "admin view is read-only");
    return { s: { orgId: org.id }, actor: { type: "user", id: user.id }, path: "/portal/trust" };
  }
  const { user, partner, viewingAs } = await requirePartner();
  if (viewingAs) throw new AppError(403, "read_only", "admin view is read-only");
  return { s: { partnerId: partner.id }, actor: { type: "user", id: user.id }, path: "/partner/trust" };
}

const code = (e: unknown) => ({ error: e instanceof AppError ? e.code : "failed" });

export async function checkVatNow(side: Side, vat: string) {
  try {
    const w = await who(side);
    const r = await verifyVat(getDb(), w.actor, w.s, { vat });
    revalidatePath(w.path);
    return { ok: r.status === "ok" };
  } catch (e) {
    return code(e);
  }
}

export async function checkLeiNow(side: Side, lei: string) {
  try {
    const w = await who(side);
    const r = await verifyLei(getDb(), w.actor, w.s, { lei });
    revalidatePath(w.path);
    return { ok: r.status === "ok" };
  } catch (e) {
    return code(e);
  }
}

export async function uploadTrustDoc(side: Side, form: FormData) {
  try {
    const w = await who(side);
    const f = form.get("file");
    if (!(f instanceof File)) throw new AppError(400, "empty", "no file");
    await submitDocument(getDb(), w.actor, w.s, String(form.get("kind") ?? ""), { name: f.name, type: f.type, bytes: new Uint8Array(await f.arrayBuffer()) }, String(form.get("expiry") ?? "") || null);
    revalidatePath(w.path);
    return { ok: true };
  } catch (e) {
    return code(e);
  }
}

export async function setBadgePublic(side: Side, on: boolean) {
  try {
    const w = await who(side);
    await setTrustPublic(getDb(), w.actor, w.s, on);
    revalidatePath(w.path);
    return { ok: true };
  } catch (e) {
    return code(e);
  }
}

/** Cockpit: our team's decision on an uploaded document. */
export async function reviewTrustDoc(id: string, ok: boolean, expiresAt: string, note: string) {
  const admin = await requireAdmin();
  try {
    await reviewDocument(getDb(), { type: "user", id: admin.id }, id, { ok, expiresAt: expiresAt || null, note: note || undefined });
    revalidatePath("/cockpit/trust");
    return { ok: true };
  } catch (e) {
    return code(e);
  }
}
