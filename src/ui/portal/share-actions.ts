"use server";

import { revalidatePath } from "next/cache";
import { getDb } from "@/db";
import { requireCustomer } from "@/lib/portal-auth";
import { AppError } from "@/server/errors";
import { type GrantInput, grantAccess, replaceLink, revokeAccess, setDocument, setProfileField, sharingHome } from "@/server/sharing";

/*
 * One profile, shared with consent (2026-12-17): every action returns the fresh state, so the chat card and the page
 * update in place. The team viewing a customer's portal ("view as") can look but never give or stop access.
 */
export type ShareState = Awaited<ReturnType<typeof sharingHome>>;
export type ShareOut = { ok: true; home: ShareState; link?: { url: string; until: string; emailed: string | null } } | { ok: false; error: string };

async function run(fn: (ctx: { orgId: string; actor: { type: "user"; id: string }; lang: string }) => Promise<unknown>): Promise<ShareOut> {
  const { user, org, lang, viewingAs } = await requireCustomer();
  if (viewingAs) return { ok: false, error: "view only" };
  let link: { url: string; until: string; emailed: string | null } | undefined;
  try {
    const r = await fn({ orgId: org.id, actor: { type: "user", id: user.id }, lang });
    if (r && typeof r === "object" && "url" in r) link = r as { url: string; until: string; emailed: string | null };
  } catch (err) {
    if (err instanceof AppError) return { ok: false, error: err.message };
    throw err;
  }
  revalidatePath("/portal/share");
  return { ok: true, home: await sharingHome(getDb(), org.id, lang), link };
}

export async function giveAccess(input: GrantInput) {
  return run(async ({ orgId, actor, lang }) => {
    const r = await grantAccess(getDb(), actor, orgId, input, lang);
    return { url: r.url, until: r.grant.expiresAt.toISOString(), emailed: r.grant.recipientEmail };
  });
}

export async function stopAccess(id: string) {
  return run(({ orgId, actor }) => revokeAccess(getDb(), actor, orgId, id));
}

export async function newLink(id: string) {
  return run(async ({ orgId, actor }) => {
    const r = await replaceLink(getDb(), actor, orgId, id);
    return { url: r.url, until: "", emailed: null };
  });
}

export async function saveField(key: string, value: string) {
  return run(({ orgId, actor, lang }) => setProfileField(getDb(), actor, orgId, key, value, lang));
}

export async function saveDocument(key: string, validUntil: string) {
  return run(({ orgId, actor, lang }) => setDocument(getDb(), actor, orgId, key, validUntil || null, lang));
}
