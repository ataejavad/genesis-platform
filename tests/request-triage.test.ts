import { eq } from "drizzle-orm";
import { afterEach, describe, expect, it } from "vitest";
import { agentRuns, auditLog, customerRequests, orders } from "@/db/schema";
import { setLlmForTests } from "@/providers/llm";
import { createCustomer, createRequest } from "@/server/portal";
import { seedDelivery } from "@/server/projects";
import { triageRequest } from "@/server/request-triage";
import { dispatchBatch } from "@/worker/dispatch";
import { useTestDb } from "./helpers";

const db = useTestDb();
const sys = { type: "system", id: "test" } as const;
const customer = async () => (await db.transaction((tx) => createCustomer(tx, sys, { name: "Gialli Srl", country: "IT", industry: "installers", locale: "it", email: "g@gialli.test", contactName: "Gino" }))).org;
const fake = (reply: string, resolved: boolean) =>
  setLlmForTests({ provider: "fake", model: "fake", webSearch: false, complete: async () => ({ text: JSON.stringify({ reply, resolved }), stop: "end", usage: { input: 10, output: 10, searches: 0 }, model: "fake" }) });

afterEach(() => setLlmForTests(null));

describe("customer requests without waiting for Javad (process map request.in, brief.quote)", () => {
  it("a catalogue match is priced at once when the request arrives; Javad gets only the rest", async () => {
    await seedDelivery(db);
    const org = await customer();
    const match = await createRequest(db, sys, org.id, null, "solution", "perdiamo troppe chiamate quando siamo in cantiere");
    const custom = await createRequest(db, sys, org.id, null, "solution", "il magazzino non torna mai");
    while (await dispatchBatch(db, { adminChat: null }));
    const [a] = await db.select().from(customerRequests).where(eq(customerRequests.id, match.id));
    expect(a).toMatchObject({ status: "done" });
    expect(a.reply).toContain("490");
    expect(await db.select().from(orders).where(eq(orders.orgId, org.id))).toMatchObject([{ packageSlug: "phone-agent", source: "request" }]);
    expect((await db.select().from(customerRequests).where(eq(customerRequests.id, custom.id)))[0].status).toBe("open");
    expect(await triageRequest(db, custom.id)).toMatchObject({ outcome: "javad", why: "outside the catalogue: custom price" });
  });

  it("the advisor answers what the customer's facts answer, hands the rest to Javad, and never data deletion", async () => {
    const org = await customer();
    const status = await createRequest(db, sys, org.id, null, "support", "a che punto siamo?");
    expect(await triageRequest(db, status.id, { model: false })).toMatchObject({ outcome: "javad" }); // free model: no customer data
    fake("Tutto procede: nessuna approvazione vi aspetta.", true);
    expect(await triageRequest(db, status.id, { model: true })).toEqual({ outcome: "answered" });
    expect((await db.select().from(customerRequests).where(eq(customerRequests.id, status.id)))[0]).toMatchObject({ status: "done", reply: "Tutto procede: nessuna approvazione vi aspetta." });
    expect((await db.select().from(agentRuns))[0]).toMatchObject({ agent: "portal-advisor", action: "request" });

    const broken = await createRequest(db, sys, org.id, null, "support", "il centralino non risponde più");
    fake("Phone line broken: partner must fix it today.", false);
    expect(await triageRequest(db, broken.id, { model: true })).toMatchObject({ outcome: "javad", why: "Phone line broken: partner must fix it today." });
    expect((await db.select().from(customerRequests).where(eq(customerRequests.id, broken.id)))[0].status).toBe("open");
    expect((await db.select().from(auditLog).where(eq(auditLog.action, "customer_request.escalated")))).toHaveLength(1);

    const erase = await createRequest(db, sys, org.id, null, "data_delete", "cancellate i nostri dati");
    fake("ok", true);
    expect(await triageRequest(db, erase.id, { model: true })).toMatchObject({ outcome: "javad" });
  });
});
