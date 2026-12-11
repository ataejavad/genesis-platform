import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { approvedMedia, DEFAULT_MEDIA, INDUSTRY_MEDIA, INSIGHT_MEDIA, insightMedia, mediaFor } from "@/config/site-media";
import { hubDrafts, loadResearch, parseHubDoc, researchSchema } from "@/server/hubs";

const now = new Date("2026-10-23T12:00:00Z");

describe("site media slots (design audit 2026-12-10)", () => {
  it("every built-in picture exists in /public and has alt text in every site language", () => {
    for (const m of [...Object.values(DEFAULT_MEDIA), ...Object.values(INSIGHT_MEDIA), ...Object.values(INDUSTRY_MEDIA).flatMap((x) => Object.values(x))]) {
      expect(existsSync(`public${m.src}`), m.src).toBe(true);
      for (const lang of ["en", "it", "de", "fa"] as const) expect(m.alt[lang], `${m.src} alt ${lang}`).toBeTruthy();
    }
  });

  it("an Insights card shows the post's own picture, else the illustration of its kind", () => {
    expect(insightMedia("news").src).toBe("/media/site/insight-news.svg");
    expect(insightMedia("build", "https://cdn.example.org/p.png", "Our week").src).toBe("https://cdn.example.org/p.png");
    expect(insightMedia("build", "https://cdn.example.org/p.png", "Our week").alt.en).toBe("Our week");
  });

  it("picks the approved page's file, then the industry's, then the template default", () => {
    expect(mediaFor("industry.cover", "nobody")).toBe(DEFAULT_MEDIA["industry.cover"]);
    expect(mediaFor("industry.cover", "installers").src).toContain("installers");
    const own = approvedMedia([{ slot: "industry.story", kind: "video", src: "/media/x.mp4", poster: "/media/x.jpg", width: 1280, height: 720, alt: "Un giorno in cantiere" }]);
    expect(mediaFor("industry.story", "installers", own)).toMatchObject({ kind: "video", src: "/media/x.mp4", alt: { en: "Un giorno in cantiere" } });
  });

  it("hub research can carry media for its industry site; it reaches the published page in each language", () => {
    const [installers] = loadResearch().filter((r) => r.industry === "installers");
    const r = researchSchema.parse({
      ...installers,
      media: [{ slot: "industry.story", kind: "image", src: "/media/site/cover-installers.svg", width: 1200, height: 600, alt: { en: "A heat pump", it: "Una pompa di calore" } }],
    });
    const { drafts } = hubDrafts(r, null, now);
    const it = drafts.find((d) => d.locale.startsWith("it"))!;
    expect(parseHubDoc(it.body)?.media?.[0]).toMatchObject({ slot: "industry.story", alt: "Una pompa di calore" });
    expect(() => researchSchema.parse({ ...r, media: [{ ...r.media![0], src: "javascript:alert(1)" }] })).toThrow();
  });
});

describe("Insights mosaic (Javad 2026-12-11)", () => {
  it("fills every row of three: the newest card 2×2, short rows get a wide card, never a row of one", async () => {
    const { mosaicSizes } = await import("@/ui/site/Insights");
    const cells = (s: string[]) => s.reduce((n, x) => n + (x === "feat" ? 4 : x === "wide" ? 2 : 1), 0);
    for (let n = 2; n <= 13; n++) for (const f of [true, false]) expect(cells(mosaicSizes(n, f)) % 3, `n=${n} feature=${f}`).toBe(0);
    expect(mosaicSizes(3, true)).toEqual(["feat", "", ""]);
    expect(mosaicSizes(7, true)).toEqual(["feat", "", "", "wide", "", "", "wide"]);
    expect(mosaicSizes(1, false)).toEqual([""]);
  });
});
