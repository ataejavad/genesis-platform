import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { decideApproval, listPendingApprovals } from "@/server/content";
import { saveIndustry, saveSite } from "@/server/catalog";
import { FACTORY, factoryWorkWaiting, hubFactory } from "@/server/hub-factory";
import { type HubResearch, loadResearch } from "@/server/hubs";
import { getTradePage, loadPackFiles, textsOf, type TradePack } from "@/server/trades";
import { PACK_WRITER, type PackWriterInput, writeTradePack } from "@/agents/trade-pack-writer";
import type { Translator } from "@/agents/translate";
import { setLlmForTests } from "@/providers/llm";
import { mockLlm } from "@/providers/llm/mock";
import { javad, keepCatalog, useTestDb } from "./helpers";

/*
 * A new industry from one cockpit row (2026-12-27): row → starter → research with culture profile → translations →
 * hub pages → the trade-pack writer drafts the industry page natively per language → checks → Javad approves → page.
 * No model is connected in tests: the model's ANSWER is a stand-in (the installers pack under the new industry's
 * name); the prompt, parsing, checks, repair round, drafts, approval and the page are the real code.
 */
const db = useTestDb();
keepCatalog(db);
const now = new Date("2026-12-27T10:00:00Z");
const files = loadPackFiles();
const installers = files.find((p) => p.industry === "installers")!;
const metal = files.find((p) => p.industry === "metal")!;
const base = loadResearch().find((r) => r.industry === "installers" && r.country === "IT")!;

const fakeResearch = async (prev: HubResearch) => ({ research: { ...base, industry: prev.industry, country: prev.country, nace: prev.nace, name: prev.name, site: prev.site, hook: { ...base.hook, id: prev.hook.id }, researchedAt: "2026-12-27", researcher: "test" } });
const fakeTranslate: Translator = async (lang, items) => ({ texts: items.map((x) => `[${lang}] ${x}`), model: "test" });
/** the stand-in model answer: a pack for the new industry (structure and words of a real approved pack) */
const answer = (over: (p: TradePack) => TradePack = (p) => p) => "```json\n" + JSON.stringify(over({ ...structuredClone(installers), industry: "x", slug: { en: "bakeries", it: "panifici" }, media: [], example: undefined })) + "\n```";

const limits = { ...FACTORY };
beforeEach(() => {
  Object.assign(FACTORY, { researchPerRun: 10, translatePerRun: 10, packsPerRun: 1 });
  PACK_WRITER.englishOnly = false;
});
afterEach(() => {
  PACK_WRITER.englishOnly = true;
  Object.assign(FACTORY, limits);
  setLlmForTests(null);
});

async function newIndustry() {
  await saveIndustry(db, javad, { slug: "bakery", nace: ["C10.71"], name: { en: "Bakeries", it: "Panifici" }, keywords: "panific|bakery" });
  await saveSite(db, javad, { industry: "bakery", country: "IT", label: { en: "Bakeries", it: "Panifici" }, headline: { en: "Fresh bread, less paperwork.", it: "Pane fresco, meno carte." }, locales: ["en-gb", "it-it"] });
}
const approveAll = async () => {
  for (let a = (await listPendingApprovals(db))[0]; a; a = (await listPendingApprovals(db))[0]) await decideApproval(db, javad, a.id, "approved");
};
// the reference shown to the model is another trade (metal) than the stand-in answer copies (installers)
const writer = (input: PackWriterInput) => writeTradePack({ ...input, reference: metal });
const shared = textsOf(metal).map((t) => t.en).filter((t) => textsOf(installers).some((x) => x.en === t));

describe("trade-pack writer", () => {
  it("in the test phase the pack is written in English only (Javad 2026-12-31)", async () => {
    PACK_WRITER.englishOnly = true;
    const m = mockLlm(() => answer());
    setLlmForTests(m);
    const input: PackWriterInput = { industry: { slug: "bakery", name: { en: "Bakeries" }, nace: ["C10.71"] }, research: [{ ...base, industry: "bakery" }], langs: ["it"], reference: metal, shared, services: [...new Set(files.flatMap((p) => p.day.moments.map((x) => x.service.ref)))] };
    await writeTradePack(input);
    expect(m.calls).toHaveLength(1);
    expect(m.calls[0].messages[0].content).toContain("exactly these languages: en.");
  });

  it("a language the answer left out is written in its own call with that language's trade words", async () => {
    // the answer has English only; the second call gets the numbered English texts and answers {"1": …}
    const enOnly = answer((p) => JSON.parse(JSON.stringify(p, (k, v) => (v && typeof v === "object" && !Array.isArray(v) && typeof v.en === "string" && Object.values(v).every((x) => typeof x === "string") ? { en: v.en } : v))));
    const m = mockLlm((req) => {
      const c = req.messages[0].content as string;
      if (!c.startsWith('You write the "it" version')) return enOnly;
      const n = (c.match(/^\d+\. /gm) ?? []).length;
      // the Italian texts the trade would write: reuse the real Italian installers texts in order
      const it = textsOf(installers).map((t) => (t as Record<string, string>).it);
      return JSON.stringify(Object.fromEntries(Array.from({ length: n }, (_, i) => [String(i + 1), it[i] ?? "testo"])));
    });
    setLlmForTests(m);
    const input: PackWriterInput = { industry: { slug: "bakery", name: { en: "Bakeries" }, nace: ["C10.71"] }, research: [{ ...base, industry: "bakery" }], langs: ["it"], reference: metal, shared, services: [...new Set(files.flatMap((p) => p.day.moments.map((x) => x.service.ref)))] };
    const r = await writeTradePack(input);
    const fill = m.calls.find((c) => (c.messages[0].content as string).startsWith('You write the "it" version'))!.messages[0].content as string;
    expect(fill).toContain(base.voice!.glossary.find((g) => g.term.it)!.term.it);
    expect(textsOf(r.pack).every((t) => (t as Record<string, string>).it)).toBe(true);
  });

  it("prompt carries the culture profile and the allowed services; the model cannot set pictures, scene or industry", async () => {
    const m = mockLlm(() => answer((p) => ({ ...p, scene: "drawing-to-part", media: [{ slot: "trade.hero", src: "https://x.test/a.jpg", alt: { en: "a" }, licence: "none", credit: "x", sourceUrl: "https://x.test", countries: ["DE"] }] })));
    setLlmForTests(m);
    const input: PackWriterInput = { industry: { slug: "bakery", name: { en: "Bakeries" }, nace: ["C10.71"] }, research: [{ ...base, industry: "bakery" }], langs: ["it"], reference: metal, shared, services: [...new Set(files.flatMap((p) => p.day.moments.map((x) => x.service.ref)))] };
    const r = await writeTradePack(input);
    const prompt = m.calls[0].messages[0].content;
    for (const g of base.voice!.glossary.filter((x) => x.required)) expect(prompt).toContain(g.term.it);
    expect(prompt).toContain("phone-agent");
    expect(r.pack).toMatchObject({ industry: "bakery", scene: "general", media: [] });
    expect(r.rounds).toBe(1);
  });

  it("a generic or copied answer gets one repair round with the reasons; a second bad answer is refused", async () => {
    const bad = answer((p) => ({ ...p, hero: { ...p.hero, lede: { en: "Innovative solutions for every bakery.", it: "Soluzioni innovative per ogni panificio." } } }));
    const m = mockLlm((req) => (m.calls.length === 1 ? bad : answer()));
    setLlmForTests(m);
    const input: PackWriterInput = { industry: { slug: "bakery", name: { en: "Bakeries" }, nace: ["C10.71"] }, research: [{ ...base, industry: "bakery" }], langs: ["it"], reference: metal, shared, services: ["phone-agent", "quote-agent", "incentive-docs", "field-reports", "compliance-pack", "followup-agent"] };
    const r = await writeTradePack(input);
    expect(r.rounds).toBe(2);
    expect(m.calls[1].messages[0].content).toMatch(/failed these checks[\s\S]*innovative solutions/i);
    // copying the reference trade is refused too
    setLlmForTests(mockLlm(() => "```json\n" + JSON.stringify({ ...metal, industry: "x", slug: { en: "bakeries", it: "panifici" } }) + "\n```"));
    await expect(writeTradePack({ ...input, services: [...input.services, "drawing-quote", "customer-finding"] })).rejects.toThrow(/copied from the reference trade/);
  });
});

describe("hub factory step 5: a third industry from one row", () => {
  it("row → research with profile → pack drafted → nothing public until Javad approves → the page renders in Italian and English", async () => {
    await newIndustry();
    FACTORY.packsPerRun = 5;
    setLlmForTests(mockLlm(() => answer()));
    const run = await hubFactory(db, now, { research: fakeResearch, translate: fakeTranslate, writePack: writer });
    // the seeded glass rows also need German: the stand-in answer has none, so the language check refuses that pack
    expect(run.failed.filter((f) => !f.startsWith("glass pack"))).toEqual([]);
    expect(run.failed.find((f) => f.startsWith("glass pack"))).toMatch(/not written in this language/);
    expect(run.packs).toEqual(["bakery (en-gb, it-it)"]);
    const pending = (await listPendingApprovals(db)).filter((a) => a.slug === "trade-pack/bakery");
    expect(pending.map((a) => a.locale).sort()).toEqual(["en-gb", "it-it"]);
    expect(pending.every((a) => a.riskReason === "trade-pack pages always need a person")).toBe(true);
    expect(await getTradePage(db, "it-it", "panifici", [], { files: false, now })).toBeNull();

    // the next run writes nothing new while the pack waits
    const again = await hubFactory(db, now, { research: fakeResearch, translate: fakeTranslate, writePack: writer });
    expect(again.packs.filter((x) => x.startsWith("bakery"))).toEqual([]);

    await approveAll();
    const it_ = await getTradePage(db, "it-it", "panifici", [], { files: false, now });
    expect(it_ && "pack" in it_ && it_.version).toMatchObject({ industry: "bakery", country: "IT", lang: "it", ready: true, indexable: false });
    const en = await getTradePage(db, "en-it", "bakeries", [], { files: false, now });
    expect(en && "pack" in en && en.version.path).toBe("/en-it/industries/bakeries");
  });

  it("without a model or a culture profile nothing is written and the reason waits on the row", async () => {
    await newIndustry();
    const run = await hubFactory(db, now, { research: async (p) => ({ research: { ...(await fakeResearch(p)).research, voice: undefined } }), translate: fakeTranslate });
    expect(run.packs).toEqual([]);
    expect(run.waiting).toContain("pack bakery: needs countries researched with a web search and a culture profile");
    expect(run.packs).toEqual([]);
  });

  it("a slow run leaves the pack for the next hour, and the follow-up sees the work waiting", async () => {
    await newIndustry();
    setLlmForTests(mockLlm(() => answer()));
    const slow = async (p: HubResearch) => (await new Promise((r) => setTimeout(r, 30)), fakeResearch(p));
    const run = await hubFactory(db, now, { research: slow, translate: fakeTranslate, writePack: writer, budgetMs: 20 });
    expect(run.packs).toEqual([]);
    expect(await factoryWorkWaiting(db, now)).toBe("trade pack to write");
    FACTORY.packsPerRun = 5;
    const next = await hubFactory(db, now, { research: fakeResearch, translate: fakeTranslate, writePack: writer, budgetMs: 240_000 });
    expect(next.packs.some((p) => p.startsWith("bakery"))).toBe(true);
  });

  it("a researched site without a culture profile gets it in its own smaller step", async () => {
    await newIndustry();
    setLlmForTests(mockLlm(() => answer()));
    const noVoice = async (p: HubResearch) => { const r = await fakeResearch(p); return { research: { ...r.research, voice: undefined } }; };
    const first = await hubFactory(db, now, { research: noVoice, translate: fakeTranslate, writePack: writer });
    expect(first.waiting.some((w) => w.endsWith("(voice)"))).toBe(true);
    const voiced = async (p: HubResearch) => ({ research: { ...p, voice: (await fakeResearch(p)).research.voice } });
    const second = await hubFactory(db, new Date(now.getTime() + 1000), { voice: voiced, translate: fakeTranslate, writePack: writer, force: true });
    expect(second.researched.some((r) => r.endsWith("(voice)"))).toBe(true);
  });
});
