"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getDb } from "@/db";
import { requireAdmin } from "@/lib/auth";
import { AppError } from "@/server/errors";
import { decideWhiteLabel, splitItems } from "@/server/offerings";
import { setLinkStatus } from "@/server/sales-links";

// Cockpit › Supplier packages: publish, reject or pause a supplier's white-label package, with our edits.
export async function decide(f: FormData): Promise<void> {
  const user = await requireAdmin();
  const num = (k: string) => (String(f.get(k) ?? "").trim() === "" ? undefined : Number(String(f.get(k)).replace(/[^\d]/g, "")));
  const list = (k: string) => String(f.get(k) ?? "").split(/[,\s]+/).map((x) => x.trim()).filter(Boolean);
  const id = String(f.get("id") ?? "");
  try {
    await decideWhiteLabel(getDb(), { type: "user", id: user.id }, id, {
      decision: String(f.get("decision") ?? ""),
      note: String(f.get("note") ?? "").trim() || null,
      name: String(f.get("name") ?? "").trim() || undefined,
      outcome: f.has("outcome") ? String(f.get("outcome") ?? "").trim() : undefined,
      includes: f.has("includes") ? splitItems(String(f.get("includes") ?? "")) : undefined,
      group: String(f.get("group") ?? "") || undefined,
      icon: String(f.get("icon") ?? "").trim() || undefined,
      priceEur: num("priceEur"),
      monthlyEur: num("monthlyEur"),
      deliveryDays: num("deliveryDays") || undefined,
      industries: f.has("industries") ? f.getAll("industries").map(String).filter(Boolean) : undefined,
      countries: f.has("countries") ? list("countries").map((c) => c.toUpperCase()).filter((c) => c.length === 2) : undefined,
    });
  } catch (err) {
    // the page shows why (brand still visible, no price …) from the query string
    if (err instanceof AppError) {
      redirect(`/cockpit/supplier-packages?error=${encodeURIComponent(err.message)}&item=${id}`);
    }
    throw err;
  }
  revalidatePath("/cockpit/supplier-packages");
}

/** Our team stops a supplier's sales link (with a note the supplier sees) or restarts it. */
export async function stopLink(f: FormData): Promise<void> {
  const user = await requireAdmin();
  const to = String(f.get("to") ?? "");
  if (to !== "stopped" && to !== "active") return;
  try {
    await setLinkStatus(getDb(), { type: "user", id: user.id }, String(f.get("id") ?? ""), to, "team", String(f.get("note") ?? "").trim() || null);
  } catch (err) {
    if (err instanceof AppError) redirect(`/cockpit/supplier-packages?error=${encodeURIComponent(err.message)}#links`);
    throw err;
  }
  revalidatePath("/cockpit/supplier-packages");
}
