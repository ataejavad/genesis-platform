"use server";

import { revalidatePath } from "next/cache";
import { getDb } from "@/db";
import { requireAdmin } from "@/lib/auth";
import { AppError } from "@/server/errors";
import { markFileSeen, partyFrom, sendFileTo } from "@/server/workspace";

type Result = { ok: boolean; text: string } | null;

/** Javad sends a file into a customer's or partner's chat workspace (they get an email with the link). */
export async function sendFile(_prev: Result, form: FormData): Promise<Result> {
  const user = await requireAdmin();
  const file = form.get("file");
  if (!(file instanceof File) || file.size === 0) return { ok: false, text: "Pick a file" };
  try {
    const party = partyFrom(String(form.get("to") ?? ""));
    await sendFileTo(getDb(), { type: "user", id: user.id }, party, { name: file.name, type: file.type, bytes: new Uint8Array(await file.arrayBuffer()) }, String(form.get("note") ?? "").trim() || null);
  } catch (err) {
    if (err instanceof AppError) return { ok: false, text: err.message };
    throw err;
  }
  revalidatePath("/cockpit/files");
  return { ok: true, text: "Sent: it is in their chat and they get an email." };
}

export async function seen(form: FormData) {
  const user = await requireAdmin();
  await markFileSeen(getDb(), { type: "user", id: user.id }, String(form.get("id")));
  revalidatePath("/cockpit/files");
}
