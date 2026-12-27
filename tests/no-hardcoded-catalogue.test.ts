import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

/*
 * Javad 2026-12-11 (very important): industries and countries are DATA ROWS, never code. One industry template is
 * copied per industry × country as a row in `industries` / `industry_sites`; the hub factory fills research,
 * translations and pages. This guard fails the build when a list of industries, NACE codes, sites or hub text
 * comes back into src/ or app/.
 *
 * Allowed: sample data in src/mock (demo pages), tests, data/ (taxonomy + research files), drizzle/ (seed rows),
 * comments. Law facts (EU member states for VAT/VIES) and the market-selection engine's own scan list are listed
 * below with the reason; add an exception only with a reason.
 */
function files(dir: string): string[] {
  return readdirSync(dir).flatMap((f) => {
    const p = path.join(dir, f);
    return statSync(p).isDirectory() ? (f === "node_modules" ? [] : files(p)) : /\.(ts|tsx)$/.test(f) ? [p] : [];
  });
}

const sourceFiles = [...files("src"), ...files("app"), ...files("scripts")].filter((f) => !f.startsWith(path.join("src", "mock")));

/** strip // and /* comments so examples in documentation don't count */
const strip = (s: string) => s.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:"'`\\])\/\/.*$/gm, "$1");

const EXCEPTIONS: Record<string, string> = {
  "src/server/vies.ts": "EU member states: VAT law, not our market list",
  "src/server/market-selection/regulations.ts": "EU member states and the NACE scope of each EU law (NIS2, CSRD …): legal facts",
  "src/config/jurisdictions.ts": "contract law packs: legal templates a lawyer reviews, versioned in Git by design",
  "src/server/market-selection/criteria.ts": "countries the market-selection agents scan and the divisions we never sell to; their output ranks markets, it does not create sites",
};

/** demo fixtures (fake companies for the demo logins and ?as=demo); they name a seeded industry on purpose */
const DEMO = new Set(["scripts/demo-delivery.ts", "scripts/demo-portal.ts", "src/ui/site/visitor.ts"]);

/** industry slugs seeded by the catalogue migration: none of them may be named in code */
function seededSlugs() {
  const sql = readdirSync("drizzle").filter((f) => f.endsWith(".sql")).map((f) => readFileSync(path.join("drizzle", f), "utf8")).join("\n");
  return [...sql.matchAll(/INSERT INTO "industries" \([^)]*\) VALUES \('([a-z0-9-]+)'/g)].map((m) => m[1]);
}

describe("industries and countries live in the database, not in code", () => {
  const src = sourceFiles.map((f) => ({ f, s: strip(readFileSync(f, "utf8")) }));

  it("the old hard-coded lists are gone", () => {
    const banned = [/\bPLANNED_SITES\b/, /\bINDUSTRY_WORDS\b/, /\bindustryWords\b/, /export const (industries|sectors|liveIndustries)\s*[:=]/];
    expect(src.flatMap(({ f, s }) => banned.filter((b) => b.test(s)).map((b) => `${f}: ${b}`))).toEqual([]);
  });

  it("no industry slug is named in code", () => {
    const slugs = seededSlugs();
    expect(slugs.length).toBeGreaterThan(0);
    const bad = src.filter(({ f }) => !DEMO.has(f)).flatMap(({ f, s }) => slugs.filter((x) => new RegExp(`["'\`]${x}["'\`]`).test(s)).map((x) => `${f}: "${x}"`));
    expect(bad).toEqual([]);
  });

  it("no list of NACE codes in code", () => {
    const list = /\[\s*["'][A-U]?\d{2}(\.\d{1,2})?["']\s*,\s*["'][A-U]?\d{2}(\.\d{1,2})?["']/;
    expect(src.filter(({ f, s }) => !EXCEPTIONS[f] && list.test(s)).map(({ f }) => f)).toEqual([]);
  });

  it("no list of country codes in code (except law facts)", () => {
    const list = /\[\s*["'][A-Z]{2}["']\s*,\s*["'][A-Z]{2}["']/;
    expect(src.filter(({ f, s }) => !EXCEPTIONS[f] && list.test(s)).map(({ f }) => f)).toEqual([]);
  });

  it("no hub text objects in code (overview / pains / law per country)", () => {
    const hub = /\b(overview|law)\s*:\s*\{\s*(en|it|de|fa)\s*:\s*["'`]/;
    expect(src.filter(({ f, s }) => !EXCEPTIONS[f] && hub.test(s)).map(({ f }) => f)).toEqual([]);
  });

  it("no trade page text in code (industry pages read trade packs and research, src/server/trades.ts)", () => {
    // trade words, segments, a day in the trade, levels, lanes: data/trades/<industry>.json → approved trade-pack content
    const trade = /\b(kicker|segments|moments|lede|quoteTitle|glossary|dayName|buyers|suppliers|hero|h1)\s*:\s*(\[\s*\{|\{\s*(en|it|de|fa)\s*:\s*["'`])/;
    const ui = sourceFiles.filter((f) => f.startsWith(path.join("src", "ui", "trade")) || f.startsWith(path.join("app", "(trade)")) || f === path.join("src", "server", "trades.ts") || f === path.join("src", "server", "trade-culture.ts") || f === path.join("src", "config", "trade-copy.ts"));
    expect(ui.length).toBeGreaterThan(3);
    expect(src.filter(({ f, s }) => !EXCEPTIONS[f] && trade.test(s)).map(({ f }) => f)).toEqual([]);
  });

  it("the trade template names no industry, country or trade word (only the chrome dictionary in trade-copy.ts)", () => {
    const tpl = src.filter(({ f }) => f.startsWith(path.join("src", "ui", "trade")) || f.startsWith(path.join("app", "(trade)")));
    const words = /["'`>][^"'`<]*\b(metal\w*|carpenteria|impiant\w*|installer\w*|lamiera|saldatura|CNC|Brescia|Treviso|Italia|Italy)\b/i;
    expect(tpl.filter(({ s }) => words.test(s)).map(({ f }) => f)).toEqual([]);
  });
});
