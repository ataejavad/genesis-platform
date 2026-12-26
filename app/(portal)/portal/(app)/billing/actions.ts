"use server";

import { revalidatePath } from "next/cache";
import { getDb } from "@/db";
import { requireCustomer } from "@/lib/portal-auth";
import { removeMethod } from "@/server/payments";

// The customer removes a saved card: no more automatic charges; next requests come with a pay link.
export async function removeCard(f: FormData) {
  const { org, user, viewingAs } = await requireCustomer();
  if (viewingAs) return; // an admin looking at the customer's area changes nothing for them
  await removeMethod(getDb(), { type: "user", id: user.id }, org.id, String(f.get("id") ?? ""));
  revalidatePath("/portal/billing");
}
