import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { events, taxonomyNodes } from "@/db/schema";
import { classifyText, getCatalog, importTaxonomy, saveIndustry, saveSite } from "@/server/catalog";
import { javad, keepCatalog, useTestDb } from "./helpers";

const db = useTestDb();
keepCatalog(db);

const bakery = { slug: "bakery", icon: "🥖", nace: ["C10.71"], apqc: ["3.0"], name: { en: "Bakeries", it: "Panifici" }, keywords: "panific|bakery|bäckerei", status: "idea" };

describe("industry catalogue (industries are rows, not code)", () => {
  it("the NACE Rev. 2.1 tree and APQC are in the database; a second import changes nothing", async () => {
    const nace = await db.select().from(taxonomyNodes).where(eq(taxonomyNodes.scheme, "nace"));
    expect(nace.filter((n) => n.level === 4).length).toBe(651);
    expect(nace.find((n) => n.code === "43.24")?.name).toMatchObject({ en: expect.stringMatching(/installation/i) });
    expect((await importTaxonomy(db)).map((x) => x.imported)).toEqual([false, false]);
  });

  it("the industries that used to be in code come from the migration", async () => {
    const c = await getCatalog(db);
    expect(c.industries.map((i) => i.slug).sort()).toEqual(["glass", "installers", "metal"]);
    expect(c.industries.filter((i) => i.live).map((i) => i.slug).sort()).toEqual(["installers", "metal"]);
    expect(c.sectors.length).toBe(22);
  });

  it("a new industry is one row; a code that NACE 2.1 dropped is refused", async () => {
    await expect(saveIndustry(db, javad, { ...bakery, nace: ["F43.29"] })).rejects.toThrow(/not in NACE Rev. 2.1: F43.29/);
    await expect(saveIndustry(db, javad, { ...bakery, keywords: "(broken" })).rejects.toThrow();
    await saveIndustry(db, javad, bakery);
    expect((await getCatalog(db)).industries.find((i) => i.slug === "bakery")).toMatchObject({ live: false, naceCodes: ["C10.71"] });
    const [e] = await db.select().from(events).where(eq(events.type, "industry.saved"));
    expect(e.payload).toMatchObject({ slug: "bakery", created: true });
  });

  it("a country site row makes an idea planned and shows up in the catalogue", async () => {
    await saveIndustry(db, javad, bakery);
    await saveSite(db, javad, { industry: "bakery", country: "it", label: { en: "Bakeries" }, headline: { en: "Fresh bread, less paperwork." } });
    const b = (await getCatalog(db)).industries.find((i) => i.slug === "bakery")!;
    expect(b.status).toBe("planned");
    expect(b.countries.map((c) => c.country)).toEqual(["IT"]);
    await expect(saveSite(db, javad, { industry: "nope", country: "IT", label: { en: "x" }, headline: { en: "x" } })).rejects.toThrow(/unknown industry/);
  });

  it("free text finds our industry first, then any NACE class by its name", async () => {
    expect(await classifyText(db, "Siamo un'azienda di impianti di climatizzazione", "it")).toMatchObject({ industry: "installers" });
    expect((await classifyText(db, "we run a dental practice", "en"))?.nace).toBe("R86.23");
    expect(await classifyText(db, "xy", "en")).toBeNull();
  });
});
