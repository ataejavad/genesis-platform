"use server";

import { revalidatePath } from "next/cache";
import { getDb } from "@/db";
import { requireCustomer } from "@/lib/portal-auth";
import { AppError } from "@/server/errors";
import { askForUpdate, extendReview, rateProject } from "@/server/order-loop";

/*
 * The order page buttons (order loop 2026-12-26). The team viewing a customer's portal ("view as") can look only.
 * Accept / ask for changes reuse the existing approval action (actions.ts#decide).
 */
type Out = { ok: true; autoOn?: string; asked?: boolean } | { ok: false; error: string };

async function run(fn: (orgId: string, actor: { type: "user"; id: string }) => Promise<Out>): Promise<Out> {
  const { user, org, viewingAs } = await requireCustomer();
  if (viewingAs) return { ok: false, error: "view only" };
  try {
    const r = await fn(org.id, { type: "user", id: user.id });
    revalidatePath("/portal/services");
    return r;
  } catch (err) {
    if (err instanceof AppError) return { ok: false, error: err.message };
    throw err;
  }
}

export async function askUpdate(projectId: string) {
  return run(async (orgId, actor) => ({ ok: true, asked: (await askForUpdate(getDb(), actor, orgId, projectId)).asked }));
}

export async function moreTime(milestoneId: string) {
  return run(async (orgId, actor) => ({ ok: true, autoOn: (await extendReview(getDb(), actor, orgId, milestoneId)).autoOn.toISOString() }));
}

export async function rate(projectId: string, stars: number, note: string, publicOk: boolean) {
  return run(async (orgId, actor) => {
    await rateProject(getDb(), actor, orgId, projectId, { stars, note, publicOk });
    return { ok: true };
  });
}
