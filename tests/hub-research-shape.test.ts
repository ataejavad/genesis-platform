import { describe, expect, it } from "vitest";
import { normalise, repairShape } from "@/agents/hub-research";
import { starterResearch } from "@/server/industry-sites";

describe("hub research answer shape", () => {
  it("repairs pains written as a sentence or a bare language map, and keeps the rest for the check", () => {
    expect(normalise({ pains: ["a", { it: "b", en: "b" }, { pain: { en: "c" } }] })).toEqual({
      pains: [{ text: { en: "a" }, sources: [] }, { text: { it: "b", en: "b" }, sources: [] }, { pain: { en: "c" }, text: { en: "c" }, sources: [] }],
    });
  });

  it("turns text slots written as plain strings into English texts, so the check only names real problems", () => {
    const base = starterResearch({ industry: "glass", country: "DE", label: { en: "Glass" }, headline: { en: "Glass" } }, ["23.1"]);
    const raw = JSON.parse(JSON.stringify({ ...base, voice: { address: { en: "formal", de: "Sie" }, tone: "sachlich", glossary: ["Isolierglas", "Glaserei", "Aufmaß"].map((w) => ({ term: { de: w }, means: `${w} (trade word)`, required: true })), roles: [], documents: [], trust: "references from nearby shops", avoid: {}, pictures: { show: ["workshop", "site"], avoid: "stock photos" } } }));
    const r = repairShape(raw);
    expect(r.success).toBe(true);
    expect(r.data?.voice?.glossary[0].means).toEqual({ en: "Isolierglas (trade word)" });
    expect(r.data?.voice?.trust).toEqual([{ en: "references from nearby shops" }]);
    expect(r.data?.voice?.pictures.show).toEqual({ en: "workshop; site" });
  });
});
