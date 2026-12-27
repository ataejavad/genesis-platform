import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { and, eq } from "drizzle-orm";
import { afterEach, describe, expect, it } from "vitest";
import { events, industrySites } from "@/db/schema";
import { listIndustriesRaw } from "@/server/catalog";
import { adminIndustryCommand, countryIn, startIndustry, startRequestedIndustries, undoIndustryStart } from "@/server/industry-intake";
import type { IntakeGuess } from "@/agents/industry-intake";
import { setLlmForTests } from "@/providers/llm";
import { mockLlm } from "@/providers/llm/mock";
import { javad, keepCatalog, useTestDb } from "./helpers";

/* Start an industry from one sentence (Javad 2026-12-27): no form to fill, nothing public before approval. */
const db = useTestDb();
keepCatalog(db);
const now = new Date("2026-12-27T20:00:00Z");
const bakery: IntakeGuess = { existing: null, slug: "bakeries", nace: ["C10.71"], name: { en: "Bakeries", it: "Panifici", fa: "نانوایی" }, headline: { en: "Orders and HACCP papers without the evening paperwork.", it: "Ordini e HACCP senza le carte della sera." }, country: "IT", keywords: "bakery|panific|bäcker" };
const read = (g: Partial<IntakeGuess> = {}) => async () => ({ ...bakery, ...g });
const site = async (industry: string, country: string) => (await db.select().from(industrySites).where(and(eq(industrySites.industry, industry), eq(industrySites.country, country))))[0];
afterEach(() => setLlmForTests(null));

describe("one sentence starts an industry", () => {
  it("finds the country in any of our languages (Intl names, no list in code)", () => {
    expect(countryIn("نانوایی، ایتالیا")).toBe("IT");
    expect(countryIn("panifici in Italia")).toBe("IT");
    expect(countryIn("Bäckereien in Deutschland")).toBe("DE");
    expect(countryIn("bakeries")).toBeNull();
  });

  it("creates the industry and the site (English + the country's language), asks for research now, and records it", async () => {
    const r = await startIndustry(db, javad, "نانوایی، ایتالیا", { read: read(), now });
    expect(r).toMatchObject({ industry: "bakeries", country: "IT", newIndustry: true, newSite: true, locales: ["en-gb", "it-it"] });
    expect((await listIndustriesRaw(db)).find((i) => i.slug === "bakeries")).toMatchObject({ nace: ["C10.71"], status: "planned" });
    expect(await site("bakeries", "IT")).toMatchObject({ status: "researching", nextResearchAt: now, locales: ["en-gb", "it-it"] });
    const [e] = await db.select().from(events).where(eq(events.type, "industry.started"));
    expect(e.payload).toMatchObject({ industry: "bakeries", country: "IT", text: "نانوایی، ایتالیا" });
  });

  it("never adds a duplicate: the same trade again only asks for research; another country adds one site", async () => {
    await startIndustry(db, javad, "bakeries, Italy", { read: read(), now });
    const again = await startIndustry(db, javad, "panifici Italia", { read: read({ existing: "bakeries" }), now });
    expect(again).toMatchObject({ newIndustry: false, newSite: false });
    expect(again.summary).toMatch(/already there/);
    const de = await startIndustry(db, javad, "Bäckereien in Deutschland", { read: read({ existing: "bakeries", country: "DE" }), now });
    expect(de).toMatchObject({ newIndustry: false, newSite: true, locales: ["en-gb", "de-de"] });
  });

  it("refuses a NACE code that does not exist, and a sentence without a country", async () => {
    await expect(startIndustry(db, javad, "bakeries, Italy", { read: read({ nace: ["C10.99"] }), now })).rejects.toThrow(/NACE/);
    await expect(startIndustry(db, javad, "bakeries", { read: read({ country: "" }), now })).rejects.toThrow(/which country/);
  });

  it("without a model: a trade we have is still understood from our keywords; a new trade asks for the model", async () => {
    const r = await startIndustry(db, javad, "impianti termoidraulici in Germania", { now });
    expect(r).toMatchObject({ industry: "installers", country: "DE" });
    await expect(startIndustry(db, javad, "panifici in Italia", { now })).rejects.toThrow(/needs the AI model/);
  });

  it("undo pauses what the sentence created; the founder's chat does the same with /industry and /undo", async () => {
    setLlmForTests(mockLlm(() => JSON.stringify(bakery)));
    expect(await adminIndustryCommand(db, "42", "ciao")).toBeNull();
    const answer = await adminIndustryCommand(db, "42", "/industry نانوایی، ایتالیا");
    expect(answer).toMatch(/Bakeries \(C10.71\) · IT[\s\S]*\/undo bakeries IT/);
    await undoIndustryStart(db, javad, "bakeries", "IT");
    expect((await site("bakeries", "IT")).status).toBe("paused");
    expect((await listIndustriesRaw(db)).find((i) => i.slug === "bakeries")?.status).toBe("paused");
  });

  it("requests waiting as data start once per id", async () => {
    const dir = mkdtempSync(path.join(tmpdir(), "req-"));
    writeFileSync(path.join(dir, "a.json"), JSON.stringify([{ id: "r1", text: "panifici in Italia" }]));
    expect((await startRequestedIndustries(db, javad, dir, read())).started).toHaveLength(1);
    expect((await startRequestedIndustries(db, javad, dir, read())).started).toHaveLength(0);
  });
});

describe("a row added by hand is reused", () => {
  it("same trade under a near slug or the same NACE class: no second industry, only the missing site", async () => {
    const { saveIndustry } = await import("@/server/catalog");
    await saveIndustry(db, javad, { slug: "bakery", nace: ["C10.71"], name: { en: "Bakery" } });
    const r = await startIndustry(db, javad, "bakery, Italy", { read: read(), now });
    expect(r).toMatchObject({ industry: "bakery", newIndustry: false, newSite: true });
    expect((await listIndustriesRaw(db)).filter((i) => i.nace.includes("C10.71"))).toHaveLength(1);
  });
});
