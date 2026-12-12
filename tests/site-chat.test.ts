import { eq } from "drizzle-orm";
import { afterEach, describe, expect, it } from "vitest";
import { agentRuns, events, leads, visitors } from "@/db/schema";
import { setLlmForTests, type Llm } from "@/providers/llm";
import { allowedEur } from "@/agents/site-chat";
import { classifyEntry, detectNeeds, faqReply, langOf, PAIN_LABELS, safeReply, wantsHuman } from "@/lib/site-chat-rules";
import { PER_VISITOR_HOUR, requestHuman, siteChatTurn } from "@/server/site-chat";
import { opsWatch } from "@/server/ops-watch";
import { useTestDb } from "./helpers";

const db = useTestDb();
const ctx = { brand: "Legend Partner", visitor: "11111111-1111-4111-8111-111111111111", ip: "1.2.3.4" };
const ask = (text: string, over: Record<string, unknown> = {}) => ({ locale: "it-it", industry: null, transcript: [{ role: "user", text }], ...over });

let seen: string[] = [];
const fake = (json: unknown): Llm => ({
  provider: "fake",
  model: "fake",
  webSearch: false,
  complete: async (req) => {
    seen.push(req.messages.map((m) => (typeof m.content === "string" ? m.content : "")).join("\n"));
    return { text: JSON.stringify(json), stop: "end", usage: { input: 100, output: 20, searches: 0 }, model: "fake" };
  },
});

afterEach(() => {
  setLlmForTests(null);
  seen = [];
});

describe("site chat rules (no model)", () => {
  it("answers common questions in the visitor's language and spots a request for a person", () => {
    expect(langOf("quanto costa il servizio?", "en")).toBe("it");
    expect(langOf("was kostet das?", "it")).toBe("de");
    expect(langOf("قیمت چقدر است؟", "it")).toBe("fa");
    expect(faqReply("quanto costa?", "it").intent).toBe("price");
    expect(faqReply("posso parlare con una persona?", "it").next).toBe("human");
    expect(wantsHuman("Cos'è Persona?")).toBe(false);
    expect(wantsHuman("I want to talk to a human")).toBe(true);
    expect(detectNeeds("perdiamo chiamate e i preventivi sono lenti")).toEqual(["calls", "quotes"]);
  });

  it("drops answers with prices outside the catalogue or promises, and keeps answers short", () => {
    const ok = allowedEur()[0];
    expect(safeReply(`Parte da €${ok} al mese.`, allowedEur())).toContain(String(ok));
    expect(safeReply("Costa solo 7 euro al mese.", allowedEur())).toBeNull();
    expect(safeReply("We guarantee 30% more jobs.", allowedEur())).toBeNull();
    expect(safeReply("a. ".repeat(400), allowedEur())!.length).toBeLessThanOrEqual(420);
  });
});

describe("site chat turn", () => {
  it("answers with built-in replies when no AI is connected and logs the need on the visitor", async () => {
    const r = await siteChatTurn(db, ask("perdiamo tante chiamate, quanto costa?"), ctx);
    expect(r.by).toBe("rules");
    expect(r.reply.length).toBeGreaterThan(10);
    expect(r.needs).toContain("calls");
    const need = await siteChatTurn(db, ask("Perdiamo chiamate"), ctx);
    expect(need.solution).toBe("phone-agent");
    expect(need.reply).not.toMatch(/\d+\s?%/);
    const [e] = await db.select().from(events).where(eq(events.type, "site_chat.need"));
    expect(e.subjectId).toBe(ctx.visitor);
    expect(JSON.stringify(e.payload)).not.toContain("chiamate"); // no chat text in the event log
    // a visitor with consent (row exists) gets the needs and trade on their record; without a row nothing is created
    await db.insert(visitors).values({ id: ctx.visitor, basis: "all", needs: ["quotes"] });
    await siteChatTurn(db, ask("siamo idraulici e perdiamo chiamate"), ctx);
    const [v] = await db.select().from(visitors).where(eq(visitors.id, ctx.visitor));
    expect(v.needs.sort()).toEqual(["calls", "quotes"]);
    expect(v.industry).toBe("installers");
    await siteChatTurn(db, ask("perdiamo chiamate"), { ...ctx, visitor: "22222222-2222-4222-8222-222222222222" });
    expect(await db.select().from(visitors)).toHaveLength(1);
  });

  it("uses the AI within caps, never sends personal details, and drops invented trades and prices", async () => {
    setLlmForTests(fake({ reply: "Sì: il nostro agente risponde alle chiamate giorno e notte.", needs: ["calls", "bogus"], industry: "moon-mining", next: "solution", solution: "phone-agent" }));
    const r = await siteChatTurn(db, ask("perdo chiamate, scrivetemi a mario.rossi@example.com o al +39 333 1234567"), ctx);
    expect(r.by).toBe("ai");
    expect(r.needs).toEqual(["calls"]);
    expect(r.industry).toBeNull();
    expect(r.solution).toBe("phone-agent");
    expect(seen[0]).not.toContain("mario.rossi@example.com");
    expect(seen[0]).not.toContain("1234567");

    setLlmForTests(fake({ reply: "Costa 9 euro al mese, garantito.", needs: [], industry: null, next: "none", solution: null }));
    const bad = await siteChatTurn(db, ask("quanto costa?"), ctx);
    expect(bad.by).toBe("rules"); // the unsafe answer never reaches the visitor
  });

  it("falls back to built-in answers once a visitor hits the hourly cap", async () => {
    setLlmForTests(fake({ reply: "Ok.", needs: [], industry: null, next: "none", solution: null }));
    await siteChatTurn(db, ask("ciao"), ctx);
    const [run] = await db.select().from(agentRuns).where(eq(agentRuns.agent, "site-chat"));
    await db.insert(agentRuns).values(Array.from({ length: PER_VISITOR_HOUR }, () => ({ agent: "site-chat", action: "turn", ok: true, meta: run.meta })));
    const r = await siteChatTurn(db, ask("ciao"), ctx);
    expect(r.by).toBe("rules");
  });
});

describe("talk to a person", () => {
  it("stores a consented lead, tells Javad and nags after a working day", async () => {
    await requestHuman(db, { type: "system", id: "public-site" }, { email: "Anna@Example.com", locale: "it-it", industry: "installers", needs: ["calls"], consent: true, consentText: "Accetto che Legend Partner conservi la mia email." }, ctx.visitor);
    const [l] = await db.select().from(leads);
    expect(l.hook).toBe("chat-human");
    const [e] = await db.select().from(events).where(eq(events.type, "site_chat.human_requested"));
    expect(JSON.stringify(e.payload)).not.toContain("example.com");
    const later = new Date(Date.now() + 30 * 36e5);
    const items = (await opsWatch(db, later)).items ?? [];
    expect(JSON.stringify(items)).toContain("chat_human:");
    await expect(requestHuman(db, { type: "system", id: "public-site" }, { email: "x@y.it", locale: "it-it", consent: false, consentText: "no" }, null)).rejects.toThrow();
  });
});

describe("hero smart box", () => {
  it("tells a company from a problem", () => {
    expect(classifyEntry("IT01234567890")).toBe("company");
    expect(classifyEntry("Rossi Impianti Srl")).toBe("company");
    expect(classifyEntry("Vetreria Bianchi")).toBe("company");
    expect(classifyEntry("perdiamo troppe chiamate")).toBe("problem");
    expect(classifyEntry("costi software alti")).toBe("problem");
    expect(classifyEntry("Wie bekomme ich mehr Aufträge?")).toBe("problem");
    expect(classifyEntry("مشتری کم داریم")).toBe("problem");
  });

  it("discovers a vague problem with at most two questions, then points to the solution", async () => {
    const t1 = [{ role: "user", text: "Non so da dove iniziare, gli affari vanno male" }];
    const a = await siteChatTurn(db, ask("", { discover: true, entrance: "hero", transcript: t1 }), ctx);
    expect(a.options.length).toBeGreaterThan(1); // which sector?
    const t2 = [...t1, { role: "assistant", text: a.reply }, { role: "user", text: a.options[0] }];
    const b = await siteChatTurn(db, ask("", { discover: true, entrance: "hero", transcript: t2 }), ctx);
    expect(b.options).toContain(PAIN_LABELS.it.calls); // where do you lose time or money?
    const t3 = [...t2, { role: "assistant", text: b.reply }, { role: "user", text: PAIN_LABELS.it.calls }];
    const c = await siteChatTurn(db, ask("", { discover: true, entrance: "hero", transcript: t3 }), ctx);
    expect(c.solution).toBe("phone-agent");
    expect(c.options).toEqual([]);
    // the corner chat never interrogates
    const corner = await siteChatTurn(db, ask("Non so da dove iniziare"), ctx);
    expect(corner.options).toEqual([]);
  });
});
