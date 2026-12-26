"use server";

import { headers } from "next/headers";
import { getDb } from "@/db";
import { requirePartner } from "@/lib/partner-auth";
import { AppError } from "@/server/errors";
import { revealAccess } from "@/server/vault";

/* Secure access (vault.ts): the supplier opens one login while its job on the order is active. Every look is logged. */
export async function revealAccessAction(secretId: string) {
  const { partner } = await requirePartner();
  const h = await headers();
  try {
    const r = await revealAccess(getDb(), secretId, { kind: "supplier", partnerId: partner.id }, { ip: h.get("x-forwarded-for")?.split(",")[0]?.trim() ?? null });
    return { ok: true as const, ...r };
  } catch (err) {
    if (err instanceof AppError) return { ok: false as const, error: err.message };
    throw err;
  }
}
