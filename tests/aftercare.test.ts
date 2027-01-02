import { and, eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { events, notifications, satisfactionChecks } from "@/db/schema";
import { answerSatisfaction, askSatisfaction, inputsWatch, openSatisfaction, satisfactionToken, waitingOnCustomer } from "@/server/aftercare";
import { scoreCustomer } from "@/server/health";
import { emit } from "@/server/events";
import { notifyEvent } from "@/server/notify";
import { addSubscription, createCustomer } from "@/server/portal";
import { addInput, createProject, projectNeeds, seedDelivery } from "@/server/projects";
import { javad, useTestDb } from "./helpers";

/* Aftercare (2026-12-26): start email after payment, reminders while work waits on the customer, 30-day question. */
const db = useTestDb();
const DAY = 864e5;

async function customer() {
  const { org } = await createCustomer(db, javad, { name: "Vetreria Verdi", country: "IT", industry: "glass", locale: "it", email: "anna@verdi.test", contactName: "Anna" });
  return org;
}
const mails = (template: string) => db.select().from(notifications).where(eq(notifications.template, template as never));
const eventsOf = (type: string) => db.select().from(events).where(eq(events.type, type as never));

describe("aftercare", () => {
  it("sends the project start email with the due date and what we need", async () => {
    await seedDelivery(db);
    const org = await customer();
    const p = await createProject(db, javad, { orgId: org.id, packageSlug: "followup-agent" });
    const [created] = (await eventsOf("project.created")).filter((e) => e.subjectId === p.id);
    await notifyEvent(db, created);
    const [mail] = await mails("projectStarted");
    expect(mail.email).toBe("anna@verdi.test");
    expect(mail.subject).toContain("Pagamento ricevuto");
    expect(mail.body).toContain(p.code);
    expect(mail.body).toContain("Per partire ci serve da voi:");
    expect((await projectNeeds(db, p.id)).length).toBe(3);
  });

  it("reminds on day 1 and day 3 once each, and stops when the material is in", async () => {
    await seedDelivery(db);
    const org = await customer();
    const p = await createProject(db, javad, { orgId: org.id, packageSlug: "followup-agent" });
    const start = p.startedAt.getTime();
    expect(await inputsWatch(db, new Date(start + 3600e3))).toEqual({ reminded: 0 });
    expect(await inputsWatch(db, new Date(start + 1.1 * DAY))).toEqual({ reminded: 1 });
    expect(await inputsWatch(db, new Date(start + 1.5 * DAY))).toEqual({ reminded: 0 });
    expect(await inputsWatch(db, new Date(start + 3.1 * DAY))).toEqual({ reminded: 1 });
    expect(await inputsWatch(db, new Date(start + 5 * DAY))).toEqual({ reminded: 0 });
    const waits = await eventsOf("project.inputs_waiting");
    expect(waits.map((e) => (e.payload as { day: number }).day)).toEqual([1, 3]);
    expect((await waitingOnCustomer(db, new Date(start + 3.1 * DAY)))[0]).toMatchObject({ days: 3, needs: expect.any(Array) });
    await notifyEvent(db, waits[0]);
    const [mail] = await mails("inputsReminder");
    expect(mail.body).toContain("•");
    // the customer gives everything: no more waiting, a later reminder event sends nothing
    for (const label of await projectNeeds(db, p.id)) await addInput(db, javad, { projectId: p.id, label, source: "chat", text: "ok" }, org.id);
    expect(await waitingOnCustomer(db, new Date(start + 4 * DAY))).toHaveLength(0);
    await notifyEvent(db, waits[1]);
    expect(await mails("inputsReminder")).toHaveLength(1);
  });

  it("asks once at 30 days, records the answer from the link and lowers health on a no", async () => {
    await seedDelivery(db);
    const org = await customer();
    const started = new Date(Date.now() - 31 * DAY);
    await db.transaction((tx) => addSubscription(tx, javad, org.id, "followup-agent", "Standard", 190, started));
    expect(await askSatisfaction(db)).toEqual({ asked: 1 });
    expect(await askSatisfaction(db)).toEqual({ asked: 0 });
    const [c] = await db.select().from(satisfactionChecks);
    const [asked] = await eventsOf("satisfaction.asked");
    await notifyEvent(db, asked);
    const [mail] = await mails("satisfaction");
    expect(mail.subject).toContain("Follow-up dei preventivi");
    expect(mail.body).toContain(`/feedback/${c.id}?t=${satisfactionToken(c.id)}&s=bad`);

    expect(await openSatisfaction(db, c.id, "wrong")).toBeNull();
    await expect(answerSatisfaction(db, c.id, "wrong", { score: "bad" })).rejects.toThrow(/not valid/);
    const before = await scoreCustomer(db, org.id);
    await answerSatisfaction(db, c.id, satisfactionToken(c.id), { score: "bad", note: "Too many reminders" });
    const [row] = await db.select().from(satisfactionChecks).where(eq(satisfactionChecks.id, c.id));
    expect(row).toMatchObject({ score: "bad", note: "Too many reminders" });
    const [answered] = await db.select().from(events).where(and(eq(events.type, "satisfaction.answered"), eq(events.subjectId, c.id)));
    expect(answered.payload).toMatchObject({ score: "bad", company: "Vetreria Verdi" });
    const after = await scoreCustomer(db, org.id);
    expect(after.score).toBe(Math.max(0, before.score - 15));
    expect(after.signals.reasons.join(" ")).toContain("30-day question");
  });

  it("a company that took all its data scores lower for 30 days and says why (process audit 2027-01)", async () => {
    const org = await customer();
    const before = await scoreCustomer(db, org.id);
    await db.transaction((tx) => emit(tx, javad, "data.exported", { type: "organization", id: org.id }, { parts: 1 }));
    const after = await scoreCustomer(db, org.id);
    expect(after.score).toBe(Math.max(0, before.score - 10));
    expect(after.signals.reasons.join(" ")).toContain("took all its data");
    const later = await scoreCustomer(db, org.id, new Date(Date.now() + 31 * DAY));
    expect(later.signals.reasons.join(" ")).not.toContain("took all its data");
  });
});
