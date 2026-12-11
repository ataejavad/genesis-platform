"use server";

import { revalidatePath } from "next/cache";
import { getDb } from "@/db";
import { requireAdmin } from "@/lib/auth";
import { decideListing, markForwarded } from "@/server/marketplace";

// Cockpit › Persona Marketplace: publish or hide a listing; mark a request as passed on.
export async function decide(f: FormData) {
  const user = await requireAdmin();
  const status = String(f.get("status") ?? "");
  if (status !== "live" && status !== "hidden") return;
  await decideListing(getDb(), { type: "user", id: user.id }, String(f.get("id") ?? ""), status);
  revalidatePath("/cockpit/marketplace");
}

export async function forwarded(f: FormData) {
  const user = await requireAdmin();
  const status = String(f.get("status") ?? "forwarded") === "closed" ? "closed" : "forwarded";
  await markForwarded(getDb(), { type: "user", id: user.id }, String(f.get("id") ?? ""), status);
  revalidatePath("/cockpit/marketplace");
}
