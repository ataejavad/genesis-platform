import { describe, expect, it } from "vitest";
import { and, eq } from "drizzle-orm";
import type { FutureInput, FuturePiece } from "@/agents/future-writer";
import type { Translator } from "@/agents/translate";
import { contentItems, leads } from "@/db/schema";
import { decideApproval, listPendingApprovals } from "@/server/content";
import { classifyDraft } from "@/server/content-risk";
import { futureDrafts, futureResults, listFuture, nextAxis } from "@/server/future";
import { javad, useTestDb } from "./helpers";

const db = useTestDb();
// drafts are stored with the real time (created_at default), so the run clock must not lie in the past: a fixed
// date here made the "every 14 days" step fail once the calendar passed it
const now = new Date();

const piece = (axis: FutureInput["axis"], slug = `${axis}-2030-test`): FuturePiece => ({
  slug,
  title: `Future of ${axis} to 2030: a test piece`,
  summary: "A test summary that is long enough to pass the schema check for summaries.",
  doc: {
    axis,
    horizon: 2030,
    industry: null,
    lead: "A lead paragraph that is long enough for the schema: sixty characters or more are required here.",
    signals: [
      { text: "Signal one says 38% of buyers already use assistants for research.", source: 0 },
      { text: "Signal two says 20.0% of enterprises used AI technologies in 2025.", source: 1 },
    ],
    scenario: ["By 2030 a growing share of purchases is likely to start with an assistant rather than a search box."],
    impact: [
      { t: "Visibility", d: "Machines compare your offer before people do, so it must be readable." },
      { t: "Margins", d: "Easy-to-compare products are judged on price and delivery time." },
    ],
    actions: [
      { t: "Publish", d: "List prices and lead times as plain text on your site." },
      { t: "Test", d: "Ask two assistants to recommend a supplier like you." },
      { t: "Prove", d: "Collect public reviews and publish guarantees." },
    ],
    sources: [
      { name: "McKinsey", title: "Europe's agentic commerce moment", url: "https://www.mckinsey.com/a", date: "2026-03-02" },
      { name: "Eurostat", title: "20% of EU enterprises use AI technologies", url: "https://ec.europa.eu/b", date: "2025-12-11" },
    ],
  },
});
const writer = (asked: FutureInput[] = []) => async (i: FutureInput) => {
  asked.push(i);
  return piece(i.axis);
};
const translate: Translator = async (lang, items) => ({ texts: items.map((x) => `[${lang}] ${x}`), model: "test" });
const badTranslate: Translator = async (_lang, items) => ({ texts: items.map((x) => x.replace(/\d+/g, "9")), model: "test" });

describe("future research: drafts, approval, translations", () => {
  it("picks the research area used least recently", () => {
    expect(nextAxis([])).toBe("commerce");
    const d = (s: string) => new Date(s);
    expect(nextAxis([{ axis: "commerce", at: d("2026-12-01") }, { axis: "autonomous", at: d("2026-12-02") }])).toBe("work");
    expect(nextAxis(["commerce", "autonomous", "work", "business", "people"].map((a, i) => ({ axis: a as FutureInput["axis"], at: d(`2026-11-0${i + 1}`) })))).toBe("commerce");
  });

  it("drafts one English piece for Javad, waits while it is pending and every 14 days", async () => {
    const asked: FutureInput[] = [];
    const run = await futureDrafts(db, now, { write: writer(asked), translate });
    expect(run.written).toBe("future/commerce-2030-test (commerce)");
    const [pending] = (await listPendingApprovals(db)).filter((a) => a.slug === "future/commerce-2030-test");
    expect(pending).toBeTruthy();
    expect(await listFuture(db, "en-gb")).toEqual([]); // nothing public before the yes

    const again = await futureDrafts(db, new Date(now.getTime() + 864e5), { write: writer(asked), translate });
    expect(again.written).toBeNull();
    expect(again.skipped).toMatch(/waiting for Javad/);

    await decideApproval(db, javad, pending.id, "approved");
    const soon = await futureDrafts(db, new Date(now.getTime() + 2 * 864e5), { write: writer(asked), translate });
    expect(soon.written).toBeNull();
    expect(soon.skipped).toMatch(/next after 14 days/);
    expect(asked).toHaveLength(1);

    const later = await futureDrafts(db, new Date(now.getTime() + 15 * 864e5), { write: writer(asked), translate });
    expect(later.written).toBe("future/autonomous-2030-test (autonomous)");
    expect(asked[1].used).toContain("Future of commerce to 2030: a test piece");
  });

  it("translations of an approved piece publish by themselves; a changed figure never does", async () => {
    await futureDrafts(db, now, { write: writer(), translate: null });
    const [p] = (await listPendingApprovals(db)).filter((a) => a.slug === "future/commerce-2030-test");
    await decideApproval(db, javad, p.id, "approved");

    const bad = await futureDrafts(db, now, { translate: badTranslate, write: async () => { throw new Error("not now"); } });
    expect(bad.failed.some((f) => f.includes("changed a figure"))).toBe(true);
    expect(await listFuture(db, "it-it")).toEqual([]);

    const run = await futureDrafts(db, now, { translate, write: async () => { throw new Error("not now"); } });
    expect(run.translated).toEqual(expect.arrayContaining(["future/commerce-2030-test it-it (published)", "future/commerce-2030-test de-de (published)", "future/commerce-2030-test fa-ir (published)"]));
    const [it] = await listFuture(db, "it-it");
    expect(it.title).toBe("[it] Future of commerce to 2030: a test piece");
    expect(it.doc.sources[0].url).toBe("https://www.mckinsey.com/a");
  });

  it("a translation with other facts than the approved English piece goes to Javad", async () => {
    const body = JSON.stringify(piece("work").doc);
    await db.insert(contentItems).values({ locale: "en-gb", slug: "future/x", type: "future", title: "x", body, status: "published", createdBy: "test" });
    expect((await classifyDraft(db, { type: "future", locale: "it-it", slug: "future/x", body })).risk).toBe("low");
    const other = JSON.stringify({ ...piece("work").doc, sources: [...piece("work").doc.sources].reverse() });
    expect((await classifyDraft(db, { type: "future", locale: "it-it", slug: "future/x", body: other })).risk).toBe("high");
    expect((await classifyDraft(db, { type: "future", locale: "en-gb", slug: "future/y", body })).risk).toBe("high");
  });

  it("without a model with web search nothing is written (never research without sources)", async () => {
    const run = await futureDrafts(db, now, { translate: null });
    expect(run.written).toBeNull();
    expect(run.skipped).toMatch(/no AI model/);
    expect(await db.select().from(contentItems).where(and(eq(contentItems.type, "future"), eq(contentItems.locale, "en-gb")))).toEqual([]);
  });

  it("counts subscribers, leads and check-ups that came from future pages", async () => {
    const at = new Date("2026-12-10T10:00:00Z");
    await db.insert(leads).values([
      { email: "a@x.test", industry: "general", country: "IT", locale: "it-it", hook: "newsletter", tags: ["newsletter", "from:future-section"], confirmedAt: at, createdAt: at, consentText: "ok", consentAt: at },
      { email: "b@x.test", industry: "general", country: "IT", locale: "it-it", hook: "newsletter", tags: ["newsletter", "from:media-abc"], confirmedAt: at, createdAt: at, consentText: "ok", consentAt: at },
    ] as never);
    const r = await futureResults(db, new Date("2026-12-01"), new Date("2026-12-31"));
    expect(r).toEqual({ leads: 1, subscribers: 1, checkups: 0 });
  });
});
