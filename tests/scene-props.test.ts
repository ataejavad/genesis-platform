import { describe, expect, it } from "vitest";
import { propsFor, propsForStage } from "@/config/scene-props";
import { packPrompt } from "@/agents/trade-pack-writer";
import { loadPackFiles, textsOf } from "@/server/trades";
import { loadResearch } from "@/server/hubs";

/*
 * The engine for any industry × country (Javad 2026-12-31): the opening scene shows the trade's own work without
 * anyone coding a scene, and the writer cannot copy another trade's sentences.
 */
describe("trade page engine, any industry", () => {
  it("picks the trade's objects for each stage from its words, in any language, and keeps the writer's own choice", () => {
    expect(propsFor(["Dough preparation", "Fermentation", "Baking", "Counter display"])).toEqual([["dough", "mixer"], ["dough"], ["oven"], ["counter"]]);
    expect(propsForStage("Consegna ai bar")).toEqual(["van"]);
    expect(propsForStage("Rechnung und Nachweis")).toEqual(["document"]);
    expect(propsForStage("Something unheard of")).toEqual(["crates"]);
    // service trades and haulage (dental practices DE, road haulage GB)
    expect(propsForStage("Treatment")).toEqual(["chair"]);
    expect(propsForStage("Booking")[0]).toBe("calendar");
    expect(propsForStage("Tachograph check")).toEqual(["truck"]);
    expect(propsFor(["a", "b", "c", "d"], [["oven"], [], ["tank", "screen"], ["van"]])).toEqual([["oven"], ["crates"], ["tank", "screen"], ["van"]]);
  });

  it("shows the reference page as a shape only: no sentence of another trade reaches the writer", () => {
    const [metal] = loadPackFiles().filter((p) => p.industry === "metal");
    const research = loadResearch().filter((r) => r.industry === "installers").slice(0, 1);
    const prompt = packPrompt({ industry: { slug: "bakery", name: { en: "Bakeries" }, nace: ["C10.71"] }, research, langs: ["en"], reference: metal, services: ["phone-agent"] }, ["en"]);
    const long = textsOf(metal).map((t) => t.en).filter((t) => t.split(" ").length >= 5);
    expect(long.length).toBeGreaterThan(10);
    for (const t of long) expect(prompt).not.toContain(t);
    expect(prompt).toMatch(/<\d+ words>/);
  });
});
