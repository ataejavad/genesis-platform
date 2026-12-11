import { eq } from "drizzle-orm";
import { getCatalog } from "@/server/catalog";
import { describe, expect, it } from "vitest";
import { events, prospects, visitors } from "@/db/schema";
import { retention } from "@/server/retention";
import { fill } from "@/server/outreach";
import {
  captureVisitor,
  forgetVisitor,
  forYou,
  readMe,
  readSignals,
  readVisitorToken,
  resolveVisitor,
  visitorBoard,
  visitorToken,
  writeMe,
  type VisitorProfile,
} from "@/server/visitor";
import { useTestDb } from "./helpers";

const db = useTestDb();
const now = new Date("2026-12-11T12:00:00Z");
const jar = (c: Record<string, string>) => (n: string) => c[n];

async function prospect(name = "Idraulica Bianchi") {
  const [p] = await db.insert(prospects).values({ name, key: name.toLowerCase().replace(/\W/g, ""), industry: "installers", country: "IT", source: "maps", city: "Torino" }).returning();
  return p;
}

describe("personalised site: signals", () => {
  it("signs email-link tokens and refuses forged ones", () => {
    const id = "6f1c2a1e-1111-4222-8333-444455556666";
    const t = visitorToken("p", id);
    expect(readVisitorToken(t)).toEqual({ kind: "prospect", id });
    expect(readVisitorToken(t.replace(/.$/, (c) => (c === "a" ? "b" : "a")))).toBeNull();
    expect(readVisitorToken(`l.${id}.${t.split(".")[2]}`)).toBeNull();
  });

  it("reads trade and needs from searches in every site language (trade words are catalogue rows)", async () => {
    const trades = (await getCatalog(db)).industries;
    expect(readSignals("bonus caldaia scadenza 2026", trades)).toMatchObject({ industry: "installers", needs: ["deadlines"] });
    expect(readSignals("Ausschreibung Stahlbau", trades)).toMatchObject({ industry: "metal", needs: ["tenders"] });
    expect(readSignals("hello", trades)).toEqual({ industry: null, needs: [] });
  });

  it("climbs the ladder: IP country → picked trade → check → email link → login", async () => {
    const p = await prospect();
    const base = { ipCountry: "it", localeCountry: null };
    expect(await resolveVisitor(db, { ...base, cookie: jar({}) })).toMatchObject({ level: 0, country: "IT", industry: null });
    expect(await resolveVisitor(db, { ...base, cookie: jar({ industry: "installers" }) })).toMatchObject({ level: 1, industry: "installers" });
    const me = writeMe({ co: { name: "Rossi Srl", vat: "verified" }, ind: "installers", focus: "tenders" });
    expect(await resolveVisitor(db, { ...base, cookie: jar({ lp_me: me }) })).toMatchObject({ level: 2, company: { name: "Rossi Srl" }, needs: ["tenders"] });
    expect(await resolveVisitor(db, { ...base, cookie: jar({}), k: visitorToken("p", p.id) })).toMatchObject({ level: 3, via: "email", company: { name: "Idraulica Bianchi", city: "Torino" }, industry: "installers" });
    const org = { id: p.id, name: "Cliente Spa", industry: "metal", country: "IT" };
    expect(await resolveVisitor(db, { ...base, cookie: jar({}), org })).toMatchObject({ level: 4, via: "login", industry: "metal" });
    // a do-not-contact prospect is never recognised
    await db.update(prospects).set({ stage: "do_not_contact" }).where(eq(prospects.id, p.id));
    expect((await resolveVisitor(db, { ...base, cookie: jar({}), k: visitorToken("p", p.id) })).level).toBe(0);
    // unknown trades and broken cookies are ignored
    expect((await resolveVisitor(db, { ...base, cookie: jar({ industry: "dragons", lp_me: "%%%" }) })).industry).toBeNull();
  });
});

describe("personalised site: what we show", () => {
  const profile = (over: Partial<VisitorProfile> = {}): VisitorProfile => ({ level: 1, via: "behavior", country: "IT", industry: "installers", company: null, focus: null, needs: [], terms: [], source: null, identity: null, ...over });

  it("ranks the trade's own deadlines, news and solutions; what the visitor needs comes first", async () => {
    const plain = await forYou(db, profile(), "it-it", now);
    expect(plain.cards.length).toBeGreaterThan(3);
    expect(new Set(plain.top.map((c) => c.kind)).size).toBe(3);
    expect(plain.cards.every((c) => c.kind !== "deadline" || c.daysLeft === null || c.daysLeft >= 0)).toBe(true);
    expect(plain.cards.filter((c) => !c.external).every((c) => c.href.includes("from=foryou-"))).toBe(true);
    const wantsDeadlines = await forYou(db, profile({ needs: ["deadlines"] }), "it-it", now);
    expect(wantsDeadlines.cards[0]).toMatchObject({ kind: "deadline", why: "deadlines" });
    expect(wantsDeadlines.findings).toHaveLength(3);
  });

  it("shows nothing personal without a trade", async () => {
    expect((await forYou(db, profile({ industry: null }), "it-it", now)).cards).toEqual([]);
  });
});

describe("visitor database", () => {
  it("stores nothing without consent, and only the picked trade cookie", async () => {
    const r = await captureVisitor(db, { industry: "installers", search: "bonus caldaia", path: "/it-it" }, { consentAll: false, me: {} }, now);
    expect(r.visitorId).toBeNull();
    expect(r.cookies.map((c) => c.name).sort()).toEqual(["industry", "lp_me"]);
    expect(readMe(r.cookies.find((c) => c.name === "lp_me")!.value)).toEqual({ ind: "installers" });
    expect(await db.select().from(visitors)).toHaveLength(0);
  });

  it("keeps one row per visitor with searches, sources and pages after accept-all; my data and forget me", async () => {
    const a = await captureVisitor(db, { search: "gara appalto impianti", source: "google/ads-impianti", path: "/it-it", locale: "it-it" }, { consentAll: true, me: {} }, now);
    expect(a.cookies.map((c) => c.name)).toContain("lp_vid");
    const later = new Date(now.getTime() + 3600_000);
    await captureVisitor(db, { path: "/it-it/hub/installers/it", company: { name: "Rossi Srl", vat: "verified", number: "IT01234567899" }, focus: "tenders" }, { consentAll: true, me: readMe(a.cookies.find((c) => c.name === "lp_me")!.value), vid: a.visitorId! }, later);
    const [row] = await db.select().from(visitors);
    expect(row).toMatchObject({ basis: "all", level: 2, industry: "installers", companyName: "Rossi Srl", vat: "IT01234567899", vatStatus: "verified", visits: 2, pageViews: 2, sources: ["google/ads-impianti"], terms: ["gara appalto impianti"] });
    expect(row.needs).toEqual(expect.arrayContaining(["tenders"]));
    expect(row.pages[0].p).toBe("/it-it/hub/installers/it");
    expect(await forgetVisitor(db, row.id)).toEqual({ deleted: 1 });
    expect(await db.select().from(visitors)).toHaveLength(0);
  });

  it("remember-me keeps the company without accept-all, but no searches", async () => {
    const r = await captureVisitor(db, { company: { name: "Verdi Snc" }, industry: "installers", search: "bonus", remember: true }, { consentAll: false, me: {} }, now);
    const [row] = await db.select().from(visitors);
    expect(row).toMatchObject({ basis: "remember", companyName: "Verdi Snc", terms: [] });
    expect(r.cookies.map((c) => c.name)).toContain("lp_vid");
  });

  it("an email link marks the CRM company once, alerts, and shows on the cockpit board", async () => {
    const p = await prospect();
    const k = visitorToken("p", p.id);
    const r = await captureVisitor(db, { k, path: "/it-it/checkup" }, { consentAll: false, me: {} }, now);
    expect(r.recognized).toEqual({ kind: "prospect", id: p.id });
    expect(r.cookies.find((c) => c.name === "lp_who")).toBeUndefined(); // no cookie without consent
    // same link again from the same browser: no second alert
    await captureVisitor(db, { k }, { consentAll: true, me: {}, who: k }, now);
    const ev = await db.select().from(events).where(eq(events.type, "visitor.recognized"));
    expect(ev).toHaveLength(1);
    expect(ev[0].payload).toMatchObject({ company: "Idraulica Bianchi", industry: "installers" });
    const [row] = await db.select().from(visitors);
    expect(row).toMatchObject({ basis: "link", level: 3, prospectId: p.id, companyName: "Idraulica Bianchi" });
    const b = await visitorBoard(db, now);
    expect(b.recognized).toBe(1);
    expect(b.companies[0]).toMatchObject({ name: "Idraulica Bianchi", stage: "new" });
  });

  it("outreach links carry the signed token", () => {
    const id = "6f1c2a1e-1111-4222-8333-444455556666";
    const out = fill("{checkupUrl} {hubUrl}", { prospectId: id, appUrl: "https://x.test", locale: "it-it", industry: "installers", company: "A", signal: "", deadline: "", sender: "S", brand: "B", country: "IT", touchId: "t" } as never, "it");
    expect(out.split(" ").every((u) => readVisitorToken(new URL(u).searchParams.get("k"))?.id === id)).toBe(true);
  });

  it("retention deletes anonymous rows after 13 months, linked ones after 2 years", async () => {
    const p = await prospect();
    const old = new Date("2025-10-01T00:00:00Z");
    await db.insert(visitors).values([{ basis: "all", lastSeenAt: old }, { basis: "link", prospectId: p.id, lastSeenAt: old }]);
    const r = await retention(db, now);
    expect(r.visitors).toBe(1);
    expect((await db.select().from(visitors))[0].prospectId).toBe(p.id);
  });
});
