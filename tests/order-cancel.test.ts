import { and, eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { contracts, events, invoices, jobOffers, jobs, notifications, orders, projects } from "@/db/schema";
import { bankTransfer, withOnline } from "@/providers/payments";
import { mockOnline } from "@/providers/payments/mock-online";
import { sendContract, startWithoutContract } from "@/server/contracts";
import { dunning } from "@/server/finance";
import { notifyEvent } from "@/server/notify";
import { cancelOption, cancelOrder, cancelProject, contractWatch, decideCancel, depositWatch, markRefunded, refundsDue } from "@/server/order-cancel";
import { opsWatch } from "@/server/ops-watch";
import { addDocument, applyPartner, checkDocument, decideApplication, deliver, offersFor, respondOffer } from "@/server/partners";
import { createOrder, humanReview, seedDelivery } from "@/server/projects";
import { signPartner, startOrder, useTestDb } from "./helpers";

const db = useTestDb();
const javad = { type: "user", id: "javad" } as const;
const sys = { type: "system", id: "test" } as const;
const DAY = 864e5;
const online = withOnline("mock-online", mockOnline);

async function partner(email: string) {
  const a = await applyPartner(db, { kind: "person", name: "Anna Neri", email, country: "IT", languages: ["it", "en"], skills: ["automation", "crm", "ai-setup"], consent: true });
  await decideApplication(db, javad, a.id, true, "a-long-test-password");
  await signPartner(db, a.id);
  await checkDocument(db, javad, (await addDocument(db, javad, a.id, "dpa", "https://example.com/dpa.pdf")).id, true);
  return a.id;
}

const order = async (email = "verdi@example.com") => {
  await seedDelivery(db);
  return createOrder(db, sys, { packageSlug: "lead-crm", source: "market", company: "Verdi Snc", email, country: "IT", industry: "installers" });
};
const notify = async (type: string) => {
  for (const e of await db.select().from(events).where(eq(events.type, type))) await notifyEvent(db, e);
};

describe("order loop B: unsigned and unpaid orders", () => {
  it("reminds an unsigned contract on day 2 and 5 and closes the order on day 14", async () => {
    const o = await order();
    const { contract } = await sendContract(db, javad, o.id);
    const at = (d: number) => new Date(contract.createdAt.getTime() + d * DAY + 36e5);
    expect(await contractWatch(db, at(1))).toEqual({ reminded: 0, expired: 0 });
    expect(await contractWatch(db, at(2))).toEqual({ reminded: 1, expired: 0 });
    expect(await contractWatch(db, at(3))).toEqual({ reminded: 0, expired: 0 });
    expect(await contractWatch(db, at(5))).toEqual({ reminded: 1, expired: 0 });
    await notify("order.contract_reminded");
    expect((await db.select().from(notifications).where(eq(notifications.template, "contractReminder"))).length).toBeGreaterThanOrEqual(2);
    expect(await contractWatch(db, at(14))).toEqual({ reminded: 0, expired: 1 });
    const [after] = await db.select().from(orders).where(eq(orders.id, o.id));
    expect(after).toMatchObject({ status: "rejected", lostReason: "no_answer" });
    const [c] = await db.select().from(contracts).where(eq(contracts.id, contract.id));
    expect(c.status).toBe("cancelled");
    await notify("order.expired");
    const [mail] = await db.select().from(notifications).where(eq(notifications.template, "orderExpired"));
    expect(mail.body).toContain("14");
  });

  it("closes an unpaid direct purchase on day 14 and keeps dunning before interest; a signed contract goes to Javad", async () => {
    const o = await order();
    await db.update(orders).set({ terms: { version: "t", text: "terms", at: new Date().toISOString() } }).where(eq(orders.id, o.id));
    await startWithoutContract(db, javad, o.id, "person");
    const [dep] = await db.select().from(invoices).where(and(eq(invoices.orderId, o.id), eq(invoices.kind, "deposit")));
    expect(dep.status).toBe("requested");
    await dunning(db, new Date(dep.dueAt.getTime() + 10 * DAY));
    const [lvl] = await db.select().from(invoices).where(eq(invoices.id, dep.id));
    expect(lvl.reminderLevel).toBe(2);
    expect(await depositWatch(db, new Date(dep.createdAt.getTime() + 13 * DAY))).toEqual({ expired: 0, stalled: 0 });
    expect(await depositWatch(db, new Date(dep.createdAt.getTime() + 14 * DAY + 1000))).toEqual({ expired: 1, stalled: 0 });
    const [closed] = await db.select().from(invoices).where(eq(invoices.id, dep.id));
    expect(closed.status).toBe("cancelled");

    // a signed contract with an unpaid deposit: Javad hears it once, the order stays open
    const o2 = await order("rossi@example.com");
    await db.update(orders).set({ status: "signed", noContract: null }).where(eq(orders.id, o2.id));
    await db.insert(invoices).values({ orgId: (await db.select().from(orders).where(eq(orders.id, o2.id)))[0].orgId!, kind: "deposit", orderId: o2.id, title: "Deposit", netEur: 100, vatRate: 22, vatEur: 22, totalEur: 122, reference: "LP-TEST-STALL", dueAt: new Date() });
    const later = new Date(Date.now() + 15 * DAY);
    expect(await depositWatch(db, later)).toEqual({ expired: 0, stalled: 1 });
    expect(await depositWatch(db, later)).toEqual({ expired: 0, stalled: 0 });
  });
});

describe("order loop B: cancelling", () => {
  it("cancels an unpaid order for free and keeps the reason", async () => {
    const o = await order();
    await sendContract(db, javad, o.id);
    const [row] = await db.select().from(orders).where(eq(orders.id, o.id));
    await expect(cancelOrder(db, sys, "00000000-0000-0000-0000-000000000000", o.id, { reason: "price" })).rejects.toThrow();
    await cancelOrder(db, sys, row.orgId!, o.id, { reason: "price", note: "found cheaper" });
    const [after] = await db.select().from(orders).where(eq(orders.id, o.id));
    expect(after).toMatchObject({ status: "rejected", lostReason: "price" });
    await notify("order.cancelled");
    expect((await db.select().from(notifications).where(eq(notifications.template, "orderCancelled"))).length).toBeGreaterThan(0);
  });

  it("refunds in full within 24 hours of paying (online at once, bank transfer for Javad) and withdraws the jobs", async () => {
    const pid = await partner("sara@example.com");
    const o = await order();
    const { projectId, depositId } = await startOrder(db, javad, o.id);
    const [p] = await db.select().from(projects).where(eq(projects.id, projectId));
    // paid online: the deposit carries the payment company's reference
    await db.update(invoices).set({ payProvider: "mock-online", payRef: "pi_123", paidVia: "online" }).where(eq(invoices.id, depositId!));
    const [dep] = await db.select().from(invoices).where(eq(invoices.id, depositId!));
    const opt = await cancelOption(db, projectId, new Date(dep.paidAt!.getTime() + 36e5));
    expect(opt).toMatchObject({ kind: "refund", refundEur: dep.totalEur });
    expect((await cancelOption(db, projectId, new Date(dep.paidAt!.getTime() + 25 * 36e5))).kind).toBe("request");

    expect((await offersFor(db, pid)).length).toBeGreaterThan(0);
    const r = await cancelProject(db, sys, p.orgId!, projectId, { reason: "timing" }, online, new Date(dep.paidAt!.getTime() + 36e5));
    expect(r).toMatchObject({ done: "cancelled", refundEur: dep.totalEur });
    const [after] = await db.select().from(projects).where(eq(projects.id, projectId));
    expect(after).toMatchObject({ status: "cancelled", cancelReason: "timing" });
    const [back] = await db.select().from(invoices).where(eq(invoices.id, depositId!));
    expect(back).toMatchObject({ refundStatus: "succeeded", refundRef: "mock_re_pi_123" });
    expect((await db.select().from(jobs).where(eq(jobs.projectId, projectId))).every((j) => j.status === "cancelled" || j.status === "accepted" || j.status === "paid")).toBe(true);
    expect((await db.select().from(jobOffers).where(eq(jobOffers.partnerId, pid))).every((x) => x.status !== "offered")).toBe(true);
    await notify("project.cancelled");
    const mails = await db.select().from(notifications).where(eq(notifications.template, "orderCancelled"));
    expect(mails.some((m) => m.body.includes("payment method") || m.body.includes("metodo di pagamento"))).toBe(true);
    expect((await db.select().from(notifications).where(eq(notifications.template, "jobCancelled"))).length).toBeGreaterThan(0);
    await expect(cancelProject(db, sys, p.orgId!, projectId, { reason: "timing" }, online)).rejects.toThrow(/no longer/);
  });

  it("puts a bank refund in Finance until Javad marks it sent, and ops-watch flags it after 3 days", async () => {
    const o = await order();
    const { projectId, depositId } = await startOrder(db, javad, o.id);
    const [p] = await db.select().from(projects).where(eq(projects.id, projectId));
    const [dep] = await db.select().from(invoices).where(eq(invoices.id, depositId!));
    await cancelProject(db, sys, p.orgId!, projectId, { reason: "fit" }, bankTransfer, new Date(dep.paidAt!.getTime() + 36e5));
    const due = await refundsDue(db);
    expect(due.map((d) => d.id)).toEqual([depositId]);
    // the customer is real here (not demo) only if the org is; flag check uses the cancel time
    const { items } = await opsWatch(db, new Date(Date.now() + 4 * DAY));
    expect(items.some((i) => i.key === `refund:${depositId}`)).toBe(true);
    await markRefunded(db, javad, depositId!);
    expect(await refundsDue(db)).toEqual([]);
    await expect(markRefunded(db, javad, depositId!)).rejects.toThrow(/no refund/);
  });

  it("after delivery a cancel becomes a request that Javad answers: keep going, or stop with the refund he picks", async () => {
    const pid = await partner("sara@example.com");
    const o = await order();
    const { projectId } = await startOrder(db, javad, o.id);
    const [p] = await db.select().from(projects).where(eq(projects.id, projectId));
    for (const { offer } of await offersFor(db, pid)) await respondOffer(db, sys, pid, offer.id, true);
    const [j] = await db.select().from(jobs).where(eq(jobs.projectId, projectId));
    const d = await deliver(db, sys, pid, j.id, { link: "https://example.com/x", note: "done", selfCheck: j.checklist.map(() => true) });
    await humanReview(db, javad, d.id, j.checklist.map((_, idx) => ({ idx, result: "pass" as const })), 4, "ok");

    const r = await cancelProject(db, sys, p.orgId!, projectId, { reason: "quality", note: "not what we hoped" }, bankTransfer);
    expect(r.done).toBe("requested");
    expect((await cancelOption(db, projectId)).requested).toBe(true);
    expect((await cancelProject(db, sys, p.orgId!, projectId, { reason: "quality" }, bankTransfer)).done).toBe("requested");
    expect((await db.select().from(events).where(eq(events.type, "order.cancel_requested"))).length).toBe(1);
    const { items } = await opsWatch(db, new Date(Date.now() + 2 * DAY));
    expect(items.some((i) => i.key === `cancel:${projectId}`)).toBe(true);

    await decideCancel(db, javad, projectId, { stop: false, note: "We fix it this week" }, bankTransfer);
    expect((await cancelOption(db, projectId)).requested).toBe(false);
    await notify("order.cancel_declined");
    const [declined] = await db.select().from(notifications).where(eq(notifications.template, "cancelDeclined"));
    expect(declined.body).toContain("We fix it this week");

    const paid = (await cancelOption(db, projectId)).refundEur;
    const stop = await decideCancel(db, javad, projectId, { stop: true, refundEur: 99999 }, bankTransfer);
    expect(stop).toMatchObject({ stopped: true, refundEur: paid });
    const [after] = await db.select().from(projects).where(eq(projects.id, projectId));
    expect(after.status).toBe("cancelled");
  });
});
