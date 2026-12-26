"use server";

import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { getDb } from "@/db";
import { requireCustomer } from "@/lib/portal-auth";
import { confirmAgentOrder, createBuyKey, declineAgentOrder, revokeBuyKey } from "@/server/agent-buy";
import { AppError } from "@/server/errors";

/*
 * Buying agents in the portal (order loop C, 2026-12-26). Only a person signed in for the company acts here; the team
 * viewing a customer's portal ("view as") can look only. Confirming is the human step the agent cannot do.
 */
type Out = { ok: true; key?: string; secret?: string | null } | { ok: false; error: string };

async function run(fn: (orgId: string, actor: { type: "user"; id: string }, lang: string) => Promise<Out>): Promise<Out> {
  const { user, org, viewingAs, lang } = await requireCustomer();
  if (viewingAs) return { ok: false, error: "view only" };
  try {
    const r = await fn(org.id, { type: "user", id: user.id }, lang);
    revalidatePath("/portal/services");
    revalidatePath("/portal/agent");
    return r;
  } catch (err) {
    if (err instanceof AppError) return { ok: false, error: err.message };
    if (err instanceof Error && err.name === "ZodError") return { ok: false, error: "check the fields" };
    throw err;
  }
}

export async function newBuyKey(input: { name: string; perOrderEur: number; perMonthEur: number; webhookUrl: string }) {
  return run(async (orgId, actor) => {
    const k = await createBuyKey(getDb(), actor, orgId, input);
    return { ok: true, key: k.key, secret: k.webhookSecret };
  });
}

export async function dropBuyKey(keyId: string) {
  return run(async (orgId, actor) => (await revokeBuyKey(getDb(), actor, orgId, keyId), { ok: true }));
}

export async function confirmAgent(id: string) {
  return run(async (orgId, actor, lang) => {
    const h = await headers();
    await confirmAgentOrder(getDb(), actor, orgId, id, { ip: h.get("x-forwarded-for")?.split(",")[0]?.trim() ?? null, ua: h.get("user-agent"), locale: lang });
    return { ok: true };
  });
}

export async function declineAgent(id: string) {
  return run(async (orgId, actor) => (await declineAgentOrder(getDb(), actor, orgId, id), { ok: true }));
}
