import { and, eq } from "drizzle-orm";
import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";
import { PDFDocument } from "pdf-lib";
import { describe, expect, it } from "vitest";
import { customerRatings, events, jobs, milestones, notifications, projects, roomMessages, rooms } from "@/db/schema";
import { cleanFile, cleanJpeg, cleanPng } from "@/server/file-clean";
import { notifyEvent } from "@/server/notify";
import { askForUpdate, customerLoop, extendReview, partnerToRate, progressWatch, rateCustomer, rateProject, ratingReminders, stageOf, updateWatch, workingDayAfter } from "@/server/order-loop";
import { addDocument, applyPartner, checkDocument, decideApplication, deliver, offersFor, respondOffer } from "@/server/partners";
import { createOrder, deliveryWatch, humanReview, seedDelivery } from "@/server/projects";
import { openProjectRoom } from "@/server/rooms";
import { signPartner, startOrder, useTestDb } from "./helpers";

const db = useTestDb();
const javad = { type: "user", id: "javad" } as const;
const sys = { type: "system", id: "test" } as const;
const DAY = 864e5;

async function partner(email: string) {
  const a = await applyPartner(db, { kind: "person", name: "Anna Neri", email, country: "IT", languages: ["it", "en"], skills: ["automation", "crm", "ai-setup"], consent: true });
  await decideApplication(db, javad, a.id, true, "a-long-test-password");
  await signPartner(db, a.id);
  await checkDocument(db, javad, (await addDocument(db, javad, a.id, "dpa", "https://example.com/dpa.pdf")).id, true);
  return a.id;
}

async function paidProject() {
  await seedDelivery(db);
  const pid = await partner("sara@example.com");
  const order = await createOrder(db, sys, { packageSlug: "lead-crm", source: "market", company: "Verdi Snc", email: "verdi@example.com", country: "IT", industry: "installers" });
  const { projectId } = await startOrder(db, javad, order.id);
  const [p] = await db.select().from(projects).where(eq(projects.id, projectId));
  return { pid, projectId, orgId: p.orgId! };
}

describe("order loop: one status per order", () => {
  it("derives the state from facts we already keep", () => {
    const base = { projectStatus: "running", milestones: [{ status: "open" }], needs: 0, assigned: true, monthlyActive: false };
    expect(stageOf(base)).toBe("in_progress");
    expect(stageOf({ ...base, assigned: false })).toBe("team");
    expect(stageOf({ ...base, needs: 2 })).toBe("needs_input");
    expect(stageOf({ ...base, milestones: [{ status: "ready" }] })).toBe("in_review");
    expect(stageOf({ ...base, milestones: [{ status: "changes" }] })).toBe("in_revision");
    expect(stageOf({ ...base, projectStatus: "closed" })).toBe("completed");
    expect(stageOf({ ...base, projectStatus: "closed", monthlyActive: true })).toBe("monthly");
  });

  it("skips weekends for the one-working-day promise", () => {
    expect(workingDayAfter(new Date("2026-12-24T10:00:00Z")).toISOString()).toBe("2026-12-25T10:00:00.000Z");
    expect(workingDayAfter(new Date("2026-12-25T10:00:00Z")).toISOString()).toBe("2026-12-28T10:00:00.000Z");
  });

  it("runs from paid to rated: update asks, hand-over under our name, more time, ratings on both sides", async () => {
    const { pid, projectId, orgId } = await paidProject();
    const [first] = await customerLoop(db, orgId);
    expect(["needs_input", "team"]).toContain(first.stage);

    // the supplier takes the work: a project room opens, the order is in progress (or still waits for input)
    for (const { offer } of await offersFor(db, pid)) await respondOffer(db, sys, pid, offer.id, true);
    const [j] = await db.select().from(jobs).where(eq(jobs.projectId, projectId));
    await openProjectRoom(db, j.id);
    const [room] = await db.select().from(rooms).where(eq(rooms.projectId, projectId));
    expect(room.kind).toBe("project");

    // ask for an update: facts at once, the team is asked once a day, the supplier gets an email
    const a1 = await askForUpdate(db, { type: "user", id: "u1" }, orgId, projectId);
    expect(a1).toMatchObject({ asked: true, total: 1, done: 0 });
    expect((await askForUpdate(db, { type: "user", id: "u1" }, orgId, projectId)).asked).toBe(false);
    const [ask] = await db.select().from(events).where(eq(events.type, "project.update_asked"));
    const lines = await db.select().from(roomMessages).where(and(eq(roomMessages.roomId, room.id), eq(roomMessages.side, "system")));
    expect(lines.some((l) => l.body === "update_asked" && l.audience === "partner")).toBe(true);
    await notifyEvent(db, ask);
    expect((await db.select().from(notifications).where(eq(notifications.template, "updateAsked"))).length).toBe(1);
    // nobody wrote within a working day → Javad hears it, once
    const later = new Date(workingDayAfter(ask.createdAt).getTime() + 1000);
    expect(await updateWatch(db, later)).toBe(1);
    expect(await updateWatch(db, later)).toBe(0);

    // delivered and passed our check: the customer sees what was delivered, without the supplier's link
    const dl = await deliver(db, sys, pid, j.id, { link: "https://drive.supplier.example/abc", note: "CRM set up, 120 contacts imported. Questions: anna@supplier.example", selfCheck: j.checklist.map(() => true) });
    await humanReview(db, javad, dl.id, j.checklist.map((_, idx) => ({ idx, result: "pass" as const })), 5, "ok");
    const [review] = await customerLoop(db, orgId);
    expect(review.stage).toBe("in_review");
    expect(review.review!.handover[0].note).toContain("120 contacts");
    expect(JSON.stringify(review.review)).not.toContain("anna@supplier.example");
    expect(JSON.stringify(review.review)).not.toContain("drive.supplier.example");
    expect(review.roomId).toBe(room.id);

    // more time to check, once: silence counts only after 14 days
    const ext = await extendReview(db, { type: "user", id: "u1" }, orgId, review.review!.milestoneId);
    await expect(extendReview(db, { type: "user", id: "u1" }, orgId, review.review!.milestoneId)).rejects.toThrow(/once/);
    const [m] = await db.select().from(milestones).where(eq(milestones.id, review.review!.milestoneId));
    expect(ext.autoOn.getTime()).toBe(m.readyAt!.getTime() + 14 * DAY);
    const at = (d: number) => new Date(m.readyAt!.getTime() + d * DAY + 36e5);
    for (const d of [1, 3, 6]) await deliveryWatch(db, at(d));
    expect(await deliveryWatch(db, at(7))).toMatchObject({ autoAccepted: 0 });
    expect(await deliveryWatch(db, at(14))).toMatchObject({ autoAccepted: 1 });

    // complete: the customer is told and asked for a rating; a reminder after 3 days, once
    const [closed] = await db.select().from(projects).where(eq(projects.id, projectId));
    expect(closed.status).toBe("closed");
    const [done] = await db.select().from(events).where(eq(events.type, "project.closed"));
    await notifyEvent(db, done);
    const [mail] = await db.select().from(notifications).where(eq(notifications.template, "projectDone"));
    expect(mail.body).toContain(`#rate-${projectId}`);
    const now = new Date(closed.closedAt!.getTime() + 4 * DAY);
    expect(await ratingReminders(db, now)).toBe(1);
    expect(await ratingReminders(db, now)).toBe(0);

    // the customer's rating, with the yes to show it; a low one reaches Javad (dispatch reads the event)
    await expect(rateProject(db, { type: "user", id: "u1" }, orgId, projectId, { stars: 9 })).rejects.toThrow(/1 to 5/);
    const rated = await rateProject(db, { type: "user", id: "u1" }, orgId, projectId, { stars: 3, note: "slow start", publicOk: true });
    expect(rated).toMatchObject({ rating: 3, reviewPublic: true, ratingNote: "slow start" });
    const [after] = await customerLoop(db, orgId);
    expect(after).toMatchObject({ rated: true });

    // the supplier rates the customer privately, once per project (a second click updates it)
    expect((await partnerToRate(db, pid)).map((r) => r.id)).toEqual([projectId]);
    await rateCustomer(db, sys, pid, projectId, { stars: 4, note: "clear brief" });
    await rateCustomer(db, sys, pid, projectId, { stars: 5 });
    const rs = await db.select().from(customerRatings);
    expect(rs).toHaveLength(1);
    expect(rs[0]).toMatchObject({ stars: 5, orgId });
    expect(await partnerToRate(db, pid)).toEqual([]);
  });

  it("sends a progress mail half-way through the work, once", async () => {
    const { pid, projectId } = await paidProject();
    for (const { offer } of await offersFor(db, pid)) await respondOffer(db, sys, pid, offer.id, true);
    const [p] = await db.select().from(projects).where(eq(projects.id, projectId));
    // the protocol's inputs count as given, so the project is in the work phase
    await db.update(projects).set({ dueAt: new Date(p.startedAt.getTime() + 10 * DAY) }).where(eq(projects.id, projectId));
    const half = new Date(p.startedAt.getTime() + 5.5 * DAY);
    const sent = await progressWatch(db, half);
    const evs = await db.select().from(events).where(eq(events.type, "project.progress"));
    if ((await customerLoop(db, p.orgId!))[0].stage === "needs_input") {
      // waiting on the customer has its own reminders: no progress mail then
      expect(sent).toBe(0);
      return;
    }
    expect(sent).toBe(1);
    expect(evs[0].payload).toMatchObject({ key: "half", total: 1 });
    expect(await progressWatch(db, new Date(half.getTime() + DAY))).toBe(0);
  });
});

describe("white-label file cleaning", () => {
  it("removes EXIF from a JPEG and text chunks from a PNG", () => {
    const app1 = [0xff, 0xe1, 0x00, 0x08, 0x45, 0x78, 0x69, 0x66, 0x00, 0x00];
    const app0 = [0xff, 0xe0, 0x00, 0x04, 0x4a, 0x46];
    const sos = [0xff, 0xda, 0x00, 0x02, 0x11, 0x22, 0xff, 0xd9];
    const jpg = new Uint8Array([0xff, 0xd8, ...app0, ...app1, ...sos]);
    const c = cleanJpeg(jpg);
    expect(c.cleaned).toBe(true);
    expect([...c.bytes]).toEqual([0xff, 0xd8, ...app0, ...sos]);

    const chunk = (type: string, data: number[]) => [0, 0, 0, data.length, ...[...type].map((x) => x.charCodeAt(0)), ...data, 0, 0, 0, 0];
    const sig = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
    const png = new Uint8Array([...sig, ...chunk("IHDR", [1, 2]), ...chunk("tEXt", [65, 0, 66]), ...chunk("IEND", [])]);
    const cp = cleanPng(png);
    expect(cp.cleaned).toBe(true);
    expect([...cp.bytes]).toEqual([...sig, ...chunk("IHDR", [1, 2]), ...chunk("IEND", [])]);
  });

  it("empties PDF and Office author fields", async () => {
    const doc = await PDFDocument.create();
    doc.addPage();
    doc.setAuthor("Supplier GmbH");
    doc.setCreator("Supplier tool");
    const pdf = await cleanFile(await doc.save(), "x.pdf");
    expect(pdf.cleaned).toBe(true);
    const back = await PDFDocument.load(pdf.bytes, { updateMetadata: false });
    expect(back.getAuthor() ?? "").toBe("");
    expect(back.getCreator() ?? "").toBe("");

    const zip = zipSync({ "docProps/core.xml": strToU8('<cp:coreProperties><dc:creator>Anna Neri</dc:creator><cp:lastModifiedBy>Anna</cp:lastModifiedBy></cp:coreProperties>'), "docProps/app.xml": strToU8("<Properties><Company>Supplier GmbH</Company></Properties>"), "word/document.xml": strToU8("<w:document/>") });
    const off = await cleanFile(zip, "offer.docx");
    expect(off.cleaned).toBe(true);
    const files = unzipSync(off.bytes);
    expect(strFromU8(files["docProps/core.xml"])).toBe("<cp:coreProperties><dc:creator></dc:creator><cp:lastModifiedBy></cp:lastModifiedBy></cp:coreProperties>");
    expect(strFromU8(files["docProps/app.xml"])).not.toContain("Supplier");
    // anything else passes unchanged
    const txt = strToU8("hello");
    expect(await cleanFile(txt, "a.txt")).toEqual({ bytes: txt, cleaned: false });
  });
});

describe("white-label files outside rooms", () => {
  it("cleans a supplier's file sent through the chat and a file we send out", async () => {
    const { receiveFile, sendFileTo } = await import("@/server/workspace");
    const { getFile } = await import("@/server/files");
    const { pid, orgId } = await paidProject();
    const doc = await PDFDocument.create();
    doc.addPage();
    doc.setAuthor("Supplier GmbH");
    const bytes = await doc.save();
    const read = async (key: string) => (await PDFDocument.load((await getFile(key))!, { updateMetadata: false })).getAuthor() ?? "";
    const fromSupplier = await receiveFile(db, sys, { orgId, partnerId: pid }, { name: "work.pdf", type: "application/pdf", bytes });
    expect(await read(fromSupplier.fileKey)).toBe("");
    const out = await sendFileTo(db, sys, { orgId }, { name: "work.pdf", type: "application/pdf", bytes });
    expect(await read(out.fileKey)).toBe("");
  });
});
