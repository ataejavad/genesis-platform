import { eq } from "drizzle-orm";
import { afterEach, describe, expect, it } from "vitest";
import { agentRuns, events, leads } from "@/db/schema";
import { setLlmForTests, type Llm } from "@/providers/llm";
import { allowedEur } from "@/agents/site-chat";
import { detectNeeds, faqReply, langOf, safeReply, wantsHuman } from "@/lib/site-chat-rules";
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
