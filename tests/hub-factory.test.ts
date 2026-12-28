import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { and, eq } from "drizzle-orm";
import { contentItems, industrySites } from "@/db/schema";
import { decideApproval, listAutoPublished, listPendingApprovals, markChecked, revertAutoPublished } from "@/server/content";
import { saveIndustry, saveSite } from "@/server/catalog";
import { FACTORY, hubFactory, requestResearch } from "@/server/hub-factory";
import { type HubResearch, loadResearch } from "@/server/hubs";
import { setSwitch } from "@/server/switches";
import { AUTO_SWITCH } from "@/server/content-risk";
import type { Translator } from "@/agents/translate";
import { javad, keepCatalog, useTestDb } from "./helpers";

const db = useTestDb();
keepCatalog(db);
const now = new Date("2026-12-01T10:00:00Z");
const base = loadResearch().find((r) => r.industry === "installers" && r.country === "IT")!;

/** "research" = the installers file under the site's own name; `news` lets a test change only the news */
const fakeResearch = (news = base.news) => async (prev: HubResearch) => ({ research: { ...base, industry: prev.industry, country: prev.country, nace: prev.nace, name: prev.name, site: prev.site, hook: { ...base.hook, id: prev.hook.id }, news, researchedAt: "2026-12-01", researcher: "test" } });
const fakeTranslate: Translator = async (lang, items) => ({ texts: items.map((x) => `[${lang}] ${x}`), model: "test" });

const limits = { ...FACTORY };
beforeEach(() => Object.assign(FACTORY, { researchPerRun: 10, translatePerRun: 10 }));
afterEach(() => Object.assign(FACTORY, limits));

async function newSite() {
  await saveIndustry(db, javad, { slug: "bakery", nace: ["C10.71"], name: { en: "Bakeries", it: "Panifici" }, keywords: "panific|bakery" });
  await saveSite(db, javad, { industry: "bakery", country: "IT", label: { en: "Bakeries", it: "Panifici" }, headline: { en: "Fresh bread, less paperwork.", it: "Pane fresco, meno carte." }, locales: ["en-gb", "it-it"] });
}
const pendingBakery = async () => (await listPendingApprovals(db)).filter((a) => a.slug === "hub/bakery/it");

describe("hub factory: one row in, a researched and translated site out", () => {
  it("a new row gets a starter, research, translations and drafts that wait for Javad", async () => {
    await newSite();
    const run = await hubFactory(db, now, { research: fakeResearch(), translate: fakeTranslate });
    expect(run.started).toContain("bakery-IT");
    expect(run.researched).toContain("bakery-IT");
    expect(run.failed).toEqual([]);
    const [row] = await db.select().from(industrySites).where(and(eq(industrySites.industry, "bakery"), eq(industrySites.country, "IT")));
    expect(row.status).toBe("review");
    // a new site always needs a first approval, in every language
    const waiting = (await listPendingApprovals(db)).filter((a) => a.riskReason?.includes("new industry site"));
    expect(waiting.length).toBeGreaterThanOrEqual(2);
    expect((await listAutoPublished(db, 14, now)).length).toBe(0);
  });

  it("approving one language publishes the translations with the same facts", async () => {
    await newSite();
    await hubFactory(db, now, { research: fakeResearch(), translate: fakeTranslate });
    const bakeryPages = await db.select().from(contentItems).where(eq(contentItems.slug, "hub/bakery/it"));
    expect(bakeryPages.length).toBeGreaterThan(0);
    const first = (await listPendingApprovals(db)).find((a) => a.slug === "hub/bakery/it")!;
    await decideApproval(db, javad, first.id, "approved");
    const after = await db.select().from(contentItems).where(eq(contentItems.slug, "hub/bakery/it"));
    expect(after.every((p) => p.status === "published")).toBe(true);
  });

  it("a news-only refresh publishes by itself; Javad can mark it fine or undo it", async () => {
    await newSite();
    await hubFactory(db, now, { research: fakeResearch(), translate: fakeTranslate });
    for (let a = (await listPendingApprovals(db))[0]; a; a = (await listPendingApprovals(db))[0]) await decideApproval(db, javad, a.id, "approved");

    await requestResearch(db, javad, "bakery", "IT", now);
    const fresh = [{ date: "2026-11-30", publisher: "Test", url: "https://example.com/news", title: { en: "New rule" }, takeaway: { en: "What it means" } }] as HubResearch["news"];
    const later = new Date("2026-12-02T10:00:00Z");
    await hubFactory(db, later, { research: fakeResearch(fresh), translate: fakeTranslate });
    const auto = (await listAutoPublished(db, 14, later)).filter((a) => a.slug === "hub/bakery/it");
    expect(auto.length).toBeGreaterThan(0);
    expect(auto[0].reason).toMatch(/news refresh|translation|same facts/);
    expect(await pendingBakery()).toEqual([]);

    await markChecked(db, javad, auto[0].id);
    const undo = await revertAutoPublished(db, javad, auto[0].id, "test");
    expect(undo).toBeTruthy();
  });

  it("changed facts go to Javad even on a live site", async () => {
    await newSite();
    await hubFactory(db, now, { research: fakeResearch(), translate: fakeTranslate });
    for (let a = (await listPendingApprovals(db))[0]; a; a = (await listPendingApprovals(db))[0]) await decideApproval(db, javad, a.id, "approved");
    await requestResearch(db, javad, "bakery", "IT", now);
    const changed = async (prev: HubResearch) => {
      const r = (await fakeResearch()(prev)).research;
      return { research: { ...r, deadlines: r.deadlines.map((d, i) => (i === 0 ? { ...d, date: "2027-03-31" } : d)) } };
    };
    await hubFactory(db, new Date("2026-12-02T10:00:00Z"), { research: changed, translate: fakeTranslate });
    const p = (await listPendingApprovals(db)).filter((a) => a.riskReason?.includes("facts changed"));
    expect(p.length).toBeGreaterThan(0);
  });

  it("with auto-publish switched off everything waits for Javad", async () => {
    await setSwitch(db, javad, AUTO_SWITCH, false);
    await newSite();
    await hubFactory(db, now, { research: fakeResearch(), translate: fakeTranslate });
    for (let a = (await listPendingApprovals(db))[0]; a; a = (await listPendingApprovals(db))[0]) await decideApproval(db, javad, a.id, "approved");
    await requestResearch(db, javad, "bakery", "IT", now);
    const fresh = [{ date: "2026-11-30", publisher: "Test", url: "https://example.com/n2", title: { en: "Another rule" }, takeaway: { en: "Impact" } }] as HubResearch["news"];
    await hubFactory(db, new Date("2026-12-02T10:00:00Z"), { research: fakeResearch(fresh), translate: fakeTranslate });
    expect((await listPendingApprovals(db)).some((a) => a.riskReason?.includes("switched off"))).toBe(true);
  });

  it("a failed research keeps the old content and retries next hour (a new site has no page yet)", async () => {
    await newSite();
    const run = await hubFactory(db, now, { research: async () => { throw new Error("429 quota"); }, translate: fakeTranslate });
    expect(run.failed.some((f) => f.startsWith("bakery-IT"))).toBe(true);
    const [row] = await db.select().from(industrySites).where(and(eq(industrySites.industry, "bakery"), eq(industrySites.country, "IT")));
    expect(row.lastError).toMatch(/429/);
    expect(row.nextResearchAt?.getTime()).toBe(now.getTime() + 3600_000);
  });
});
