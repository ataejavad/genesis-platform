"use server";

import { revalidatePath } from "next/cache";
import { getDb } from "@/db";
import { requireAdmin } from "@/lib/auth";
import { AppError } from "@/server/errors";
import { answerInvestor, closeInvestor, forgetInvestor } from "@/server/investors";

// Investors (phase A): Javad answers personally, notes what was said, and closes the entry.
async function run(fn: (actor: { type: "user"; id: string }) => Promise<unknown>) {
  const user = await requireAdmin();
  try {
    await fn({ type: "user", id: user.id });
  } catch (err) {
    if (!(err instanceof AppError)) throw err;
  }
  revalidatePath("/cockpit/investors");
}

const str = (f: FormData, k: string) => String(f.get(k) ?? "").trim();

export async function answered(f: FormData) {
  await run((a) => answerInvestor(getDb(), a, str(f, "id"), str(f, "note") || null));
}

export async function close(f: FormData) {
  await run((a) => closeInvestor(getDb(), a, str(f, "id")));
}

export async function forget(f: FormData) {
  await run((a) => forgetInvestor(getDb(), a, str(f, "id")));
}
