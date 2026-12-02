import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { touches } from "@/db/schema";
import { AUTO, approvalTrack, autoApprove, sampled } from "@/server/auto-approve";
import { addProspect } from "@/server/crm";
import { approveSequence, editTouch, rejectSequence } from "@/server/outreach";
import { useTestDb } from "./helpers";

const db = useTestDb();
const javad = { type: "user", id: "javad" } as const;
const finder = { type: "system", id: "test" } as const;
const env = { appUrl: "https://lp.test", sender: "Javad", brand: "LP" };
const now = new Date("2026-12-02T09:00:00Z");
let n = 0;
const company = () => {
  n++;
  return { name: `Officina ${n} Srl`, website: `https://officina${n}.it`, industry: "metal", country: "it", source: "maps", contacts: [{ name: "Marco", email: `info@officina${n}.it`, source: "apollo" }] };
};
const add = async () => (await addProspect(db, finder, company(), env, now)).id!;
const status = async (id: string) => [...new Set((await db.select().from(touches).where(eq(touches.prospectId, id))).filter((t) => t.channel === "email").map((t) => t.status))];

describe("auto-approval of outreach (process map outbound.approve)", () => {
  it("earns trust after 20 clean approvals, keeps 1 in 10 for Javad, and a rejection resets it", async () => {
    for (let i = 0; i < AUTO.streak; i++) await approveSequence(db, javad, await add(), now);
    expect(await approvalTrack(db, "cold")).toMatchObject({ streak: AUTO.streak, ready: true });

    const fresh = await Promise.all(Array.from({ length: 12 }, add));
    const r = await autoApprove(db, now);
    const kept = fresh.filter(sampled);
    expect(r).toMatchObject({ approved: fresh.length - kept.length, toJavad: kept.length });
    for (const id of fresh) expect(await status(id)).toEqual([sampled(id) ? "draft" : "approved"]);
    const auto = (await db.select().from(touches).where(eq(touches.approvedBy, "system:auto-approve"))).length;
    expect(auto).toBeGreaterThan(0);

    // a draft with a line written by an agent always waits for Javad
    const researched = await add();
    await db.update(touches).set({ agentLine: true }).where(eq(touches.prospectId, researched));
    await autoApprove(db, now);
    expect(await status(researched)).toEqual(["draft"]);

    // one rejection by Javad stops the rule until the next 20
    await rejectSequence(db, javad, researched, "tone");
    expect(await approvalTrack(db, "cold")).toMatchObject({ streak: 0, ready: false });
    const after = await add();
    await autoApprove(db, now);
    expect(await status(after)).toEqual(["draft"]);
  });

  it("too many edited approvals keep it off", async () => {
    for (let i = 0; i < AUTO.streak; i++) {
      const id = await add();
      if (i < 2) {
        const [t] = await db.select().from(touches).where(eq(touches.prospectId, id));
        await editTouch(db, javad, t.id, { body: "A shorter, warmer first line for this company." });
      }
      await approveSequence(db, javad, id, now);
    }
    expect(await approvalTrack(db, "cold")).toMatchObject({ streak: AUTO.streak, edited: 2, ready: false });
  });
});
