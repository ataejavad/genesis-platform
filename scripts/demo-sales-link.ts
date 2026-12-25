import { and, eq } from "drizzle-orm";
import { createDb } from "@/db";
import { contracts, partners } from "@/db/schema";
import { confirmSignCode, requestSignCode } from "@/server/contracts";
import { addOffering, confirmOffering, decideWhiteLabel } from "@/server/offerings";
import { seedDelivery } from "@/server/projects";
import { ensureLink } from "@/server/sales-links";

/*
 * Demo for supplier sales links (2026-12-25): the demo partner (npm run demo:partner) signs its framework agreement,
 * gets two listed packages and its own link /l/<slug>. Local only; the demo flag keeps it out of KPIs.
 */
const db = createDb(process.env.DATABASE_URL!, 2);
const sys = { type: "system", id: "demo" } as const;

async function main() {
  await seedDelivery(db);
  const [p] = await db.select().from(partners).where(eq(partners.email, "partner@local.test"));
  if (!p?.orgId) throw new Error("run npm run demo:partner first");
  const [c] = await db.select().from(contracts).where(and(eq(contracts.partnerId, p.id), eq(contracts.status, "sent")));
  if (c) {
    const signer = { email: p.email, name: p.name, locale: p.locale };
    for (const step of ["sign", "clauses"] as const) {
      await requestSignCode(db, c.id, step, signer, new Date(), () => "123456");
      await confirmSignCode(db, c.id, step, { code: "123456", answers: { ownHours: true, otherClients: true, ownTools: true } }, { signer, ip: "127.0.0.1", ua: "demo" });
    }
  }
  for (const card of [
    { title: "Website redesign", includes: ["Audit of the current site", "New design, up to 5 pages", "Contact form to your email"], outcome: "A modern website that brings quote requests", forWhom: "Small companies", priceModel: "fixed" as const, priceEur: 600, deliveryDays: 10 },
    { title: "Website care", includes: ["Monthly updates", "Daily backups", "Small text changes"], outcome: "Your site stays safe and current without you thinking about it", priceModel: "monthly" as const, priceEur: 150, deliveryDays: 3 },
  ]) {
    const o = await addOffering(db, sys, p.orgId, "en", card);
    const { item } = await confirmOffering(db, sys, p.orgId, o.id);
    if (item) await decideWhiteLabel(db, sys, item.id, { decision: "live", industries: [] }, { translate: false }).catch((e) => console.log("not listed:", e.message));
  }
  const link = await ensureLink(db, sys, p.id);
  console.log(`sales link: /l/${link.slug}`);
  await db.$client.end();
}

main().catch((e) => { console.error(e); process.exit(1); });
