"use server";

import { revalidatePath } from "next/cache";
import { getDb } from "@/db";
import { requireAdmin } from "@/lib/auth";
import { AppError } from "@/server/errors";
import { answerCustomRequest, closeCustomRequest, markProductized } from "@/server/custom-requests";

// Dedicated solution requests: Javad answers (diagnosis / listed solution / decline), closes, and turns patterns into products.
async function run(fn: (actor: { type: "user"; id: string }) => Promise<unknown>) {
  const user = await requireAdmin();
  try {
    await fn({ type: "user", id: user.id });
  } catch (err) {
    if (!(err instanceof AppError)) throw err;
  }
  revalidatePath("/cockpit/custom");
}

const str = (f: FormData, k: string) => String(f.get(k) ?? "").trim();

export async function answer(f: FormData) {
  const decision = str(f, "decision");
  const note = str(f, "note") || undefined;
  const body = decision === "diagnosis" ? { decision, priceEur: str(f, "price"), note } : decision === "matched" ? { decision, slug: str(f, "slug"), note } : { decision: "declined", note };
  await run((a) => answerCustomRequest(getDb(), a, str(f, "id"), body));
}

export async function close(f: FormData) {
  await run((a) => closeCustomRequest(getDb(), a, str(f, "id"), str(f, "outcome") === "won" ? "won" : "closed"));
}

export async function productized(f: FormData) {
  await run((a) => markProductized(getDb(), a, str(f, "pattern"), str(f, "slug") || null));
}
