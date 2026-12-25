"use server";

import { revalidatePath } from "next/cache";
import { getDb } from "@/db";
import { requireAdmin } from "@/lib/auth";
import { markIntroduced, saveArea } from "@/server/exchange";

/** Open or close an area, switch outside search, edit its questions and words (JSON, checked on save). */
export async function saveAreaForm(form: FormData) {
  const user = await requireAdmin();
  const slug = String(form.get("slug") ?? "");
  const patch: Record<string, unknown> = { open: form.get("open") === "on", outsideSearch: form.get("outsideSearch") === "on" };
  const q = String(form.get("questions") ?? "").trim();
  const k = String(form.get("keywords") ?? "").trim();
  if (q) patch.questions = JSON.parse(q);
  if (k) patch.keywords = k.split(",").map((s) => s.trim()).filter(Boolean);
  await saveArea(getDb(), { type: "user", id: user.id }, slug, patch);
  revalidatePath("/cockpit/exchange");
}

/** Both said yes but no room could open: the team introduced them (how, in the note). */
export async function introducedForm(form: FormData) {
  const user = await requireAdmin();
  await markIntroduced(getDb(), { type: "user", id: user.id }, String(form.get("id") ?? ""), String(form.get("note") ?? ""));
  revalidatePath("/cockpit/exchange");
}
