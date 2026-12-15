import { eq } from "drizzle-orm";
import { strToU8, zipSync } from "fflate";
import { afterEach, describe, expect, it } from "vitest";
import { jobOffers, jobs, orders, projects, roomMessages, roomOffers } from "@/db/schema";
import { type Llm, type LlmRequest, setLlmForTests } from "@/providers/llm";
import { sendContract } from "@/server/contracts";
import { addService, applyPartner, decideApplication } from "@/server/partners";
import { createCustomer } from "@/server/portal";
import { convertOrder, seedDelivery, supplierPay } from "@/server/projects";
import { draftReply } from "@/server/room-draft";
import { chunks, fileText, lostIn } from "@/server/room-translate";
import { chooseOffer, decideHeld, placeOrder, postFile, postMessage, roomFile, roomForReader, roomView, sendOffer, startMission, translateRoomFile } from "@/server/rooms";
import { useTestDb } from "./helpers";

const db = useTestDb();
const sys = { type: "system", id: "test" } as const;
const calls: LlmRequest[] = [];

/** A stand-in translator: "IT« … »" around the text (numbers kept), or a fixed draft for the Persona prompt. */
function fakeLlm(opts: { dropNumbersOnce?: boolean; dropAlways?: boolean } = {}): Llm {
  let first = true;
  return {
    provider: "test",
    model: "test",
    webSearch: false,
    complete: async (req) => {
      calls.push(req);
      const content = req.messages.at(-1)!.content;
      if (/You draft the next message/.test(req.system ?? "")) return { text: "Grazie, confermiamo la quantità di [price].", stop: "end", usage: { input: 1, output: 1 }, model: "test" } as never;
      const to = /into (\w+)/.exec(req.system ?? "")?.[1] ?? "?";
      const text = content.replace(/^Your previous translation[\s\S]*?\n\n/, "");
      const drop = opts.dropAlways || (opts.dropNumbersOnce && first);
      first = false;
      return { text: `${to.slice(0, 2).toUpperCase()}« ${drop ? text.replace(/\d/g, "") : text} »`, stop: "end", usage: { input: 1, output: 1 }, model: "test" } as never;
    },
  };
}
afterEach(() => {
  setLlmForTests(null);
  calls.length = 0;
});

async function customer() {
  return db.transaction((tx) => createCustomer(tx, sys, { name: "Bianchi Imballaggi", country: "IT", industry: "manufacturing", locale: "it", baselineEur: 4000, email: "m@bianchi.test", contactName: "Marco Bianchi" }, "a-long-test-password"));
}
async function supplier(name: string, email: string) {
  const app = await applyPartner(db, { kind: "company", name, email, country: "DE", languages: ["de", "en"], skills: ["industry"], consent: true });
  await decideApplication(db, sys, app.id, true, "a-long-test-password");
  await addService(db, sys, app.id, { title: "Cardboard packaging", priceModel: "fixed", priceEur: 1000, deliveryDays: 14 });
  return app.id;
}
const cust = (orgId: string) => ({ side: "customer" as const, orgId, name: "Marco Bianchi" });
const part = (partnerId: string) => ({ side: "partner" as const, partnerId, name: "Supplier person" });

async function room() {
  const c = await customer();
  const a = await supplier("Kartonage Nord", "nord@sup.test");
  const m = await startMission(db, { type: "user", id: c.userId }, c.org.id, { need: "Cardboard packaging boxes 30x20x10, 5000 a month", maxPriceEur: 3000 });
  return { c, a, roomId: m.roomId! };
}

describe("Accurate translation", () => {
  it("knows when a number, a placeholder or a link moved", () => {
    expect(lostIn("5.000 scatole a 2,40 € entro il 14/01", "5,000 boxes at €2.40 by 14/01")).toEqual([]);
    expect(lostIn("5000 scatole", "boxes")).toEqual(["5000"]);
    expect(lostIn("Chiamate ⟦contact⟧", "Call")).toEqual(["⟦contact⟧"]);
    expect(lostIn("۱۲۰۰ یورو", "1200 euro")).toEqual([]);
  });

  it("cuts long documents at paragraphs", () => {
    const text = Array.from({ length: 30 }, (_, i) => `Paragraph ${i} ${"x".repeat(400)}`).join("\n\n");
    const cs = chunks(text, 2000);
    expect(cs.length).toBeGreaterThan(5);
    expect(cs.every((c) => c.length <= 2000)).toBe(true);
    expect(cs.join("\n\n")).toBe(text);
  });

  it("reads text out of Word and plain files", async () => {
    const docx = zipSync({ "word/document.xml": strToU8('<w:document><w:body><w:p><w:r><w:t>Scatole 30x20x10</w:t></w:r></w:p><w:p><w:r><w:t>Consegna &amp; ritiro</w:t></w:r></w:p></w:body></w:document>') });
    expect(await fileText(docx, "spec.docx", "")).toBe("Scatole 30x20x10\nConsegna & ritiro");
    expect(await fileText(strToU8("riga 1\nriga 2"), "note.txt", "text/plain")).toBe("riga 1\nriga 2");
    expect(await fileText(new Uint8Array([1, 2, 3]), "photo.png", "image/png")).toBeNull();
  });

  it("shows each side the other's messages in its own language, original one click away", async () => {
    const { c, a, roomId } = await room();
    // the company is not a demo: on a free model it would get no translation, so the test model stands for a paid one
    setLlmForTests(fakeLlm());
    await postMessage(db, sys, roomId, cust(c.org.id), { text: "Ci servono 5000 scatole al mese" }, { lang: "it" });
    await postMessage(db, sys, roomId, part(a), { text: "Welche Wandstärke brauchen Sie?" }, { lang: "de" });
    const vp = await roomForReader(db, roomId, part(a), "de");
    const fromC = vp.messages.find((m) => m.side === "customer")!;
    expect(fromC).toMatchObject({ text: "GE« Ci servono 5000 scatole al mese »", original: "Ci servono 5000 scatole al mese", from: "it", check: false });
    // own words are never translated
    expect(vp.messages.find((m) => m.side === "partner")!.original).toBeNull();
    const vc = await roomForReader(db, roomId, cust(c.org.id), "it");
    expect(vc.translate).toBe("on");
    expect(vc.messages.find((m) => m.side === "partner")!.text).toBe("IT« Welche Wandstärke brauchen Sie? »");
    // stored once: a second read does not call the model again
    const n = calls.length;
    await roomForReader(db, roomId, cust(c.org.id), "it");
    expect(calls.length).toBe(n);
  });

  it("translates again when a number moved, and flags what still differs", async () => {
    const { c, a, roomId } = await room();
    setLlmForTests(fakeLlm({ dropNumbersOnce: true }));
    await postMessage(db, sys, roomId, cust(c.org.id), { text: "Servono 5000 pezzi" }, { lang: "it" });
    const ok = (await roomForReader(db, roomId, part(a), "en")).messages.find((m) => m.side === "customer")!;
    expect(ok).toMatchObject({ text: "EN« Servono 5000 pezzi »", check: false });
    expect(calls.some((c) => /^Your previous translation changed or dropped these exactly-kept items: 5000/.test(c.messages[0].content))).toBe(true);
    setLlmForTests(fakeLlm({ dropAlways: true }));
    await postMessage(db, sys, roomId, cust(c.org.id), { text: "E altri 300 pezzi" }, { lang: "it" });
    const bad = (await roomForReader(db, roomId, part(a), "en")).messages.find((m) => m.side === "customer" && m.original === "E altri 300 pezzi")!;
    expect(bad.check).toBe(true);
  });
});

describe("Files in rooms", () => {
  it("holds a supplier's file for our check, then the company gets a translated copy", async () => {
    const { c, a, roomId } = await room();
    setLlmForTests(fakeLlm());
    const f = await postFile(db, sys, roomId, part(a), { name: "Angebot.txt", type: "text/plain", bytes: strToU8("Preis 2400 EUR, Lieferung in 21 Tagen. Tel +49 170 1234567") }, { lang: "de" });
    expect(f).toMatchObject({ status: "held" });
    expect(f.risk).toContain("file");
    await expect(roomFile(db, f.id, cust(c.org.id))).rejects.toThrow();
    await decideHeld(db, sys, f.id, { decision: "release" });
    expect((await roomFile(db, f.id, cust(c.org.id))).name).toBe("Angebot.txt");
    await translateRoomFile(db, sys, f.id, cust(c.org.id), "it");
    const copy = await roomFile(db, f.id, cust(c.org.id), "it");
    expect(copy.name).toBe("Angebot (IT).txt");
    const { getFile } = await import("@/server/files");
    const text = new TextDecoder().decode(await getFile(copy.key));
    expect(text).toMatch(/^Traduzione in italiano di "Angebot.txt"/);
    expect(text).toContain("2400");
    // the copy for the other side has contacts masked
    expect(text).not.toContain("1234567");
    const v = await roomForReader(db, roomId, cust(c.org.id), "it");
    expect(v.messages.find((m) => m.id === f.id)!.file).toMatchObject({ name: "Angebot.txt", copies: ["it"] });
    // another supplier never reaches it
    const b = await supplier("Other", "other@sup.test");
    await expect(roomFile(db, f.id, part(b))).rejects.toThrow();
  });
});

describe("Persona drafts", () => {
  it("drafts in the member's language and the sent message carries the mark", async () => {
    const { c, roomId } = await room();
    setLlmForTests(fakeLlm());
    const d = await draftReply(db, roomId, cust(c.org.id), "it");
    expect(d.text).toBe("Grazie, confermiamo la quantità di [price].");
    expect(calls.at(-1)!.system).toMatch(/Write in Italian/);
    expect(calls.at(-1)!.messages[0].content).toContain("Cardboard packaging boxes");
    const m = await postMessage(db, sys, roomId, cust(c.org.id), { text: "Grazie, confermiamo 5000 pezzi." }, { lang: "it", drafted: true });
    expect((await roomView(db, roomId, cust(c.org.id))).messages.find((x) => x.id === m.id)!.drafted).toBe(true);
  });
});

describe("One-click order from a chosen offer", () => {
  it("turns the chosen offer into an order, a contract at its price, and a job only for that supplier", async () => {
    await seedDelivery(db);
    const { c, a, roomId } = await room();
    const o = await sendOffer(db, sys, roomId, part(a), { priceEur: 2400, basis: "firm", days: 21, scope: "5000 boxes a month, one colour print, delivery included" });
    await decideHeld(db, sys, o.messageId!, { decision: "release" });
    const { roomId: direct } = await chooseOffer(db, sys, c.org.id, o.id);
    expect((await roomView(db, direct, cust(c.org.id))).deal).toMatchObject({ priceEur: 2400, status: "chosen" });
    const order = await placeOrder(db, { type: "user", id: c.userId }, c.org.id, direct);
    expect(order).toMatchObject({ source: "room", priceEur: 2400, days: 21, partnerId: a, status: "new" });
    expect((await db.select().from(roomOffers).where(eq(roomOffers.id, o.id)))[0]).toMatchObject({ status: "ordered", orderId: order.id });
    await expect(placeOrder(db, sys, c.org.id, direct)).rejects.toThrow(/already/);
    expect((await roomView(db, direct, part(a))).deal).toMatchObject({ status: "ordered" });
    // the contract carries the offer's price, without a monthly fee
    const { contract } = await sendContract(db, sys, order.id, (async () => new Response("{}", { status: 503 })) as unknown as typeof fetch);
    expect(contract).toMatchObject({ amountEur: 2400, monthlyEur: 0 });
    // signed + deposit: the project starts and its one job goes to the chosen supplier only
    await db.update(orders).set({ status: "signed" }).where(eq(orders.id, order.id));
    const { projectId } = await convertOrder(db, sys, order.id);
    const [p] = await db.select().from(projects).where(eq(projects.id, projectId));
    expect(p).toMatchObject({ priceEur: 2400, monthlyEur: 0 });
    const [job] = await db.select().from(jobs).where(eq(jobs.projectId, projectId));
    expect(job).toMatchObject({ status: "offered", payEur: supplierPay(2400) });
    const offers = await db.select().from(jobOffers).where(eq(jobOffers.jobId, job.id));
    expect(offers.map((x) => x.partnerId)).toEqual([a]);
    // nobody else can order in someone else's room
    expect((await db.select().from(roomMessages).where(eq(roomMessages.roomId, direct))).some((m) => (m.parts[0] as { data?: { event?: string } }).data?.event === "ordered")).toBe(true);
  });
});
