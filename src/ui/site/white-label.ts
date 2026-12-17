import { getDb } from "@/db";
import { liveOf } from "@/lib/catalog";
import { getCatalog } from "@/server/catalog";
import { asProduct, liveWhiteLabel } from "@/server/offerings";

/*
 * Suppliers' packages we publish under our own name (white-label, 2026-12-17), in the shape of the catalogue products
 * the site already shows. Read per request; a site without a database (static build) simply shows none.
 */
export async function whiteLabelProducts() {
  try {
    const db = getDb();
    const [items, cat] = await Promise.all([liveWhiteLabel(db), getCatalog()]);
    const live = liveOf(cat).map((i) => i.slug);
    return items.map((it) => asProduct(it, live));
  } catch {
    return [];
  }
}

export type WhiteLabelProduct = Awaited<ReturnType<typeof whiteLabelProducts>>[number];
