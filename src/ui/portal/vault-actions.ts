"use server";

import { revalidatePath } from "next/cache";
import { getDb } from "@/db";
import { requireCustomer } from "@/lib/portal-auth";
import { AppError } from "@/server/errors";
import { giveAccess, revokeAccess } from "@/server/vault";

/* Secure access on the order page (vault.ts). The team viewing a customer's portal ("view as") can only look. */
type Out = { ok: true } | { ok: false; error: string };

async function run(fn: (orgId: string, actor: { type: "user"; id: string }) => Promise<unknown>): Promise<Out> {
  const { user, org, viewingAs } = await requireCustomer();
  if (viewingAs) return { ok: false, error: "view only" };
  try {
    await fn(org.id, { type: "user", id: user.id });
    revalidatePath("/portal/services");
    return { ok: true };
  } catch (err) {
    if (err instanceof AppError) return { ok: false, error: err.message };
    if (err instanceof Error && err.name === "ZodError") return { ok: false, error: "check the fields" };
    throw err;
  }
}

export async function giveAccessAction(input: { projectId: string; label: string; system: string; username?: string; secret: string; note?: string }) {
  return run((orgId, actor) => giveAccess(getDb(), actor, orgId, input));
}

export async function removeAccessAction(secretId: string) {
  return run((orgId, actor) => revokeAccess(getDb(), actor, secretId, "customer", orgId));
}
