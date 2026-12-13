import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

/*
 * Javad 2026-12-13: the mother site is generic. Industry × country content (trade names, a trade's deadlines, incentives,
 * news, "let us handle these for installers") belongs only on that industry's hub. A visitor's industry may show on a
 * mother page in ONE labelled slot (the header strip "For Installers · open your hub", with "why am I seeing this"), never
 * as page sections. This guard fails the build when a mother page renders the personalised sections again, or when the
 * mother site's words name a trade from the catalogue.
 */
function files(dir: string): string[] {
  return readdirSync(dir).flatMap((f) => {
    const p = path.join(dir, f);
    return statSync(p).isDirectory() ? files(p) : [p];
  });
}

const SITE = path.join("app", "(site)", "[locale]");
/** pages that belong to one industry (its hub, its solution pages) or to one company: they may be specific */
const SPECIFIC = [path.join(SITE, "hub"), path.join(SITE, "for"), path.join(SITE, "market", "[slug]"), path.join(SITE, "company"), path.join(SITE, "checkup", "r"), path.join(SITE, "persona", "marketplace", "[slug]")];
const motherPages = files(SITE).filter((f) => f.endsWith("page.tsx") && !SPECIFIC.some((d) => f.startsWith(d + path.sep)));

/** the words of the mother site's pages (hub-only and example-listing dictionaries are not here) */
const MOTHER_COPY = ["structure-copy", "site-copy", "transformation-copy", "scouting-copy", "services-copy", "future", "persona-copy", "buy-sell-copy", "custom-copy", "path", "journey-copy"].map((n) => path.join("src", "config", `${n}.ts`));

/** every trade name we have: the catalogue rows (all languages) and the hub research labels */
function tradeNames() {
  const sql = readdirSync("drizzle").filter((f) => f.endsWith(".sql")).map((f) => readFileSync(path.join("drizzle", f), "utf8")).join("\n");
  const names = new Set<string>();
  for (const m of sql.matchAll(/INSERT INTO "industries" \([^)]*\) VALUES \('[a-z0-9-]+','[^']*',ARRAY\[[^\]]*\]::text\[\],ARRAY\[[^\]]*\]::text\[\],'(\{[^']*\})'/g)) {
    for (const v of Object.values(JSON.parse(m[1]) as Record<string, string>)) names.add(v);
  }
  const research = path.join("data", "hubs", "research");
  for (const f of files(research).filter((x) => x.endsWith(".json"))) {
    const j = JSON.parse(readFileSync(f, "utf8")) as { name?: Record<string, string>; site?: { label?: Record<string, string> } };
    for (const o of [j.name, j.site?.label]) for (const v of Object.values(o ?? {})) names.add(String(v).split(/[:(]/)[0].trim());
  }
  return [...names].filter((n) => n.length > 3);
}

const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

describe("the mother site is generic (industry × country content only on hubs)", () => {
  it("finds the mother pages and the trade names", () => {
    expect(motherPages).toContain(path.join(SITE, "page.tsx"));
    expect(tradeNames().length).toBeGreaterThan(3);
  });

  it("no mother page renders the personalised sections (they live on the hub)", () => {
    const banned = [/@\/config\/foryou-copy/, /\bForYouCards\b/, /\bforYou\(/, /\bPersonalHome\b/];
    const bad = motherPages.flatMap((f) => banned.filter((b) => b.test(readFileSync(f, "utf8"))).map((b) => `${f}: ${b}`));
    expect(bad).toEqual([]);
  });

  it("the home page looks the same for every visitor", () => {
    const home = readFileSync(path.join(SITE, "page.tsx"), "utf8");
    expect(home).not.toMatch(/\b(currentVisitor|visitorIndustry)\(/);
    expect(home).toMatch(/\.filter\(companyWide\)/);
  });

  it("no default industry: a visitor without a signal never gets one picked for them", () => {
    const bad = motherPages.filter((f) => /live\w*\.length === 1 \? live\w*\[0\]/.test(readFileSync(f, "utf8")));
    expect(bad).toEqual([]);
  });

  it("the mother site's words name no trade", () => {
    const names = tradeNames();
    const bad = MOTHER_COPY.flatMap((f) => {
      const s = readFileSync(f, "utf8");
      return names.filter((n) => new RegExp(`(?<!\\p{L})${esc(n)}(?!\\p{L})`, "iu").test(s)).map((n) => `${f}: "${n}"`);
    });
    expect(bad).toEqual([]);
  });
});
