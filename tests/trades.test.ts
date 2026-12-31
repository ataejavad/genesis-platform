import { afterEach, describe, expect, it } from "vitest";
import { decideApproval, listPendingApprovals } from "@/server/content";
import { loadResearch, type HubDoc } from "@/server/hubs";
import { syncIndustrySites } from "@/server/industry-sites";
import { setSwitch } from "@/server/switches";
import { cultureCheck, packIssues } from "@/server/trade-culture";
import {
  buildTradeDoc, getTradePage, hreflangs, importTradePacks, LIVE_SWITCH, loadPackFiles, nativeLangs, parseMarket,
  sitemapTradeVersions, tradePath, tradeRedirectFor, tradeStatus, type TradePack, type TradeVersion,
} from "@/server/trades";
import { javad, useTestDb } from "./helpers";

/*
 * Industry pages per country × language (2026-12-27): the template reads trade packs (data/trades → approved content)
 * and the country research with its culture profile. Nothing about an industry or a country is code.
 */
const db = useTestDb();
const system = { type: "system", id: "seed" } as const;
const now = new Date("2026-12-27T12:00:00Z");
const packs = loadPackFiles();
const pack = (industry: string) => packs.find((p) => p.industry === industry)!;
const research = loadResearch();
const approveAll = async () => {
  for (let a = (await listPendingApprovals(db))[0]; a; a = (await listPendingApprovals(db))[0]) await decideApproval(db, javad, a.id, "approved");
};
const env = { ...process.env };
afterEach(() => {
  process.env = { ...env };
});

describe("trade packs", () => {
  it("every pack file parses, is written natively in English and at least one more language, and has no blocking issue", () => {
    expect(packs.length).toBeGreaterThanOrEqual(2);
    for (const p of packs) {
      expect(nativeLangs(p)).toContain("en");
      expect(nativeLangs(p).length).toBeGreaterThan(1);
      expect(packIssues(p).filter((i) => i.level === "error")).toEqual([]);
    }
  });

  it("a pack copied from English, with generic phrases or moments out of order is stopped before approval", () => {
    const p = structuredClone(pack(packs[0].industry)) as TradePack;
    const copy = <T extends { en: string }>(t: T): T => ({ ...t, it: t.en });
    p.hero = { h1: copy(p.hero.h1), lede: copy(p.hero.lede), hint: copy(p.hero.hint) };
    p.problem.title = copy(p.problem.title);
    p.check.lede = copy(p.check.lede);
    p.day.moments = [...p.day.moments].reverse();
    p.lanes.lede = { ...p.lanes.lede, en: "We offer cutting-edge solutions for every need" };
    const issues = packIssues(p).filter((i) => i.level === "error").map((i) => i.where);
    expect(issues).toEqual(expect.arrayContaining(["texts", "day", "words"]));
  });

  it("the culture check wants the research, its profile, the trade's own words and licensed pictures", () => {
    const p = pack(packs[0].industry);
    const doc = buildTradeDoc(p, "it")!;
    expect(cultureCheck(doc, null, "IT")[0]).toMatchObject({ level: "error", where: "research" });
    const base = { voice: undefined, media: [] } as unknown as HubDoc;
    expect(cultureCheck(doc, base, "IT")[0]).toMatchObject({ level: "error", where: "culture profile" });
    const voice = {
      address: {}, tone: {}, roles: [], documents: [], trust: [], pictures: { show: {}, avoid: {} }, reviewed: {},
      glossary: [{ term: { it: "parola-che-non-esiste-1" }, means: "", required: true }, { term: { it: "parola-che-non-esiste-2" }, means: "", required: true }, { term: { it: "parola-che-non-esiste-3" }, means: "", required: true }],
      avoid: { it: [doc.hero.h1.split(" ")[0]] },
    };
    const issues = cultureCheck(doc, { ...base, voice, media: [{ slot: "industry.cover", src: "/x.jpg", alt: "x" }] } as unknown as HubDoc, "IT");
    expect(issues.filter((i) => i.level === "error").map((i) => i.where)).toEqual(expect.arrayContaining(["words", "picture /x.jpg"]));
  });
});

describe("addresses and hreflang", () => {
  it("country × language in the address, the trade word in that language", () => {
    expect(parseMarket("it-it")).toEqual({ lang: "it", country: "IT" });
    expect(parseMarket("en-it")).toEqual({ lang: "en", country: "IT" });
    expect(parseMarket("xx")).toBeNull();
    const p = pack(packs[0].industry);
    expect(tradePath("it", "IT", p.slug.it)).toBe(`/it-it/settori/${p.slug.it}`);
    expect(tradePath("en", "IT", p.slug.en, true)).toBe(`/en-it/industries/${p.slug.en}/news`);
  });

  it("hreflang lists only indexable versions, the same set everywhere, x-default = English", () => {
    const v = (lang: string, indexable: boolean) => ({ industry: "x", country: "IT", lang, path: `/${lang}-it/a`, newsPath: `/${lang}-it/a/n`, ready: true, indexable, issues: [] }) as TradeVersion;
    expect(hreflangs([v("it", false)], "https://x")).toBeNull();
    expect(hreflangs([v("it", true), v("en", true), v("de", false)], "https://x")).toEqual({ "it-IT": "https://x/it-it/a", "en-IT": "https://x/en-it/a", "x-default": "https://x/en-it/a" });
  });
});

describe("pages from the database (production)", () => {
  // research with the culture profile read by someone from the trade, as Javad's approval of a reader would leave it
  const reviewed = research.map((r) => (r.voice ? { ...r, voice: { ...r.voice, reviewed: { it: { by: "reader", date: "2026-12-27" }, en: { by: "reader", date: "2026-12-27" } } } } : r));
  const metal = pack(packs[0].industry);

  async function publishEverything() {
    process.env.TRADE_FILES = "0";
    process.env.SITE_INDEXABLE = "1";
    const imported = await importTradePacks(db, system, packs);
    expect(imported.blocked).toEqual([]);
    expect(imported.drafts).toBe(packs.reduce((n, p) => n + nativeLangs(p).length, 0));
    await syncIndustrySites(db, system, now, reviewed);
    await approveAll();
  }

  it("nothing shows before approval, and a page is preview (noindex) until the switch is on", async () => {
    process.env.TRADE_FILES = "0";
    expect(await getTradePage(db, "it-it", metal.slug.it, [], { now })).toBeNull();
    await publishEverything();
    const page = await getTradePage(db, "it-it", metal.slug.it, [], { now });
    expect(page && "pack" in page && page.version).toMatchObject({ ready: true, indexable: false });
    expect(await sitemapTradeVersions(db, now)).toEqual([]);
    expect(await tradeRedirectFor(db, "it-it", metal.industry, "IT")).toBeNull();
  });

  it("with the switch on: indexed, in the sitemap, old hub address moves; another language's word forwards", async () => {
    await publishEverything();
    await setSwitch(db, javad, LIVE_SWITCH, true);
    const page = await getTradePage(db, "it-it", metal.slug.it, [], { now });
    expect(page && "pack" in page && page.version.indexable).toBe(true);
    const sm = await sitemapTradeVersions(db, now);
    expect(sm.map((v) => v.path)).toEqual(expect.arrayContaining([`/it-it/settori/${metal.slug.it}`, `/en-it/industries/${metal.slug.en}`]));
    expect(await tradeRedirectFor(db, "it-it", metal.industry, "IT")).toBe(`/it-it/settori/${metal.slug.it}`);
    expect(await getTradePage(db, "en-it", metal.slug.it, [], { now })).toEqual({ redirect: `/en-it/industries/${metal.slug.en}` });
    expect(await getTradePage(db, "de-it", metal.slug.it, [], { now })).toBeNull();
    const st = await tradeStatus(db, now);
    expect(st.live).toBe(true);
    expect(st.versions.filter((v) => v.indexable).length).toBeGreaterThanOrEqual(4);
  });

  it("a version whose research nobody from the trade has read stays out of search engines", async () => {
    process.env.TRADE_FILES = "0";
    process.env.SITE_INDEXABLE = "1";
    await importTradePacks(db, system, packs);
    await syncIndustrySites(db, system, now, research);
    await approveAll();
    await setSwitch(db, javad, LIVE_SWITCH, true);
    const page = await getTradePage(db, "it-it", metal.slug.it, [], { now });
    expect(page && "pack" in page && page.version).toMatchObject({ ready: true, indexable: false });
  });
});
