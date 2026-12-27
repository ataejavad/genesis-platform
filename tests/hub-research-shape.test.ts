import { describe, expect, it } from "vitest";
import { normalise } from "@/agents/hub-research";

describe("hub research answer shape", () => {
  it("repairs pains written as a sentence or a bare language map, and keeps the rest for the check", () => {
    expect(normalise({ pains: ["a", { it: "b", en: "b" }, { pain: { en: "c" } }] })).toEqual({
      pains: [{ text: { en: "a" }, sources: [] }, { text: { it: "b", en: "b" }, sources: [] }, { pain: { en: "c" }, text: { en: "c" }, sources: [] }],
    });
  });
});
