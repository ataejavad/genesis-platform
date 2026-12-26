"use server";

import { redirect } from "next/navigation";
import { getDb } from "@/db";
import { answerSatisfaction } from "@/server/aftercare";

/** Saves the 30-day answer (score + optional line) and shows the thank-you state. */
export async function sendFeedback(f: FormData): Promise<void> {
  const id = String(f.get("id") ?? "");
  const t = String(f.get("t") ?? "");
  const score = String(f.get("score") ?? "");
  await answerSatisfaction(getDb(), id, t, { score, note: String(f.get("note") ?? "") });
  redirect(`/feedback/${id}?t=${encodeURIComponent(t)}&done=${encodeURIComponent(score)}`);
}
