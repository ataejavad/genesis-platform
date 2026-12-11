import { describe, expect, it } from "vitest";
import { isCapacityError, withFallback } from "@/providers/llm";
import { mockLlm } from "@/providers/llm/mock";
import { signS3 } from "@/providers/storage/s3";
import { analyticsFromEnv } from "@/providers/analytics";
import { sameFigures, translateResearch } from "@/agents/translate";
import { cacheGet, cacheKey, cachePurge, cachePut } from "@/server/llm-cache";
import { usageNumbers, usageWatch, USAGE } from "@/server/usage-watch";
import { useTestDb } from "./helpers";

const db = useTestDb();

const busy = (msg: string) => ({ ...mockLlm(), provider: "gemini", complete: async () => { throw new Error(msg); } });

describe("model router: a second free quota when the first is busy", () => {
  it("quota and busy errors go to the fallback; wrong requests do not", async () => {
    const second = mockLlm(() => "from fallback");
    const l = withFallback(busy("Gemini 429 exceeded your current quota"), second, {});
    expect((await l.complete({ messages: [{ role: "user", content: "hi" }], maxTokens: 10 })).text).toBe("from fallback");
    await expect(withFallback(busy("400 invalid argument"), second, {}).complete({ messages: [{ role: "user", content: "hi" }], maxTokens: 10 })).rejects.toThrow(/400/);
    expect(isCapacityError(new Error("503 high demand"))).toBe(true);
  });

  it("personal data never goes to the fallback unless allowed", async () => {
    const second = mockLlm(() => "x");
    await expect(withFallback(busy("429"), second, {}).complete({ messages: [{ role: "user", content: "hi" }], maxTokens: 10, personalData: true })).rejects.toThrow(/429/);
    expect(second.calls.length).toBe(0);
    await expect(withFallback(busy("429"), second, { LLM_FALLBACK_PERSONAL_DATA: "1" }).complete({ messages: [{ role: "user", content: "hi" }], maxTokens: 10, personalData: true })).resolves.toBeTruthy();
  });
});

describe("translator", () => {
  it("drops a translation whose numbers differ and uses the cache before the model", async () => {
    expect(sameFigures("Deadline 31 March 2027, €1,500", "Scadenza 31 marzo 2027, 1.500 €")).toBe(true);
    expect(sameFigures("€1,500", "1.600 €")).toBe(false);
    const research = { overview: { text: { en: "12,000 firms in 2025" } }, pains: [{ text: { en: "Paperwork" } }] };
    const store = new Map<string, string>([["it|Paperwork", "Burocrazia"]]);
    const cache = { get: async (l: string, en: string) => store.get(`${l}|${en}`) ?? null, put: async (l: string, en: string, t: string) => void store.set(`${l}|${en}`, t) };
    const out = await translateResearch(research, ["it"], async (_l, items) => ({ texts: items.map(() => "13.000 imprese nel 2025"), model: "test" }), cache);
    expect(out.stats).toMatchObject({ cached: 1, dropped: 1, filled: 0 });
    expect((out.research.overview.text as Record<string, string>).it).toBeUndefined();
    expect((out.research.pains[0].text as Record<string, string>).it).toBe("Burocrazia");
  });

  it("the AI cache keeps answers until they expire", async () => {
    const k = cacheKey("translator", "it", "Hello");
    const now = new Date("2026-12-01T00:00:00Z");
    await cachePut(db, k, "translator", "m", "Ciao", 1, now);
    expect(await cacheGet(db, k, now)).toBe("Ciao");
    expect(await cacheGet(db, k, new Date("2026-12-03T00:00:00Z"))).toBeNull();
    expect(await cachePurge(db, new Date("2026-12-03T00:00:00Z"))).toBe(1);
  });
});

describe("free-limit guard", () => {
  it("warns when the database nears its cap", async () => {
    const n = await usageNumbers(db);
    expect(n.dbMb).toBeGreaterThan(0);
    const limit = USAGE.dbLimitMb;
    USAGE.dbLimitMb = Math.max(1, Math.floor(n.dbMb / 0.9));
    try {
      expect((await usageWatch(db)).some((i) => /database/i.test(i.text))).toBe(true);
    } finally {
      USAGE.dbLimitMb = limit;
    }
  });
});

describe("object storage + analytics adapters", () => {
  it("signs requests with AWS Signature V4 (AWS documentation example)", () => {
    const h = signS3("GET", new URL("https://examplebucket.s3.amazonaws.com/?lifecycle"), null, { S3_REGION: "us-east-1", S3_ACCESS_KEY_ID: "AKIAIOSFODNN7EXAMPLE", S3_SECRET_ACCESS_KEY: "wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY" }, new Date("2013-05-24T00:00:00Z"));
    expect(h.authorization).toContain("Signature=fea454ca298b7da1c68078a5d1bdbfbbe0d65c699e0f91ac7a200a0136783543");
  });

  it("analytics: nothing without a key; PostHog EU by default", () => {
    expect(analyticsFromEnv({})).toBeNull();
    expect(analyticsFromEnv({ POSTHOG_KEY: "phc_test" })).toMatchObject({ provider: "posthog", host: "https://eu.i.posthog.com", script: "https://eu-assets.i.posthog.com/static/array.js" });
  });
});
