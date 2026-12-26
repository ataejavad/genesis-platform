"use server";

import { getDb } from "@/db";
import { requirePartner } from "@/lib/partner-auth";
import { AppError } from "@/server/errors";
import { rateCustomer } from "@/server/order-loop";

export async function rateCustomerAction(projectId: string, stars: number, note: string) {
  const { user, partner } = await requirePartner();
  try {
    await rateCustomer(getDb(), { type: "user", id: user.id }, partner.id, projectId, { stars, note });
    return { ok: true as const };
  } catch (err) {
    if (err instanceof AppError) return { ok: false as const, error: err.message };
    throw err;
  }
}
