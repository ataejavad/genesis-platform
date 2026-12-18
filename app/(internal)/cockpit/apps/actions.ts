"use server";

import { revalidatePath } from "next/cache";
import { getDb } from "@/db";
import { requireAdmin } from "@/lib/auth";
import { type AppStatus, createApp, setAppStatus, updateApp } from "@/server/custom-apps";
import { AppError } from "@/server/errors";

type Result = { ok: boolean; text: string } | null;

const fields = (f: FormData) => Object.fromEntries(["audience", "orgId", "partnerId", "name", "summary", "icon", "kind", "open", "url", "access", "vendor", "adminUrl", "subscriptionId", "projectId"].map((k) => [k, String(f.get(k) ?? "")]));

/** Javad adds (or edits) an app for a customer or a supplier. */
export async function saveApp(_prev: Result, form: FormData): Promise<Result> {
  const user = await requireAdmin();
  const id = String(form.get("id") ?? "");
  try {
    if (id) await updateApp(getDb(), { type: "user", id: user.id }, id, fields(form));
    else await createApp(getDb(), { type: "user", id: user.id }, fields(form));
  } catch (err) {
    if (err instanceof AppError) return { ok: false, text: err.message };
    throw err;
  }
  revalidatePath("/cockpit/apps");
  return { ok: true, text: id ? "Saved. The customer sees the same app; only what is behind it changed." : "Added as \"being built\". Set it to testing or live when it is ready." };
}

export async function changeStatus(form: FormData) {
  const user = await requireAdmin();
  await setAppStatus(getDb(), { type: "user", id: user.id }, String(form.get("id")), String(form.get("status")) as AppStatus);
  revalidatePath("/cockpit/apps");
}
