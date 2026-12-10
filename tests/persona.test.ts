import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { companyPages, contacts, customerRequests, events, notifications, organizations, personaFacts, personas, prospects } from "@/db/schema";
import { notifyEvent } from "@/server/notify";
import { addSubscription, createCustomer, exportData } from "@/server/portal";
import { detectIntent, scriptedReply } from "@/server/portal-chat";
import { eraseCustomer } from "@/server/privacy";
import {
  addFact,
  addPerson,
  askForModule,
  claimPersona,
  companyFile,
  decideTask,
  ensurePersona,
  gateProgress,
  moduleBoard,
  removeFact,
  renewalAlerts,
  setModuleMode,
  staleSuggestions,
  suggestTask,
  syncPersonaSeeds,
} from "@/server/persona";
import { useTestDb } from "./helpers";

const db = useTestDb();
const system = { type: "system", id: "test" } as const;
const now = new Date("2026-12-05T09:00:00Z");
const DAY = 864e5;

async function customer(name = "Rossi Impianti", email = "m@rossi.test", prospectId?: string) {
  return db.transaction((tx) => createCustomer(tx, system, { name, country: "IT", industry: "installers", locale: "it", baselineEur: 4000, email, contactName: "Marco", prospectId }, "a-long-test-password"));
}

describe("company persona (company file)", () => {
  it("gives every new customer a persona in the same transaction, seeded from its company page", async () => {
    const [p] = await db.insert(prospects).values({ name: "Bianchi Termo", key: "bianchi", industry: "installers", country: "IT", source: "test" }).returning();
    await db.insert(companyPages).values({ prospectId: p.id, code: "abc123", locale: "it", doc: { facts: [{ text: "12 dipendenti", source: { name: "Registro imprese", url: "https://example.test/ri" } }], persona: { summary: "Impianti termici a Torino", offers: ["Caldaie", "Pompe di calore"], customers: "Famiglie", pains: [{ text: "Chiamate perse", why: "Squadra in cantiere" }], questions: [] } } });
    const c = await customer("Bianchi Termo", "b@bianchi.test", p.id);
    const [persona] = await db.select().from(personas).where(eq(personas.orgId, c.org.id));
    expect(persona.seededFrom).toBe("company_page");
    expect(persona.summary.it).toBe("Impianti termici a Torino");
    const facts = await db.select().from(personaFacts).where(eq(personaFacts.orgId, c.org.id));
    expect(facts.map((f) => f.kind).sort()).toEqual(["customer_type", "fact", "offer", "offer", "pain"]);
    expect(facts.every((f) => f.source === "company_page" && f.basis === "public")).toBe(true);
    expect(facts.find((f) => f.kind === "fact")?.data).toEqual({ sourceName: "Registro imprese", sourceUrl: "https://example.test/ri" });
    expect((await db.select().from(events)).map((e) => e.type)).toEqual(expect.arrayContaining(["customer.created", "persona.created"]));
    // calling again does not make a second one
    const again = await db.transaction((tx) => ensurePersona(tx, system, c.org.id));
    expect(again.id).toBe(persona.id);
    const claimed = await claimPersona(db, system, c.org.id);
    expect(claimed.stage).toBe("claimed");
  });

  it("continues the prospect's brain when the customer comes without a prospect link (matched by email), with no duplicates", async () => {
    const [p] = await db.insert(prospects).values({ name: "Verdi Clima", key: "verdi", industry: "installers", country: "IT", source: "test" }).returning();
    await db.insert(contacts).values({ prospectId: p.id, email: "Luca@Verdi.test", source: "lead" });
    await db.insert(companyPages).values({ prospectId: p.id, code: "verdi1", locale: "it", doc: { facts: [], persona: { summary: "Clima a Milano", offers: ["Condizionatori"], customers: null, pains: [], questions: [] } } });
    // an order from the CRM or the company page chat carries only the email
    const c = await customer("Verdi Clima", "luca@verdi.test");
    const [org] = await db.select().from(organizations).where(eq(organizations.id, c.org.id));
    expect(org.prospectId).toBe(p.id);
    expect((await db.select().from(personaFacts).where(eq(personaFacts.orgId, c.org.id))).map((f) => f.title)).toEqual(["Condizionatori"]);
    // a second account with the same email does not take the same prospect
    const other = await customer("Verdi Clima 2", "luca@verdi.test");
    expect((await db.select().from(organizations).where(eq(organizations.id, other.org.id)))[0].prospectId).toBeNull();
    // the deploy pass is idempotent: nothing is added twice
    expect(await syncPersonaSeeds(db, system)).toEqual({ linked: 0, facts: 0 });
  });

  it("fills an older brain from a page found later, once, and keeps a removed fact removed", async () => {
    const c = await customer("Neri Impianti", "n@neri.test");
    const [p] = await db.insert(prospects).values({ name: "Neri Impianti", key: "neri", industry: "installers", country: "IT", source: "test" }).returning();
    await db.insert(contacts).values({ prospectId: p.id, email: "n@neri.test", source: "website" });
    await db.insert(companyPages).values({ prospectId: p.id, code: "neri1", locale: "it", doc: { facts: [], persona: { summary: "Impianti a Bari", offers: ["Caldaie", "Solare"], customers: null, pains: [], questions: [] } } });
    expect(await syncPersonaSeeds(db, system)).toEqual({ linked: 1, facts: 2 });
    const [persona] = await db.select().from(personas).where(eq(personas.orgId, c.org.id));
    expect(persona.summary.it).toBe("Impianti a Bari");
    expect(persona.seededFrom).toBe("company_page");
    const solare = (await db.select().from(personaFacts).where(eq(personaFacts.orgId, c.org.id))).find((f) => f.title === "Solare")!;
    await removeFact(db, system, c.org.id, solare.id);
    expect(await syncPersonaSeeds(db, system)).toEqual({ linked: 0, facts: 0 });
    expect((await db.select().from(events)).map((e) => e.type)).toContain("persona.updated");
  });

  it("keeps the history of a fact: a change supersedes, never overwrites, and the version goes up", async () => {
    const c = await customer();
    const f1 = await addFact(db, system, c.org.id, { kind: "contract", title: "Energia", amountEur: 4000, dueAt: new Date(now.getTime() + 20 * DAY), source: "customer" });
    expect(f1.area).toBe("contracts");
    const f2 = await addFact(db, system, c.org.id, { kind: "contract", title: "Energia (rinegoziato)", amountEur: 3500, source: "customer", supersedes: f1.id });
    const rows = await db.select().from(personaFacts).where(eq(personaFacts.orgId, c.org.id));
    expect(rows.find((r) => r.id === f1.id)?.status).toBe("superseded");
    expect(rows.find((r) => r.id === f2.id)?.status).toBe("active");
    const [p] = await db.select().from(personas).where(eq(personas.orgId, c.org.id));
    expect(p.version).toBe(3);
    await expect(addFact(db, system, c.org.id, { kind: "nonsense", title: "x", source: "customer" })).rejects.toThrow(/unknown fact kind/);
  });

  it("shows the company file: areas, completeness, costs, deadlines and module slots", async () => {
    const c = await customer();
    await addFact(db, system, c.org.id, { kind: "cost", title: "Telefono", amountEur: 120, source: "customer" });
    await addFact(db, system, c.org.id, { kind: "contract", title: "Assicurazione", dueAt: new Date(now.getTime() + 40 * DAY), source: "customer" });
    await addPerson(db, system, c.org.id, { name: "Marco", role: "Titolare", isManager: true, userId: c.userId });
    await db.transaction((tx) => addSubscription(tx, system, c.org.id, "phone-agent", "Standard", 390));
    const f = await companyFile(db, system, c.org.id, "fa", now);
    expect(f.monthlyCosts).toBe(120);
    expect(f.renewals.map((r) => r.title)).toEqual(["Assicurazione"]);
    expect(f.completeness).toBeGreaterThan(30);
    expect(f.modules.find((m) => m.id === "service")?.state).toBe("active");
    expect(f.modules.find((m) => m.id === "cost-cut")?.state).toBe("waitlist");
    expect(f.areas.find((a) => a.id === "money")?.name).toBe("هزینه‌های تکراری");
  });

  it("opens a module with its first paying customer, or by Javad's switch; hidden modules leave the file", async () => {
    const c = await customer();
    let board = await moduleBoard(db);
    expect(board.find((m) => m.id === "sales")?.state).toBe("waitlist");
    await db.transaction((tx) => addSubscription(tx, system, c.org.id, "quote-agent", "Standard", 290));
    board = await moduleBoard(db);
    expect(board.find((m) => m.id === "sales")).toMatchObject({ state: "open", paying: 1, mrr: 290 });
    await setModuleMode(db, system, "deals", "off");
    await setModuleMode(db, system, "cost-cut", "on");
    const f = await companyFile(db, system, c.org.id, "en", now);
    expect(f.modules.some((m) => m.id === "deals")).toBe(false);
    expect(f.modules.find((m) => m.id === "cost-cut")?.state).toBe("open");
    await setModuleMode(db, system, "cost-cut", "auto");
    expect((await moduleBoard(db)).find((m) => m.id === "cost-cut")?.state).toBe("waitlist");
  });

  it("turns \"I'm interested\" into one request to the team and counts it on the module", async () => {
    const c = await customer();
    await askForModule(db, system, c.org.id, c.userId, "cost-cut", "it");
    await askForModule(db, system, c.org.id, c.userId, "cost-cut", "it");
    const reqs = await db.select().from(customerRequests).where(eq(customerRequests.orgId, c.org.id));
    expect(reqs).toHaveLength(1);
    expect(reqs[0].kind).toBe("upgrade");
    expect((await moduleBoard(db)).find((m) => m.id === "cost-cut")?.interested).toBe(1);
    expect((await companyFile(db, system, c.org.id, "it", now)).modules.find((m) => m.id === "cost-cut")?.state).toBe("interested");
  });

  it("only suggests work: a manager decides, others cannot (EU AI Act)", async () => {
    const c = await customer();
    const boss = await addPerson(db, system, c.org.id, { name: "Marco", role: "Titolare", isManager: true });
    const worker = await addPerson(db, system, c.org.id, { name: "Luca", role: "Tecnico", managerId: boss.id });
    const t = await suggestTask(db, system, c.org.id, { module: "service", title: "Richiamare 3 clienti", assigneeId: worker.id });
    expect(t.status).toBe("suggested");
    await expect(decideTask(db, system, c.org.id, "someone-else", t.id, "accept")).rejects.toThrow(/manager/);
    const accepted = await decideTask(db, system, c.org.id, c.userId, t.id, "accept", now);
    expect(accepted.status).toBe("open");
    expect(accepted.decidedBy).toBe(`user:${c.userId}`);
    const done = await decideTask(db, system, c.org.id, c.userId, t.id, "done", now);
    expect(done.status).toBe("done");
    const old = await suggestTask(db, system, c.org.id, { module: "team", title: "Piano ferie" });
    expect(await staleSuggestions(db, new Date(old.createdAt.getTime() + 8 * DAY))).toHaveLength(1);
  });

  it("reminds the customer once, 30 days before a contract's notice date, in their language; demo companies never", async () => {
    const c = await customer();
    const demo = await customer("Demo Srl (demo)", "x@local.test");
    await addFact(db, system, c.org.id, { kind: "contract", title: "Energia", amountEur: 4920, dueAt: new Date(now.getTime() + 20 * DAY), source: "customer" });
    await addFact(db, system, c.org.id, { kind: "contract", title: "Leasing", dueAt: new Date(now.getTime() + 60 * DAY), source: "customer" });
    await addFact(db, system, demo.org.id, { kind: "contract", title: "Demo", dueAt: new Date(now.getTime() + 5 * DAY), source: "customer" });
    expect(await renewalAlerts(db, now)).toEqual({ reminded: 1 });
    expect(await renewalAlerts(db, now)).toEqual({ reminded: 0 });
    const [e] = await db.select().from(events).where(eq(events.type, "persona.renewal_due"));
    await notifyEvent(db, e);
    const [mail] = await db.select().from(notifications).where(eq(notifications.template, "renewalDue"));
    expect(mail.email).toBe("m@rossi.test");
    expect(mail.subject).toContain("Energia");
    expect(mail.locale).toBe("it");
  });

  it("measures the company gates from real customers only", async () => {
    const a = await customer("A Srl", "a@a.test");
    const b = await customer("B Srl", "b@b.test");
    const d = await customer("Demo (demo)", "d@local.test");
    await db.transaction((tx) => addSubscription(tx, system, a.org.id, "phone-agent", "S", 390, new Date(now.getTime() - 10 * DAY)));
    await db.transaction((tx) => addSubscription(tx, system, a.org.id, "quote-agent", "S", 290, new Date(now.getTime() - 5 * DAY)));
    await db.transaction((tx) => addSubscription(tx, system, b.org.id, "phone-agent", "S", 390, new Date(now.getTime() - 2 * DAY)));
    await db.transaction((tx) => addSubscription(tx, system, d.org.id, "phone-agent", "S", 390));
    const [g1, g2, g3] = await gateProgress(db, now);
    expect(g1).toMatchObject({ value: 2, target: 3, met: false });
    expect(g2.note).toContain("50%");
    expect(g3.value).toBe(2);
  });

  it("is in the customer's data export, and erasure removes its people but keeps business facts", async () => {
    const c = await customer();
    await addFact(db, system, c.org.id, { kind: "supplier", title: "Grossista", source: "customer" });
    await addPerson(db, system, c.org.id, { name: "Giulia", role: "Ufficio" });
    const x = await exportData(db, c.org.id);
    expect(x.companyFile?.facts.map((f) => f.title)).toContain("Grossista");
    expect(x.companyFile?.people.map((p) => p.name)).toContain("Giulia");
    await eraseCustomer(db, system, c.org.id);
    const after = await exportData(db, c.org.id);
    expect(after.companyFile?.people).toHaveLength(0);
    expect(after.companyFile?.facts).toHaveLength(1);
  });

  it("answers about the company file in the chat, and turns \"add to my file\" into a request card", async () => {
    const c = await customer();
    expect(detectIntent("Fammi vedere il fascicolo aziendale")).toBe("company");
    expect(detectIntent("پرونده‌ی شرکت من")).toBe("company");
    expect(detectIntent("مغز شرکت من را نشان بده")).toBe("company");
    expect(detectIntent("Mostrami il cervello della mia azienda")).toBe("company");
    expect(detectIntent("Zeig mir mein Firmen-Gehirn")).toBe("company");
    expect(detectIntent("Open my company brain")).toBe("company");
    // outward name since 2026-12-10: Persona, explained as the digital twin of the company
    expect(detectIntent("Open my Persona")).toBe("company");
    expect(detectIntent("Mostrami la Persona della mia azienda")).toBe("company");
    expect(detectIntent("Zeig mir meine Persona")).toBe("company");
    expect(detectIntent("پرسونای شرکت من را نشان بده")).toBe("company");
    expect(detectIntent("Il gemello digitale della mia azienda")).toBe("company");
    expect(detectIntent("Vorrei parlare con una persona")).not.toBe("company");
    const show = await scriptedReply(db, c.org.id, "fa", "پرونده‌ی شرکت من را نشان بده");
    expect(show.cards[0]).toMatchObject({ type: "link", href: "/portal/company" });
    const add = await scriptedReply(db, c.org.id, "it", "Aggiungi al mio fascicolo (Contratti e rinnovi): contratto gas, scade a marzo");
    expect(add.cards[0]).toMatchObject({ type: "confirm", kind: "file" });
    const [org] = await db.select().from(organizations).where(eq(organizations.id, c.org.id));
    expect(org.name).toBe("Rossi Impianti");
  });
});
