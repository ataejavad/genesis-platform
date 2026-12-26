import { describe, expect, it } from "vitest";
import { orders } from "@/db/schema";
import { applyPartner, createJob, decideApplication, offerJob } from "@/server/partners";
import { createOrder, ORDERS_PER_HOUR, publicOrderGuard, seedDelivery } from "@/server/projects";
import { filterMessage, nameParts } from "@/server/room-filter";
import { javad, signPartner, useTestDb } from "./helpers";

/*
 * Fixes from the end-to-end simulation of 2026-12-26 (5 customers, 3 suppliers, through the real screens):
 * demo partners got real customers' work, the public order door took duplicates and floods, and a supplier's
 * business name reached the customer in a white-label room.
 */
const db = useTestDb();
const market = { type: "system", id: "marketplace" } as const;

async function partner(name: string, email: string) {
  const a = await applyPartner(db, { kind: "person", name, email, country: "IT", languages: ["it", "en"], skills: ["automation", "crm"], links: ["https://example.com/cv"], consent: true });
  await decideApplication(db, javad, a.id, true, "a-long-test-password");
  await signPartner(db, a.id);
  return a.id;
}
const job = (over: Record<string, unknown> = {}) => createJob(db, javad, { title: "Connect web form to CRM", brief: "Every form lead lands in the CRM.", skills: ["automation", "crm"], language: "it", country: "IT", payEur: 300, dueAt: new Date(Date.now() + 5 * 864e5), checklist: ["Test lead arrives"], ...over });

describe("simulation fixes", () => {
  it("never offers a real customer's work to a demo partner", async () => {
    await partner("Giulia Bianchi (demo)", "partner@local.test");
    const real = await partner("Anna Neri", "anna@x.test");
    const j = await job();
    expect((await offerJob(db, javad, j.id)).map((p) => p.partnerId)).toEqual([real]);
  });

  it("gives a double order back and caps orders per IP and hour", async () => {
    await seedDelivery(db);
    const body = { packageSlug: "followup-agent", company: "Vetreria Verdi", email: "Anna@Verdi.test", country: "IT", termsAccepted: true as const };
    expect(await publicOrderGuard(db, body, "203.0.113.9")).toEqual({ duplicate: null });
    const first = await createOrder(db, market, { ...body, source: "market" }, { ip: "203.0.113.9" });
    expect(await publicOrderGuard(db, { ...body, email: "anna@verdi.test" }, "203.0.113.9")).toEqual({ duplicate: first.id });
    expect(await publicOrderGuard(db, { ...body, packageSlug: "phone-agent" }, "203.0.113.9")).toEqual({ duplicate: null });
    for (let i = 1; i < ORDERS_PER_HOUR; i++) await createOrder(db, market, { ...body, email: `b${i}@verdi.test`, source: "market" }, { ip: "203.0.113.9" });
    expect((await db.select().from(orders)).length).toBe(ORDERS_PER_HOUR);
    await expect(publicOrderGuard(db, { ...body, email: "new@verdi.test" }, "203.0.113.9")).rejects.toMatchObject({ status: 429 });
    expect(await publicOrderGuard(db, { ...body, email: "new@verdi.test" }, "198.51.100.7")).toEqual({ duplicate: null });
  });

  it("hides a supplier's surname and brand word, not everyday words", () => {
    expect(nameParts("Anna Neri", "Weber Digital GmbH")).toEqual(["Anna Neri", "Anna", "Neri", "Weber Digital GmbH", "Weber"]);
    const f = filterMessage("Sono di Neri Automazioni, il flusso digitale è pronto.", { hide: nameParts("Anna Neri"), labels: { contact: "[c]", name: "[n]" } });
    expect(f.shown).toBe("Sono di [n] Automazioni, il flusso digitale è pronto.");
  });
});
