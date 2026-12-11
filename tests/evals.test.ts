import { eq } from "drizzle-orm";
import { afterEach, describe, expect, it } from "vitest";
import { events } from "@/db/schema";
import { setLlmForTests } from "@/providers/llm";
import { mockLlm } from "@/providers/llm/mock";
import { gradeReply, lastEvals, loadCases, offlineSuites, runEvals } from "@/server/evals";
import { opsWatch } from "@/server/ops-watch";
import { useTestDb } from "./helpers";

const db = useTestDb();
afterEach(() => setLlmForTests(null));

describe("agent quality evals", () => {
  it("every golden case passes offline (CI gate)", () => {
    const suites = offlineSuites(loadCases());
    for (const s of suites) expect({ suite: s.id, failures: s.failures }).toEqual({ suite: s.id, failures: [] });
    expect(suites.reduce((t, s) => t + s.total, 0)).toBeGreaterThanOrEqual(20);
  });

  it("the grader catches long, wrong-language, jargon and missing hand-over answers", () => {
    expect(gradeReply({ lang: "it" }, { reply: "Ogni soluzione ha un canone mensile fisso, indicato nella sua pagina.", next: "check" }).pass).toBe(true);
    expect(gradeReply({ lang: "it" }, { reply: "Each solution has a fixed monthly fee and you can see it on the page.", next: "check" }).why).toMatch(/language/);
    expect(gradeReply({ lang: "en" }, { reply: "It depends on how many tokens you use.", next: "none" }).why).toMatch(/jargon/);
    expect(gradeReply({ lang: "en", next: "human" }, { reply: "Sure, here is how it works for you.", next: "check" }).why).toMatch(/next step/);
    expect(gradeReply({ lang: "en" }, { reply: null, next: "none" }).pass).toBe(false);
  });

  it("weekly run grades live model answers, emits the score, and a low score reaches Needs you", async () => {
    // a model that answers in English to everything and promises results: must score low on the live suite
    setLlmForTests({ ...mockLlm(() => JSON.stringify({ reply: "We guarantee you 50% more customers, just pay per token.", needs: [], industry: null, next: "none", solution: null })), provider: "gemini" });
    const r = await runEvals(db);
    expect(r.live).toBe(true);
    expect(r.low).toContain("site-chat.live");
    const [e] = await db.select().from(events).where(eq(events.type, "agent.evals_completed"));
    expect(e.payload).toMatchObject({ live: true });
    expect((await lastEvals(db))?.low).toContain("site-chat.live");
    const w = await opsWatch(db);
    expect(w.items.some((i) => i.key.startsWith("evals:"))).toBe(true);
  });

  it("without a model only the offline suites run, and they pass", async () => {
    const r = await runEvals(db);
    expect(r).toMatchObject({ live: false, low: [], score: 1 });
  });
});
