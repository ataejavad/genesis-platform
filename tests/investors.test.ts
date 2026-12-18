import { eq } from "drizzle-orm";
import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { investorsCopy } from "@/config/investors-copy";
import { events, investorInterests, notifications } from "@/db/schema";
import { telegramChat } from "@/providers/admin-chat";
import { answerInvestor, closeInvestor, forgetInvestor, forgetOldInvestorInterests, investorBoard, investorMetrics, INVESTOR_ANSWER_HOURS, submitInvestorInterest } from "@/server/investors";
import { notifyEvent } from "@/server/notify";
import { opsWatch } from "@/server/ops-watch";
import { dispatchBatch } from "@/worker/dispatch";
import { javad, useTestDb } from "./helpers";

const db = useTestDb();

const ask = (over: Record<string, unknown> = {}) => ({
  locale: "it-it", kind: "angel", name: "Maria Bianchi", email: "Maria@Example.it", company: "Bianchi Holding", message: "I invest in B2B software in northern Italy.",
  consent: true, consentText: "Acconsento che Legend Partner conservi i miei dati per rispondermi.", website: "", ...over,
});

describe("investors page copy (phase A: information, no offer)", () => {
  it("exists in all four languages with the same shape and the no-offer line", () => {
    for (const l of ["en", "it", "de", "fa"]) {
      const c = investorsCopy(l);
      expect(Object.keys(c.ways.items)).toEqual(["strategic", "angel", "fund", "crowd"]);
      expect(c.roadmap.items).toHaveLength(4);
      expect(c.model.steps).toHaveLength(4);
      expect(Object.keys(c.numbers.labels).sort()).toEqual(["hubs", "languages", "paying", "personas", "processes", "solutions", "subscribers"]);
      expect(c.intake.consent).toContain("{brand}");
      expect(c.legal.body.length).toBeGreaterThan(150);
    }
    expect(investorsCopy("fa").meta.title).toBe("روابط سرمایه‌گذاران");
  });

  it("never names an amount, price, valuation or percentage (no offer of securities)", () => {
    const text = JSON.stringify(["en", "it", "de", "fa"].map((l) => investorsCopy(l)));
    expect(text).not.toMatch(/€\s?\d|\d\s?€|\d+\s?%|valuation|valutazione|Bewertung|ارزش‌گذاری|ROI|return on/i);
    // the form asks for no amount either
    const ui = readFileSync("src/ui/site/InvestorInterest.tsx", "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
    expect(ui).not.toMatch(/amount|ticket|importo|Betrag/i);
  });
});

describe("register interest", () => {
  it("stores the entry, emails a receipt with the promise and alerts Javad without personal data in events", async () => {
    const r = await submitInvestorInterest(db, ask(), { ip: "1.2.3.4" });
    const [row] = await db.select().from(investorInterests).where(eq(investorInterests.id, r.id));
    expect(row).toMatchObject({ email: "maria@example.it", kind: "angel", country: "IT", status: "new", demo: false });
    expect(row.dueAt.getTime() - row.createdAt.getTime()).toBe(INVESTOR_ANSWER_HOURS * 36e5);
    const evs = await db.select().from(events);
    const ev = evs.find((e) => e.type === "investor.interest")!;
    expect(JSON.stringify(ev.payload)).not.toMatch(/example\.it|Maria|Bianchi|northern/);
    for (const e of evs) await notifyEvent(db, e);
    const [mail] = await db.select().from(notifications).where(eq(notifications.template, "investorReceived"));
    expect(mail).toMatchObject({ email: "maria@example.it", locale: "it" });
    expect(mail.body).toContain("Maria Bianchi");
    expect(mail.body).toContain("non offriamo quote");

    const f = vi.fn(async (url: string | URL | Request, init?: RequestInit) => Response.json({ ok: true, result: { message_id: 1, chat: { id: 42 }, ...(init?.body ? JSON.parse(String(init.body)) : {}) } })) as unknown as typeof fetch;
    await dispatchBatch(db, { adminChat: telegramChat({ botToken: "T", adminChatId: "42", adminUserIds: ["7"], appUrl: "https://app.test", webhookSecret: "s" }, f), fetchImpl: f });
    const sent = (f as unknown as ReturnType<typeof vi.fn>).mock.calls.map((c) => String((c[1] as RequestInit).body)).join(" ");
    expect(sent).toContain("Investor interest (angel, IT");
    expect(sent).not.toContain("Maria");
  });

  it("rejects missing consent, bots, unknown kinds and an amount field is simply ignored", async () => {
    await expect(submitInvestorInterest(db, ask({ consent: false }), { ip: "1.1.1.1" })).rejects.toThrow();
    await expect(submitInvestorInterest(db, ask({ website: "spam" }), { ip: "1.1.1.1" })).rejects.toThrow();
    await expect(submitInvestorInterest(db, ask({ kind: "shares" }), { ip: "1.1.1.1" })).rejects.toThrow();
    const r = await submitInvestorInterest(db, ask({ amountEur: 50000 }), { ip: "1.1.1.1" });
    const [row] = await db.select().from(investorInterests).where(eq(investorInterests.id, r.id));
    expect(JSON.stringify(row)).not.toContain("50000");
  });

  it("caps entries per caller per hour", async () => {
    for (let i = 0; i < 5; i++) await submitInvestorInterest(db, ask({ email: `a${i}@example.it` }), { ip: "9.9.9.9" });
    await expect(submitInvestorInterest(db, ask({ email: "a6@example.it" }), { ip: "9.9.9.9" })).rejects.toMatchObject({ status: 429 });
  });

  it("demo entries stay out of alerts, emails, counts and the watchdog", async () => {
    const r = await submitInvestorInterest(db, ask({ name: "QA Test investor", email: "qa@local.test" }), { ip: "5.5.5.5" }, new Date(Date.now() - 72 * 36e5));
    for (const e of await db.select().from(events)) await notifyEvent(db, e);
    expect(await db.select().from(notifications)).toHaveLength(0);
    expect((await investorBoard(db)).total).toBe(0);
    expect(JSON.stringify(await opsWatch(db))).not.toContain(`investor:${r.id}`);
  });
});

describe("our answer, watchdog, erasure and retention", () => {
  it("the watchdog flags entries past two working days; answering stops it", async () => {
    const r = await submitInvestorInterest(db, ask(), { ip: "1.2.3.5" }, new Date(Date.now() - 50 * 36e5));
    expect(JSON.stringify(await opsWatch(db))).toContain(`investor:${r.id}`);
    await answerInvestor(db, javad, r.id, "Call on Monday, NDA sent");
    await expect(answerInvestor(db, javad, r.id, null)).rejects.toMatchObject({ status: 409 });
    expect(JSON.stringify(await opsWatch(db))).not.toContain(`investor:${r.id}`);
    expect((await db.select().from(events).where(eq(events.type, "investor.answered")))).toHaveLength(1);
    expect(await investorBoard(db)).toMatchObject({ total: 1, open: 0, by: { angel: 1 } });
  });

  it("erasure on request and yearly retention remove the personal data, keep the count", async () => {
    const a = await submitInvestorInterest(db, ask(), { ip: "3.3.3.3" });
    await forgetInvestor(db, javad, a.id);
    const [x] = await db.select().from(investorInterests).where(eq(investorInterests.id, a.id));
    expect(x).toMatchObject({ email: null, name: null, company: null, message: null, status: "closed" });

    const old = await submitInvestorInterest(db, ask({ email: "old@example.it" }), { ip: "4.4.4.4" }, new Date(Date.now() - 400 * 864e5));
    const open = await submitInvestorInterest(db, ask({ email: "open@example.it" }), { ip: "4.4.4.5" }, new Date(Date.now() - 400 * 864e5));
    await closeInvestor(db, javad, old.id);
    expect(await forgetOldInvestorInterests(db, new Date(Date.now() - 365 * 864e5))).toBe(1);
    const [o] = await db.select().from(investorInterests).where(eq(investorInterests.id, open.id));
    expect(o.email).toBe("open@example.it");
    expect((await investorBoard(db)).total).toBe(3);
  });
});

describe("live numbers", () => {
  it("shows build numbers always and hides traction below its first milestone", async () => {
    const m = await investorMetrics(db, { hubs: 2, solutions: 0 });
    const ids = m.map((x) => x.id);
    expect(ids).toEqual(expect.arrayContaining(["hubs", "processes", "languages"]));
    expect(ids).not.toContain("paying");
    expect(ids).not.toContain("personas");
    expect(ids).not.toContain("solutions");
  });
});
