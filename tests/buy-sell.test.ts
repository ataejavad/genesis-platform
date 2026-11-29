import { describe, expect, it } from "vitest";
import { BUY_SELL_HOOKS, buySellCopy, buySellWhat } from "@/config/buy-sell-copy";
import { LOCALES } from "@/config/locales";
import { servicesCopy } from "@/config/services-copy";

const texts = (v: unknown): string[] => (typeof v === "string" ? [v] : Array.isArray(v) ? v.flatMap(texts) : v && typeof v === "object" ? Object.values(v).flatMap(texts) : []);

describe("Buy smarter, get found (service page copy)", () => {
  it("has every language with the same shape", () => {
    const shape = (v: unknown): unknown => (Array.isArray(v) ? v.map(shape) : v && typeof v === "object" ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, shape(x)])) : typeof v);
    const en = shape(buySellCopy("en-gb"));
    for (const locale of Object.keys(LOCALES)) expect(shape(buySellCopy(locale))).toEqual(en);
    const all = shape(servicesCopy("en-gb"));
    for (const locale of Object.keys(LOCALES)) expect(shape(servicesCopy(locale))).toEqual(all);
  });

  it("sells results, not tools: no agent, token or protocol words for customers", () => {
    for (const locale of Object.keys(LOCALES)) {
      for (const t of [...texts(buySellCopy(locale)), ...texts(servicesCopy(locale))]) expect(t).not.toMatch(/\b(agent|agente|token|MCP|API)\b|ایجنت|توکن/i);
    }
  });

  it("names the sign-up in the confirmation email", () => {
    expect(buySellWhat(BUY_SELL_HOOKS.buyer, "it")).toContain("costi fissi");
    expect(buySellWhat(BUY_SELL_HOOKS.seller, "de-de")).toContain("Warteliste");
    expect(buySellWhat("hub-hook", "en")).toBeUndefined();
  });
});
