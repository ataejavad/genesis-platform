"use server";

import { revalidatePath } from "next/cache";
import { getDb } from "@/db";
import { requireAdmin } from "@/lib/auth";
import { AppError } from "@/server/errors";
import { savePlatform } from "@/server/sharing";

type Result = { ok: boolean; text: string } | null;

const read = (f: FormData) => ({
  name: String(f.get("name") ?? ""),
  kind: String(f.get("kind") ?? "other"),
  country: String(f.get("country") ?? ""),
  website: String(f.get("website") ?? ""),
  fields: f.getAll("fields").map(String),
  docs: f.getAll("docs").map(String),
  areas: f.getAll("areas").map(String),
  note: String(f.get("note") ?? ""),
  status: String(f.get("status") ?? "listed"),
});

/** Javad adds or edits a provider every company can pick, with what it usually needs (pre-ticked for the company). */
export async function saveProvider(_prev: Result, form: FormData): Promise<Result> {
  const user = await requireAdmin();
  const id = String(form.get("id") ?? "") || null;
  try {
    await savePlatform(getDb(), { type: "user", id: user.id }, id, read(form));
  } catch (err) {
    if (err instanceof AppError) return { ok: false, text: err.message };
    throw err;
  }
  revalidatePath("/cockpit/sharing");
  return { ok: true, text: id ? "Saved." : "Added: every company can now pick it." };
}
