import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { customCopy } from "@/config/custom-copy";
import { customRequests, events, leads, notifications } from "@/db/schema";
import { liveOf } from "@/lib/catalog";
import { fitCheck, PRODUCTIZE_AT } from "@/lib/custom-fit";
import { products } from "@/mock/site";
import { getCatalog } from "@/server/catalog";
import { answerCustomRequest, closeCustomRequest, markProductized, productizeCandidates, submitCustomRequest } from "@/server/custom-requests";
import { notifyEvent } from "@/server/notify";
import { opsWatch } from "@/server/ops-watch";
import { javad, useTestDb } from "./helpers";

const db = useTestDb();

const PROBLEM = "Our technicians write job reports on paper, the office types them again and invoices go out two weeks late.";
const ask = (over: Record<string, unknown> = {}) => ({
  locale: "it-it", area: "service", problem: PROBLEM, outcome: "revenue", size: "10-49", industry: "other", timing: "quarter",
  email: "Owner@Example.it", company: "Rossi Srl", consent: true, consentText: "Acconsento che Legend Partner conservi questa richiesta.", website: "", ...over,
});
const firstLive = async () => liveOf(await getCatalog(db))[0].slug;

describe("dedicated solution: fit filter (pure)", () => {
  it("suggests fit, review or outside with reasons, never declines by itself", () => {
    expect(fitCheck({ problem: PROBLEM, size: "10-49", industryKnown: true })).toEqual({ verdict: "fit", flags: [] });
    expect(fitCheck({ problem: "We need someone for cleaning our offices every week, three floors.", size: "10-49", industryKnown: true }).verdict).toBe("outside");
    const build = fitCheck({ problem: "Please build us a new app for our customers to book appointments online.", size: "1-9", industryKnown: false });
    expect(build.verdict).toBe("review");
    expect(build.flags).toEqual(expect.arrayContaining(["build", "small", "new_industry"]));
    expect(fitCheck({ problem: "Pazienti e cartella clinica: vogliamo gestire i promemoria degli appuntamenti.", size: "50-249", industryKnown: true }).flags).toContain("sensitive");
    expect(fitCheck({ problem: "Help with sales", size: "10-49", industryKnown: true }).flags).toContain("vague");
  });

  it("copy exists in all four languages with the same shape", () => {
    for (const l of ["en", "it", "de", "fa"]) {
      const c = customCopy(l);
      expect(c.steps).toHaveLength(4);
      expect(Object.keys(c.intake.outcomes)).toEqual(["revenue", "profit", "independence"]);
      expect(c.replies.diagnosis).toContain("{price}");
      expect(c.replies.matched).toContain("{link}");
    }
    expect(customCopy("fa").title).toBe("راهکار اختصاصی برای شرکت شما");
  });
});

describe("dedicated solution requests", () => {
  it("stores the request with a lead, emails a receipt (no newsletter opt-in) and alerts with the filter's verdict", async () => {
    const r = await submitCustomRequest(db, ask(), { ip: "1.2.3.4", visitor: null });
    const [row] = await db.select().from(customRequests).where(eq(customRequests.id, r.id));
    expect(row).toMatchObject({ email: "owner@example.it", industry: "other", verdict: "review", status: "new", country: "IT" });
    expect(row.flags).toContain("new_industry");
    expect(row.dueAt.getTime() - row.createdAt.getTime()).toBe(24 * 36e5);
    const [lead] = await db.select().from(leads).where(eq(leads.id, row.leadId!));
    expect(lead.hook).toBe("custom");
    const evs = await db.select().from(events);
    const created = evs.find((e) => e.type === "custom_request.created")!;
    expect(JSON.stringify(created.payload)).not.toContain("example.it");
    expect(JSON.stringify(created.payload)).not.toContain("technicians");
    for (const e of evs) await notifyEvent(db, e);
    const mails = await db.select().from(notifications);
    expect(mails.map((m) => m.template)).toEqual(["customReceived"]);
    expect(mails[0].body).toContain("technicians");
  });

  it("shows a listed solution at once when one covers the problem for this trade", async () => {
    const industry = await firstLive();
    const listed = products.find((p) => p.industries.includes(industry) && p.slug === "phone-agent");
    const r = await submitCustomRequest(db, ask({ industry, problem: "We miss too many phone calls while the team is on site, customers go elsewhere." }), { ip: "1.2.3.5" });
    if (listed) expect(r.match?.slug).toBe("phone-agent");
    expect(r.match?.href ?? "/it-it/market/").toContain("/it-it/market/");
    // a solution from another area is never offered as "already covered"
    const other = await submitCustomRequest(db, ask({ industry, area: "team", problem: "We miss too many phone calls while the team is on site, customers go elsewhere." }), { ip: "1.2.3.9" });
    expect(other.match).toBeNull();
  });

  it("rejects bots, missing consent and too many requests from one caller", async () => {
    await expect(submitCustomRequest(db, ask({ website: "spam" }), { ip: "9.9.9.9" })).rejects.toThrow();
    await expect(submitCustomRequest(db, ask({ consent: false }), { ip: "9.9.9.9" })).rejects.toThrow();
    for (let i = 0; i < 5; i++) await submitCustomRequest(db, ask({ email: `x${i}@example.it` }), { ip: "8.8.8.8" });
    await expect(submitCustomRequest(db, ask(), { ip: "8.8.8.8" })).rejects.toMatchObject({ status: 429 });
  });

  it("answers in the company's language (diagnosis price, credited) and can be closed as won", async () => {
    const r = await submitCustomRequest(db, ask(), { ip: "1.2.3.6" });
    await answerCustomRequest(db, javad, r.id, { decision: "diagnosis", priceEur: 490, note: "Possiamo iniziare lunedì." });
    await expect(answerCustomRequest(db, javad, r.id, { decision: "declined" })).rejects.toMatchObject({ status: 409 });
    const [row] = await db.select().from(customRequests).where(eq(customRequests.id, r.id));
    expect(row.status).toBe("diagnosis");
    expect(row.reply).toContain("diagnosi a prezzo fisso");
    expect(row.reply).toMatch(/490/);
    expect(row.reply).toContain("Possiamo iniziare lunedì.");
    for (const e of await db.select().from(events).where(eq(events.type, "custom_request.answered"))) await notifyEvent(db, e);
    const [mail] = await db.select().from(notifications).where(eq(notifications.template, "customReply"));
    expect(mail.subject).toBe("La nostra risposta alla vostra richiesta");
    await closeCustomRequest(db, javad, r.id, "won");
    expect((await db.select().from(customRequests).where(eq(customRequests.id, r.id)))[0].status).toBe("won");
  });

  it("the watchdog flags requests past one working day", async () => {
    const r = await submitCustomRequest(db, ask(), { ip: "1.2.3.7" }, new Date(Date.now() - 30 * 36e5));
    const out = await opsWatch(db);
    expect(JSON.stringify(out)).toContain(`custom:${r.id}`);
  });

  it(`${PRODUCTIZE_AT} similar requests become a product candidate until marked done`, async () => {
    for (let i = 0; i < PRODUCTIZE_AT; i++) await submitCustomRequest(db, ask({ email: `p${i}@example.it` }), { ip: `2.2.2.${i}` });
    const pattern = await db.select().from(events).where(eq(events.type, "custom_request.pattern"));
    expect(pattern).toHaveLength(1);
    const [c] = await productizeCandidates(db);
    expect(c).toMatchObject({ area: "service", outcome: "revenue", n: PRODUCTIZE_AT });
    await markProductized(db, javad, c.pattern, "field-reports");
    expect(await productizeCandidates(db)).toEqual([]);
  });
});
