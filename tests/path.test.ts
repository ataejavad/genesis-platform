import { describe, expect, it } from "vitest";
import { CORE_PROCESSES, PATH, automationScore, levelFor, nextLevel, pathCopy } from "@/config/path";
import { LEVELS } from "@/config/site-structure";
import { checkupIndustries, computeReport, loadCheckupDef, processScores } from "@/server/checkup";

// One AI transformation path (Javad 2026-12-13): L0 free check-up … L5 Persona (paid), measured on 12 core processes.
describe("the AI transformation path", () => {
  it("has six levels, one framework for the whole site", () => {
    expect(PATH.map((l) => l.level)).toEqual(["L0", "L1", "L2", "L3", "L4", "L5"]);
    expect(LEVELS.map((l) => l.id)).toEqual(PATH.map((l) => l.id));
    expect(PATH.filter((l) => l.free).map((l) => l.id)).toEqual(["checkup"]);
    expect(PATH.at(-1)).toMatchObject({ id: "persona", level: "L5" });
    expect(PATH.at(-1)!.free).toBeFalsy();
    expect(PATH.filter((l) => l.recommended).map((l) => l.level)).toEqual(["L3"]);
    expect(CORE_PROCESSES).toHaveLength(12);
  });

  it("every level is filled in all four languages", () => {
    const keys = ["name", "desc", "processes", "depth", "connected", "owner", "example", "result", "work", "duration", "exit"] as const;
    for (const l of PATH) for (const k of keys) for (const lang of ["en", "it", "de", "fa"] as const) expect(l[k][lang], `${l.id}.${k}.${lang}`).toBeTruthy();
    for (const lang of ["en-gb", "it-it", "de-de", "fa-ir"]) expect(Object.values(pathCopy(lang)).every(Boolean)).toBe(true);
  });

  it("score = points ÷ 36; level = processes at depth 2+; Persona only with a live Persona", () => {
    const at = (n: number, depth = 2) => CORE_PROCESSES.map((p, i) => ({ id: p.id, depth: i < n ? depth : 0 }));
    expect(automationScore(at(12, 3))).toBe(100);
    expect(automationScore(at(6, 2))).toBe(33);
    expect(levelFor(at(0)).level).toBe("L0");
    expect(levelFor(at(1)).level).toBe("L1");
    expect(levelFor(at(3)).level).toBe("L2");
    expect(levelFor(at(6)).level).toBe("L3");
    expect(levelFor(at(12)).level).toBe("L4");
    expect(levelFor(at(12), true).level).toBe("L5");
    expect(levelFor(at(12, 1)).level).toBe("L0");
    expect(nextLevel(at(1))).toMatchObject({ level: { level: "L2" }, more: 2 });
  });
});

describe("automation score in the free check-up", () => {
  it("every industry's check-up asks the two process questions and reports a score", () => {
    for (const industry of checkupIndustries()) {
      const def = loadCheckupDef(industry)!;
      const ids = def.questions.map((q) => q.id);
      expect(ids.slice(-2), industry).toEqual(["auto", "software"]);
      expect(def.questions.at(-1)!.options).toHaveLength(13);
    }
    const answers = { work: ["heatpump"], team: "m", missedCalls: "mid", jobValue: "mid", office: "mid", incentives: "some", hourly: "mid", auto: ["p-invoice", "p-answer", "p-quote"], software: ["p-plan", "none"] };
    expect(processScores(answers).filter((p) => p.depth > 0)).toHaveLength(4);
    const r = computeReport(loadCheckupDef("installers")!, answers, { country: "IT", lang: "it", locale: "it-it" });
    expect(r.automation).toMatchObject({ score: Math.round(7 / 36 * 100), level: "L2", next: { level: "L3", more: 3 } });
    // the trade's words for a process come from the data file
    expect(loadCheckupDef("installers")!.questions.at(-1)!.options.find((o) => o.id === "p-quote")!.label.it).toBe("Preventivi per gli impianti");
    // answers before the process questions existed still compute
    const old = computeReport(loadCheckupDef("installers")!, { work: ["heatpump"], team: "m", missedCalls: "mid", jobValue: "mid", office: "mid", incentives: "some", hourly: "mid" }, { country: "IT", lang: "en", locale: "en-gb" });
    expect(old.automation).toMatchObject({ score: 0, level: "L0" });
  });
});
