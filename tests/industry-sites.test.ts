import { describe, expect, it } from "vitest";
import { decideApproval, listPendingApprovals } from "@/server/content";
import { loadResearch } from "@/server/hubs";
import { listIndustrySites, starterResearch, syncIndustrySites } from "@/server/industry-sites";
import { getCatalog } from "@/server/catalog";
import { javad, useTestDb } from "./helpers";

const db = useTestDb();
const now = new Date("2026-10-23T12:00:00Z");
const system = { type: "system", id: "seed" } as const;
const research = loadResearch();
// approving one language publishes the other languages with the same facts (risk tiers), so ask again each time
const approveAll = async () => {
  for (let a = (await listPendingApprovals(db))[0]; a; a = (await listPendingApprovals(db))[0]) await decideApproval(db, javad, a.id, "approved");
};

describe("industry-site engine", () => {
  it("each research file becomes one draft per language; nothing is live before approval", async () => {
    const r = await syncIndustrySites(db, system, now, research);
    expect(r.sites).toBe(research.length);
    expect(r.drafts).toBe(research.length * 4);
    expect(r.blocked).toEqual([]);
    expect((await listIndustrySites(db, "it-it")).filter((x) => x.live)).toEqual([]);
  });

  it("an approved page is a live site with the shared label chip; planned sites stay 'coming'", async () => {
    await syncIndustrySites(db, system, now, research);
    await approveAll();
    const sites = await listIndustrySites(db, "it-it");
    const installers = sites.find((x) => x.industry === "installers" && x.country === "IT");
    expect(installers).toMatchObject({ label: "Impianti · Italia", headline: "Meno pratiche, più cantieri.", live: true });
    expect(sites.find((x) => x.industry === "glass" && x.country === "DE")).toMatchObject({ live: false, label: "Vetro e serramenti · Germania" });
    expect((await listIndustrySites(db, "en-gb")).find((x) => x.industry === "installers")?.label).toBe("Installers · Italy");
  });

  it("a second run with unchanged research asks for nothing", async () => {
    await syncIndustrySites(db, system, now, research);
    await approveAll();
    const again = await syncIndustrySites(db, system, now, research);
    expect(again).toMatchObject({ drafts: 0, unchanged: research.length * 4 });
  });

  it("a planned site starts from an empty research file that cannot publish until researched", async () => {
    const glass = (await getCatalog(db)).sites.find((s) => s.industry === "glass" && s.country === "DE")!;
    const r = await syncIndustrySites(db, system, now, [starterResearch(glass, ["C23.12"], now)]);
    // the starter is skipped: nothing goes to Javad until the hub factory has researched it
    expect(r).toMatchObject({ sites: 0, drafts: 0 });
  });
});
