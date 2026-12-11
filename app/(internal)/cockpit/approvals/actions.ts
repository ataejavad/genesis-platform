"use server";

import { revalidatePath } from "next/cache";
import { getDb } from "@/db";
import { requireAdmin } from "@/lib/auth";
import { revalidatePublished } from "@/lib/revalidate";
import { markChecked, revertAutoPublished } from "@/server/content";

export type AutoResult = { ok: boolean; message: string } | null;

/** Spot check of an auto-published page: fine, or undo (the previous version goes live again). */
export async function autoCheck(_: AutoResult, f: FormData): Promise<AutoResult> {
  const user = await requireAdmin();
  const id = String(f.get("id") ?? "");
  const note = String(f.get("note") ?? "").trim() || undefined;
  try {
    if (f.get("op") === "undo") {
      const c = await revertAutoPublished(getDb(), { type: "user", id: user.id }, id, note);
      revalidatePublished(c);
    } else await markChecked(getDb(), { type: "user", id: user.id }, id);
    revalidatePath("/cockpit/approvals");
    return { ok: true, message: f.get("op") === "undo" ? "Undone" : "Checked" };
  } catch (err) {
    return { ok: false, message: err instanceof Error ? err.message.slice(0, 200) : "failed" };
  }
}
