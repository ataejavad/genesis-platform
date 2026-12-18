import { eq } from "drizzle-orm";
import { strToU8 } from "fflate";
import { createDb } from "../src/db";
import { organizations, partners, trustChecks } from "../src/db/schema";
import { refreshProfile, reviewDocument, submitDocument } from "../src/server/trust";

// Trust hub for the demo logins (once): the demo supplier is a verified company (VAT, register, insurance), the demo
// customer has its VAT confirmed and an insurance certificate waiting for our team. No outside service is called.
const db = createDb(process.env.DATABASE_URL!, 1);
const actor = { type: "system", id: "demo" } as const;
const DAY = 864e5;
const now = new Date();
const [org] = await db.select({ id: organizations.id }).from(organizations).where(eq(organizations.name, "Rossi Impianti Srl (demo)"));
const [partner] = await db.select({ id: partners.id }).from(partners).where(eq(partners.email, "partner@local.test"));
const [have] = await db.select({ id: trustChecks.id }).from(trustChecks).limit(1);
if (!org || have) {
  console.log(org ? "demo trust checks exist" : "no demo customer");
} else {
  const ok = (v: Record<string, unknown>) => ({ status: "ok", checkedAt: now, expiresAt: new Date(now.getTime() + 365 * DAY), createdBy: "system:demo", ...v });
  await db.insert(trustChecks).values([
    ok({ orgId: org.id, kind: "vat", source: "vies", ref: "IT01234567890", checkedBy: "vies", evidence: { name: "ROSSI IMPIANTI SRL", country: "IT" } }),
    ...(partner
      ? [
          ok({ partnerId: partner.id, kind: "vat", source: "vies", ref: "IT09876543210", checkedBy: "vies", evidence: { name: "DEMO PARTNER", country: "IT" } }),
          ok({ partnerId: partner.id, kind: "register", source: "gleif", ref: "5493001KJTIIGC8Y1R12", checkedBy: "gleif", evidence: { legalName: "DEMO PARTNER S.R.L.", country: "IT", entityStatus: "ACTIVE", registrationStatus: "ISSUED" } }),
        ]
      : []),
  ] as (typeof trustChecks.$inferInsert)[]);
  if (partner) {
    const d = await submitDocument(db, actor, { partnerId: partner.id }, "insurance", { name: "polizza-rc.pdf", type: "application/pdf", bytes: strToU8("%PDF-1.4 demo insurance certificate") });
    await reviewDocument(db, { type: "user", id: "demo" }, d.id, { ok: true, expiresAt: new Date(now.getTime() + 300 * DAY) });
  }
  await submitDocument(db, actor, { orgId: org.id }, "insurance", { name: "assicurazione-rc.pdf", type: "application/pdf", bytes: strToU8("%PDF-1.4 demo insurance certificate") });
  await db.transaction((tx) => refreshProfile(tx, actor, { orgId: org.id }, now));
  console.log("demo trust checks created");
}
await db.$client.end();
