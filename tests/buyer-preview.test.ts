import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { agentRuns, contacts, events, leads, notifications, prospects } from "@/db/schema";
import type { CompanySearch } from "@/providers/company-search";
import { parseWhere, previewBuyers, rankPreview, saveBuyerPreview, siteHost, verifyPreview } from "@/server/buyer-preview";
import { notifyEvent } from "@/server/notify";
import { opsWatch } from "@/server/ops-watch";
import { useTestDb } from "./helpers";

const site = { type: "system", id: "public-site" } as const;

const maps = (): CompanySearch & { calls: string[] } => {
  const calls: string[] = [];
  return {
    provider: "fake-maps", source: "maps", eurPerResult: 0.004, calls,
    async search({ term, region, country }) {
      calls.push(`${term}|${region}|${country}`);
      return [
        { name: "Maschinenbau Huber GmbH", category: "Maschinenbau", city: "Augsburg", website: "https://huber-maschinen.de", phone: "+49 821 1", reviews: 40, rating: 4.6, mapsUrl: "https://maps.google.com/?cid=1" },
        { name: "Huber again", category: "Maschinenbau", city: "Augsburg", website: "https://www.huber-maschinen.de/kontakt" },
        { name: "Closed GmbH", category: "Maschinenbau", city: "Ulm", closed: true },
        { name: "Our own firm", website: "https://rossi-metal.it" },
        { name: "Directory listing", website: "https://www.gelbeseiten.de/x" },
        { name: "Kunz Anlagen AG", category: "Anlagenbau", city: "München", website: "https://kunz.de", reviews: 3 },
      ];
    },
  };
};

describe("buyer preview helpers", () => {
  it("reads a website and refuses directories, emails and words", () => {
    expect(siteHost("https://www.Rossi-Metal.it/contatti")).toBe("rossi-metal.it");
    expect(siteHost("rossi-metal.it")).toBe("rossi-metal.it");
    expect(siteHost("info@rossi-metal.it")).toBeNull();
    expect(siteHost("metal parts")).toBeNull();
    expect(siteHost("linkedin.com/company/x")).toBeNull();
  });

  it("finds the country in what the visitor typed, in several languages", () => {
    expect(parseWhere("Bavaria, Germany")).toEqual({ country: "DE", region: "Bavaria" });
    expect(parseWhere("Deutschland")).toEqual({ country: "DE", region: "" });
    expect(parseWhere("Lombardia, Italia")).toEqual({ country: "IT", region: "Lombardia" });
    expect(parseWhere("UK")).toEqual({ country: "GB", region: "" });
    expect(parseWhere("fr")).toEqual({ country: "FR", region: "" });
    expect(parseWhere("آلمان")?.country).toBe("DE");
    expect(parseWhere("somewhere nice")).toBeNull();
  });

  it("drops closed firms, duplicates, directories and the visitor itself, best first", async () => {
    const found = (await maps().search({ term: "Maschinenbau", region: "", country: "DE", max: 8 })).map((place) => ({ place: { ...place, source: "maps" as const }, term: "Maschinenbau", type: "Maschinenbau" }));
    const top = rankPreview(found, "rossi-metal.it", "", 5, "de");
    expect(top.map((b) => b.name)).toEqual(["Maschinenbau Huber GmbH", "Kunz Anlagen AG"]);
    expect(top[0].reason).toContain("Maschinenbau");
    expect(top[0].link).toBe("https://maps.google.com/?cid=1");
  });
});

describe("buyer preview flow", () => {
  const db = useTestDb();
  const ask = { locale: "en-gb", site: "https://rossi-metal.it", who: "Maschinenbau", where: "Bavaria, Germany" };

  it("shows real companies, signs them, and caps per visitor", async () => {
    const f = maps();
    const r = await previewBuyers(db, ask, { ip: "1.2.3.4", visitor: null }, { finders: [f] });
    expect(r.status).toBe("ok");
    expect(r).toMatchObject({ site: "rossi-metal.it", country: "DE", region: "Bavaria" });
    expect(r.buyers).toHaveLength(2);
    expect(f.calls).toEqual(["Maschinenbau|Bavaria|DE"]);
    const { sig, ...body } = r;
    expect(verifyPreview(body, sig)).toBe(true);
    expect(verifyPreview({ ...body, buyers: [{ name: "Spam", reason: "x" }] }, sig)).toBe(false);
    const [run] = await db.select().from(agentRuns).where(eq(agentRuns.agent, "buyer-preview"));
    expect(run.meta).toMatchObject({ site: "rossi-metal.it", country: "DE" });
    await previewBuyers(db, ask, { ip: "1.2.3.4", visitor: null }, { finders: [f] });
    const third = await previewBuyers(db, ask, { ip: "1.2.3.4", visitor: null }, { finders: [f] });
    expect(third.status).toBe("busy");
    expect(f.calls).toHaveLength(2);
  });

  it("without a search source the visitor can still ask for the list", async () => {
    const r = await previewBuyers(db, ask, { ip: "5.6.7.8", visitor: null }, { finders: [] });
    expect(r).toMatchObject({ status: "busy", buyers: [] });
  });

  it("refuses a bad website or a place without a country", async () => {
    await expect(previewBuyers(db, { ...ask, site: "metal" }, { ip: null, visitor: null }, { finders: [maps()] })).rejects.toMatchObject({ code: "bad_site" });
    await expect(previewBuyers(db, { ...ask, where: "near the lake" }, { ip: null, visitor: null }, { finders: [maps()] })).rejects.toMatchObject({ code: "bad_where" });
  });

  it("saving makes a lead + CRM company and emails the list with a booking link", async () => {
    const preview = await previewBuyers(db, ask, { ip: "9.9.9.9", visitor: null }, { finders: [maps()] });
    const out = await saveBuyerPreview(db, site, { locale: "de-de", email: "Anna@Rossi-Metal.it", consent: true, consentText: "I agree that we email the list.", who: "Maschinenbau", preview });
    expect(out.found).toBe(2);
    expect(out.bookUrl).toContain("/de-de/book/");
    const [lead] = await db.select().from(leads);
    expect(lead).toMatchObject({ hook: "buyer-preview", email: "anna@rossi-metal.it", country: "DE" });
    expect(lead.answers).toMatchObject({ site: "rossi-metal.it", found: 2 });
    const [pr] = await db.select().from(prospects);
    expect(pr).toMatchObject({ source: "buyer-preview", stage: "interested", website: "rossi-metal.it" });
    const [c] = await db.select().from(contacts).where(eq(contacts.prospectId, pr.id));
    expect(c.emailConsent).toBe(true);
    const [e] = await db.select().from(events).where(eq(events.type, "buyer_preview.saved"));
    expect(e.payload).toMatchObject({ found: 2, country: "DE" });
    await notifyEvent(db, e);
    const [mail] = await db.select().from(notifications).where(eq(notifications.template, "buyerList"));
    expect(mail.body).toContain("Maschinenbau Huber GmbH");
    expect(mail.body).toContain("/book/");
    expect(mail.subject).toContain("rossi-metal.it");
  });

  it("refuses a tampered list", async () => {
    const preview = await previewBuyers(db, ask, { ip: "8.8.8.8", visitor: null }, { finders: [maps()] });
    await expect(saveBuyerPreview(db, site, { locale: "en-gb", email: "a@b.de", consent: true, consentText: "I agree that we email the list.", preview: { ...preview, buyers: [{ name: "Buy pills", reason: "spam" }] } })).rejects.toMatchObject({ code: "bad_preview" });
  });

  it("a list we owe by hand is flagged after a working day", async () => {
    const preview = await previewBuyers(db, ask, { ip: "7.7.7.7", visitor: null }, { finders: [] });
    await saveBuyerPreview(db, site, { locale: "en-gb", email: "b@huber.de", consent: true, consentText: "I agree that we email the list.", preview });
    await db.update(leads).set({ createdAt: new Date(Date.now() - 30 * 36e5) });
    const [e] = await db.select().from(events).where(eq(events.type, "buyer_preview.saved"));
    await notifyEvent(db, e);
    const [mail] = await db.select().from(notifications).where(eq(notifications.template, "buyerList"));
    expect(mail.body).toContain("within one working day");
    const { items } = await opsWatch(db);
    expect(items.some((i) => i.key.startsWith("buyer_preview_hand:"))).toBe(true);
  });
});
