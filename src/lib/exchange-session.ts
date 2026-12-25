import { getDb } from "@/db";
import type { Actor } from "@/server/actor";
import type { Viewer } from "@/server/exchange";
import { partnerForUser } from "@/server/partners";
import { customerOrgFor } from "@/server/portal";
import { getCurrentUser } from "./auth";

/** Who posts or answers in the two-door chat: the signed-in customer company or supplier (the page says which). */
export async function exchangeViewer(side?: string | null): Promise<{ viewer: Viewer; actor: Actor; email: string; as: "portal" | "partner" } | null> {
  const user = await getCurrentUser().catch(() => null);
  if (!user) return null;
  const db = getDb();
  const actor: Actor = { type: "user", id: user.id };
  const org = side === "partner" ? null : await customerOrgFor(db, user.id);
  const partner = await partnerForUser(db, user.id);
  if (org) return { viewer: { orgId: org.org.id, partnerId: partner?.id ?? null }, actor, email: user.email, as: "portal" };
  if (partner) return { viewer: { partnerId: partner.id }, actor, email: user.email, as: "partner" };
  return null;
}
