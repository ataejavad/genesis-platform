import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { organizations } from "@/db/schema";
import { llmFor, llmProviderInfo } from "@/providers/llm";
import { chatAi, chatModel, hideDetails, parseChoice, realPeopleOnFreeModel, setChatModel, unhide } from "@/server/chat-model";
import { opsWatch } from "@/server/ops-watch";
import { createCustomer } from "@/server/portal";
import { useTestDb } from "./helpers";

const db = useTestDb();
const sys = { type: "system", id: "test" } as const;
const freeGemini = { GEMINI_API_KEY: "g-key" } as Record<string, string>;
const paidGemini = { ...freeGemini, GEMINI_PAID_TIER: "1" };
const claude = { ANTHROPIC_API_KEY: "a-key", GEMINI_API_KEY: "g-key" } as Record<string, string>;

describe("chat AI model switch", () => {
  it("builds any provider + model without LLM_PROVIDER", () => {
    expect(llmFor("anthropic", "claude-sonnet-5-5", claude).provider).toBe("anthropic");
    expect(llmFor("gemini", null, claude).provider).toBe("gemini");
    expect(llmProviderInfo("gemini", freeGemini)).toMatchObject({ connected: true, personalDataOk: false });
    expect(llmProviderInfo("gemini", paidGemini).personalDataOk).toBe(true);
    expect(llmProviderInfo("anthropic", freeGemini)).toMatchObject({ connected: false, missing: ["ANTHROPIC_API_KEY"] });
    expect(parseChoice("gemini:gemini-2.5-pro", claude)).toEqual({ provider: "gemini", model: "gemini-2.5-pro" });
    expect(parseChoice("nonsense", { LLM_PROVIDER: "gemini", ...freeGemini }).provider).toBe("gemini");
  });

  it("is on by default with the site provider; free tier answers demo accounts only", async () => {
    expect(await chatModel(db, freeGemini)).toMatchObject({ on: true, provider: "gemini", personalDataOk: false, fromCockpit: false });
    expect(await chatAi(db, { demo: false }, freeGemini)).toBeNull();
    expect(await chatAi(db, { demo: true }, freeGemini)).toMatchObject({ provider: "gemini", hide: true });
    expect(await chatAi(db, { demo: false }, paidGemini)).toMatchObject({ provider: "gemini", hide: false });
  });

  it("switches provider and model from the cockpit setting, and off", async () => {
    await setChatModel(db, sys, { on: true, provider: "anthropic", model: "claude-sonnet-5-5" });
    expect(await chatModel(db, claude)).toMatchObject({ provider: "anthropic", model: "claude-sonnet-5-5", personalDataOk: true, fromCockpit: true });
    expect(await chatAi(db, { demo: false }, claude)).toMatchObject({ provider: "anthropic", hide: false });
    // keys missing → word rules
    expect(await chatAi(db, { demo: true }, freeGemini)).toBeNull();
    await setChatModel(db, sys, { on: false, provider: "anthropic" });
    expect(await chatAi(db, { demo: true }, claude)).toBeNull();
    await expect(setChatModel(db, sys, { on: true, provider: "mock" })).rejects.toThrow(/Unknown/);
  });

  it("hides personal details on a free tier and puts the company name back", () => {
    const known = { company: ["Bianchi Impianti Srl"], people: ["Marco Bianchi"] };
    const t = hideDetails(true, "Marco Bianchi of Bianchi Impianti Srl, marco@bianchi.it, +39 333 1234567, IBAN IT60 X054 2811 1010 0000 0123 456, due 2026-12-15", known);
    expect(t).not.toMatch(/Bianchi|marco@|333|IT60/);
    expect(t).toContain("2026-12-15");
    expect(hideDetails(false, "Marco", known)).toBe("Marco");
    expect(unhide("Ciao [PERSON], per [CUSTOMER] il contratto è pronto.", "Bianchi Impianti")).toBe("Ciao, per Bianchi Impianti il contratto è pronto.");
  });

  it("alerts when a real customer exists while the chat runs on a free model", async () => {
    const saved = { ...process.env };
    Object.assign(process.env, { GEMINI_API_KEY: "g-key", LLM_PROVIDER: "gemini" });
    delete process.env.GEMINI_PAID_TIER;
    try {
      await setChatModel(db, sys, { on: true, provider: "gemini" });
      const c = await db.transaction((tx) => createCustomer(tx, sys, { name: "Verdi Srl", country: "IT", industry: "installers", locale: "it", baselineEur: 1000, email: "v@verdi.test", contactName: "Luca" }, "a-long-test-password"));
      expect((await realPeopleOnFreeModel(db))?.customers).toBeGreaterThan(0);
      const r = await opsWatch(db);
      expect(r.items.some((i) => i.key.startsWith("chat_model_free:"))).toBe(true);
      await db.update(organizations).set({ demo: true }).where(eq(organizations.id, c.org.id));
      expect((await realPeopleOnFreeModel(db))?.customers).toBe(0);
    } finally {
      process.env = saved;
    }
  });
});
