import { describe, expect, it } from "vitest";
import { normalise, repairShape } from "@/agents/hub-research";
import { starterResearch } from "@/server/industry-sites";
import { termVariants } from "@/server/trade-culture";
import { addressWords, claimIssues, faultyTexts, plainSources, wordingFault, repairPackShape, tidyProps } from "@/agents/trade-pack-writer";
import { extractJson } from "@/providers/llm";
import { loadPackFiles } from "@/server/trades";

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

  it("drops list items that still fail and names them, keeping the rest", () => {
    const base = starterResearch({ industry: "installers", country: "GB", label: { en: "Installers" }, headline: { en: "Installers" } }, ["43.22"]);
    const src = [{ name: "gov.uk", url: "https://www.gov.uk/x", date: "2026-12-01", kind: "official" }];
    const dl = (id: string, offer?: object) => ({ id, tags: ["all"], date: null, title: { en: id }, what: { en: id }, ...(offer ? { offer } : {}), sources: src });
    const raw = JSON.parse(JSON.stringify({ ...base, deadlines: [dl("a", { en: "check" }), dl("b"), dl("c")] }));
    const r = repairShape(raw);
    expect(r.success).toBe(true);
    expect(r.data?.deadlines.map((d) => d.id)).toEqual(["a"]);
    expect(r.dropped).toEqual(["deadlines 2,3"]);
  });

  it("reads a glossary written as a map or with other field names", () => {
    const out = normalise({ country: "IT", voice: { glossary: { "lievito madre": "sourdough starter" } } }) as { voice: { glossary: unknown[] } };
    expect(out.voice.glossary).toEqual([{ term: { it: "lievito madre" }, means: { en: "sourdough starter" } }]);
    const out2 = normalise({ country: "IT", voice: { glossary: [{ word: "forno", meaning: "oven" }] } }) as { voice: { glossary: unknown[] } };
    expect(out2.voice.glossary).toEqual([{ word: "forno", meaning: "oven", term: { it: "forno" }, means: { en: "oven" } }]);
  });

  it("joins a text in one language that came back as a list (glass-DE roles, 2026-12-31)", () => {
    const base = starterResearch({ industry: "glass", country: "DE", label: { en: "Glass" }, headline: { en: "Glass" } }, ["23.1"]);
    const voice = { address: { en: "formal", de: "Sie" }, tone: { en: "plain" }, glossary: ["Isolierglas", "Glaserei", "Aufmaß"].map((w) => ({ term: { de: w }, means: { en: w }, required: true })), roles: [{ en: ["glazier", "fitter"], de: ["Glaser", "Monteur"] }], documents: [{ en: ["quote"], de: ["Angebot"] }], trust: [], avoid: {}, pictures: { show: { en: "workshop" }, avoid: { en: "stock" } } };
    const r = repairShape(JSON.parse(JSON.stringify({ ...base, voice })));
    expect(r.success).toBe(true);
    expect(r.data?.voice?.roles[0]).toEqual({ en: "glazier, fitter", de: "Glaser, Monteur" });
  });

  it("counts a glossary word written with alternatives when the page uses one of them (glass pack, 2026-12-31)", () => {
    expect(termVariants("tempered glass / toughened glass")).toEqual(["tempered glass", "toughened glass"]);
    expect(termVariants("insulating glass unit (IGU) / double glazing")).toEqual(["insulating glass unit (igu)", "insulating glass unit", "igu", "double glazing"]);
    expect(termVariants("lievito madre")).toEqual(["lievito madre"]);
  });

  it("reads roles written as objects with a title and what the person does (glass-DE, second run)", () => {
    const out = normalise({ country: "DE", voice: { roles: [{ title: { en: "glazier", de: "Glaser" }, responsibility: { en: "cuts and fits", de: "schneidet und setzt ein" } }], documents: [{ name: "Aufmaß" }] } }) as { voice: { roles: unknown[]; documents: unknown[] } };
    expect(out.voice.roles).toEqual([{ en: "glazier (cuts and fits)", de: "Glaser (schneidet und setzt ein)" }]);
    expect(out.voice.documents).toEqual([{ en: "Aufmaß" }]);
  });

  it("makes address words plain: accents go, a word without Latin letters uses the English one", () => {
    expect(addressWords({ en: "Glass Processing", it: "vetrerìa", fa: "شیشه‌گری" })).toEqual({ en: "glass-processing", it: "vetreria", fa: "glass-processing" });
  });

  it("keeps one plain source name when the model wrote it per language (bakery pack, third run)", () => {
    const raw = { day: { moments: [{ sources: [{ name: { en: "Istat", it: "Istat (it)" }, url: "https://www.istat.it" }] }] } };
    plainSources(raw);
    expect(raw.day.moments[0].sources[0]).toEqual({ name: "Istat", url: "https://www.istat.it" });
  });

  it("refuses unsourced money and percentages, invented names and promised results (bakery pack, 2026-12-31)", () => {
    const pack = { hero: { h1: { en: "Ovens loaded at dawn." }, lede: { en: "Energy €0.22/kg, target margin 68%, fines from €6,000." } }, problem: { cards: [{ title: { en: "Trattoria La Pergola" }, detail: { en: "Call from Legend Partner about quote 318" } }] }, back: { en: "Zero missed orders from the first week." } };
    const research = [{ deadlines: [{ what: { en: "Fines from 6.000 euro (Ministero della Salute)" } }] }];
    const why = claimIssues(pack as never, research as never).map((i) => `${i.where}: ${i.why}`);
    expect(why[0]).toMatch(/^numbers: .*€0\.22, 68%/);
    expect(why[0]).not.toMatch(/6,000|318/);
    expect(why[1]).toMatch(/^names: .*La Pergola/);
    expect(why[1]).not.toMatch(/Legend Partner/);
    expect(why[2]).toMatch(/^promises: .*Zero missed/);
  });

  it("a text written only in the country's language gets English copied in (dental practices DE)", () => {
    const base = starterResearch({ industry: "dental", country: "DE", label: { en: "Dental" }, headline: { en: "Dental" } }, ["86.23"]);
    const voice = { address: { de: "Sie" }, tone: { en: "plain" }, glossary: ["Zahnersatz", "Prophylaxe", "Recall"].map((w) => ({ term: { de: w }, means: { en: w }, required: true })), roles: [], documents: [], trust: [], avoid: {}, pictures: { show: { en: "practice" }, avoid: { en: "stock" } } };
    const r = repairShape(JSON.parse(JSON.stringify({ ...base, voice })));
    expect(r.success).toBe(true);
    expect(r.data?.voice?.address).toEqual({ de: "Sie", en: "Sie" });
  });

  it("repairs a pack whose texts came as plain strings, and a long answer with a broken quote (bakery, glass)", () => {
    const pack = JSON.parse(JSON.stringify(loadPackFiles().find((p) => p.industry === "metal")!));
    pack.segments[0].stages = pack.segments[0].stages.map((t: { en: string }) => t.en);
    const r = repairPackShape(pack);
    expect(r.success).toBe(true);
    expect(r.data?.segments[0].stages[0]).toHaveProperty("en");
    expect(extractJson('```json\n{"a": "the 12" pipe", "b": 1}\n```')).toEqual({ a: 'the 12" pipe', b: 1 });
  });

  it("scene objects in any form are tidied or left out, never a reason to refuse a pack", () => {
    const raw = { segments: [{ props: { a: ["oven", "dough"], b: "van", c: ["spaceship"], d: ["counter"] } }, { props: ["oven", "x"] }, { props: "nonsense" }] };
    tidyProps(raw as never);
    expect(raw.segments[0].props).toEqual([["oven", "dough"], ["van"], [], ["counter"]]);
    expect(raw.segments[1].props).toBeUndefined();
    expect(raw.segments[2].props).toBeUndefined();
    expect(() => extractJson("")).toThrow(/no JSON in it \(0 chars\)/);
  });

  it("title-case headings are not names; names with a particle, a company form or inside a sentence are", () => {
    const pack = { a: { en: "Traditional Bakeries" }, b: { en: "Cost & Energy Sync" }, c: { en: "What Legend Partner's team sets up" }, d: { en: "Trattoria La Pergola" }, e: { en: "Order for Rossi Panifici Srl" }, f: { en: "Every morning the van leaves for the Bar Centrale with fresh rolls" } };
    const why = claimIssues(pack as never, [] as never).find((i) => i.where === "names")?.why ?? "";
    expect(why).toMatch(/La Pergola/);
    expect(why).toMatch(/Rossi Panifici Srl/);
    expect(why).toMatch(/Bar Centrale/);
    expect(why).not.toMatch(/Traditional Bakeries|Energy Sync|Legend Partner/);
  });

  it("picks only the texts behind wording faults for a targeted rewrite (road haulage, glass 2026-12-31)", () => {
    const pack = { a: { en: "Zero touch dispatch" }, b: { en: "Drivers follow the Working Time Regulations on every trip" }, c: { en: "A seamless link to your yard" }, d: { en: "Loads planned the evening before" } };
    const issues = [...claimIssues(pack as never, [] as never), { level: "error" as const, lang: "en", where: "GB words", why: '"seamless" reads translated or generic in this trade' }];
    expect(issues.every(wordingFault)).toBe(true);
    const { terms, texts } = faultyTexts(pack as never, issues);
    expect(terms).toEqual(expect.arrayContaining(["Working Time Regulations", "seamless"]));
    expect(texts.map((t) => t.en)).toEqual([pack.a.en, pack.b.en, pack.c.en]);
    const generic = { hero: { h1: { en: "Digital services and AI automation for modern dental practices" } }, b: { en: "Recall cards go out on Monday" } };
    const head = claimIssues(generic as never, [] as never);
    expect(head.map((i) => i.where)).toEqual(["headline"]);
    expect(faultyTexts(generic as never, head).texts).toEqual([generic.hero.h1]);
    expect(claimIssues({ hero: { h1: { en: "The drawing comes in. The quote goes out the same day." } } } as never, [] as never)).toEqual([]);
    expect(wordingFault({ level: "error", where: "texts", why: "3 text(s) copied from the reference trade" })).toBe(false);
  });
});
