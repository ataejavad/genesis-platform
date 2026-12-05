"use server";

import { revalidatePath } from "next/cache";
import { getDb } from "@/db";
import { requireAdmin } from "@/lib/auth";
import { personaCopy } from "@/config/persona-copy";
import { answerRequest, getOrg } from "@/server/portal";
import { addFact, setModuleMode } from "@/server/persona";

// Cockpit › Company brains: module switches and turning "add to my company brain" requests into facts.
export async function moduleMode(f: FormData) {
  const user = await requireAdmin();
  const mode = String(f.get("mode") ?? "");
  if (!["on", "off", "auto"].includes(mode)) return;
  await setModuleMode(getDb(), { type: "user", id: user.id }, String(f.get("module") ?? ""), mode as "on" | "off" | "auto");
  revalidatePath("/cockpit/personas");
}

export async function addFactFromCockpit(f: FormData) {
  const user = await requireAdmin();
  const db = getDb();
  const actor = { type: "user", id: user.id } as const;
  const amount = String(f.get("amountEur") ?? "").trim();
  const due = String(f.get("dueAt") ?? "").trim();
  const orgId = String(f.get("orgId") ?? "");
  await addFact(db, actor, orgId, {
    kind: String(f.get("kind") ?? ""),
    title: String(f.get("title") ?? "").trim(),
    detail: String(f.get("detail") ?? "").trim() || null,
    amountEur: amount ? Math.round(Number(amount)) : null,
    dueAt: due ? new Date(`${due}T12:00:00Z`) : null,
    source: "customer",
  });
  // the request it came from is answered in the same step (the customer sees it under Requests)
  const requestId = String(f.get("requestId") ?? "");
  if (requestId) await answerRequest(db, actor, requestId, personaCopy((await getOrg(db, orgId)).locale?.slice(0, 2) ?? "en").added, "done");
  revalidatePath("/cockpit/personas");
}
