import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { events, jobOffers, jobs, payouts, socialStats } from "@/db/schema";
import { buildBrief } from "@/server/daily-report";
import { opsWatch } from "@/server/ops-watch";
import { addDocument, applyPartner, checkDocument, decideApplication, offersFor, respondOffer } from "@/server/partners";
import { createOrder, seedDelivery } from "@/server/projects";
import { signPartner, startOrder, useTestDb } from "./helpers";

const db = useTestDb();
const javad = { type: "user", id: "javad" } as const;
const sys = { type: "system", id: "test" } as const;
const HOUR = 36e5;

async function partner(name: string, email: string) {
  const a = await applyPartner(db, { kind: "person", name, email, country: "IT", languages: ["it", "en"], skills: ["automation", "crm", "ai-setup"], consent: true });
  await decideApplication(db, javad, a.id, true, "a-long-test-password");
  await signPartner(db, a.id);
  await checkDocument(db, javad, (await addDocument(db, javad, a.id, "dpa", "https://example.com/dpa.pdf")).id, true);
  return a.id;
}

async function project() {
  await seedDelivery(db);
  const o = await createOrder(db, sys, { packageSlug: "followup-agent", source: "portal", company: "Rossi Srl", email: "rossi@example.com", country: "IT", industry: "installers", locale: "it" });
  return (await startOrder(db, javad, o.id)).projectId;
}

const digests = async () => (await db.select().from(events).where(eq(events.type, "ops.flagged"))).map((e) => e.payload.items as { kind: string; key: string }[]);

describe("ops watchdog", () => {
  it("flags project tasks no partner can take, once a day, and offers them when a partner joins", async () => {
    const projectId = await project();
    const r1 = await opsWatch(db);
    expect(r1.counts.no_match).toBeGreaterThan(0);
    await opsWatch(db);
    expect((await digests()).length).toBe(1); // not repeated within the day
    const anna = await partner("Anna", "anna@x.test");
    const r2 = await opsWatch(db);
    expect(r2.reoffered).toBeGreaterThan(0);
    expect((await offersFor(db, anna)).length).toBeGreaterThan(0);
    const open = await db.select().from(jobs).where(eq(jobs.projectId, projectId));
    expect(open.every((j) => j.status === "offered")).toBe(true);
  });

  it("re-offers a declined job and expires offers nobody answered", async () => {
    const anna = await partner("Anna", "anna@x.test");
    await project();
    const [first] = await offersFor(db, anna);
    await respondOffer(db, sys, anna, first.offer.id, false);
    const bruno = await partner("Bruno", "bruno@x.test");
    await opsWatch(db);
    expect((await offersFor(db, bruno)).map((o) => o.job.id)).toContain(first.job.id);
    // two days later nobody answered: Bruno's offers expire, nobody else matches, the job is flagged
    await opsWatch(db, new Date(Date.now() + 49 * HOUR));
    const expired = await db.select().from(jobOffers).where(eq(jobOffers.partnerId, bruno));
    expect(expired.every((o) => o.status === "expired")).toBe(true);
    expect((await digests()).flat().some((i) => i.key === `no_match:${first.job.id}`)).toBe(true);
  });

  it("warns about payouts due and overdue", async () => {
    const anna = await partner("Anna", "anna@x.test");
    await db.insert(payouts).values({ partnerId: anna, amountEur: 300, dueAt: new Date(Date.now() - HOUR) });
    const r = await opsWatch(db);
    expect(r.counts.payout).toBe(1);
  });

  it("leaves demo and test data out of alerts and the daily brief, and says what to do", async () => {
    await seedDelivery(db);
    const base = { packageSlug: "phone-agent", source: "market", country: "IT", industry: "glass", locale: "it" } as const;
    const demo = await createOrder(db, sys, { ...base, company: "Bianchi Serramenti (demo)", email: "bianchi@example.com" });
    const qa = await createOrder(db, sys, { ...base, company: "QA Test Impianti", email: "qa@x.test" });
    const real = await createOrder(db, sys, { ...base, company: "Verdi Srl", email: "verdi@x.test" });
    expect([demo.demo, qa.demo, real.demo]).toEqual([true, true, false]);
    const r = await opsWatch(db, new Date(Date.now() + 25 * HOUR));
    const orders = r.items.filter((i) => i.kind === "order");
    expect(orders.map((i) => i.key)).toEqual([`order:${real.id}`]);
    expect(orders[0].text).toContain("To do:");
    const brief = await buildBrief(db, new Date(Date.now() + 25 * HOUR));
    expect(brief.decisions.find((d) => d.text.includes("send the contract"))?.text).toMatch(/^1 order/);
  });

  it("asks for last week's LinkedIn numbers, but never for weeks before the first recorded week", async () => {
    const reach = async (now: Date) => (await opsWatch(db, now)).items.filter((i) => i.key.startsWith("media_reach:")).map((i) => i.key);
    await db.delete(socialStats); // migration 0024 seeds the first real week
    expect(await reach(new Date("2026-11-28T10:00:00Z"))).toEqual([]); // nothing recorded yet: no page, nothing to ask
    await db.insert(socialStats).values({ week: "2026-11-23", account: "linkedin-page", impressions: 75 });
    expect(await reach(new Date("2026-11-28T10:00:00Z"))).toEqual([]); // week of 16 Nov is before the page existed
    expect(await reach(new Date("2026-11-30T10:00:00Z"))).toEqual([]); // Monday: the day to record, no reminder yet
    expect(await reach(new Date("2026-12-01T10:00:00Z"))).toEqual([]); // week of 23 Nov is recorded
    expect(await reach(new Date("2026-12-08T10:00:00Z"))).toEqual(["media_reach:2026-11-30"]);
  }, 20_000); // five full watchdog runs: on a busy CI runner this passed 5 s twice (2026-12-31)
});
