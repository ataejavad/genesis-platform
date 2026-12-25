import { eq } from "drizzle-orm";
import { afterEach, describe, expect, it } from "vitest";
import { auditLog, buyerLeads, events, organizations } from "@/db/schema";
import { type CompanySearch, companySearchesFromEnv, type Place } from "@/providers/company-search";
import { aiWebSearch } from "@/providers/company-search/ai-web";
import { apifyWeb, companyName } from "@/providers/company-search/apify-web";
import { tedTenders } from "@/providers/company-search/ted";
import { mockMailer } from "@/providers/email";
import { setLlmForTests } from "@/providers/llm";
import { mockCaller } from "@/providers/voice";
import { approveBuyer, buyersPage, ensureProfile, findBuyers, reviewBuyer, saveProfile, setBuyerFinder, siteEmail } from "@/server/buyer-finder";
import { buyerCallEnded, buyerOptOut, sendApprovedBuyers, sendPlan, setAutoSend, setAutoSendAll, setBuyerContact } from "@/server/buyer-send";
import { setSwitch as setChannel } from "@/server/outreach";
import { useTestDb } from "./helpers";

const javad = { type: "user", id: "javad" } as const;
const owner = { type: "user", id: "owner-1" } as const;
const APP = "https://app.test";

const fake = (source: CompanySearch["source"], rows: Place[], eur = 0): CompanySearch & { calls: string[] } => {
  const calls: string[] = [];
  return { provider: `fake-${source}`, source, eurPerResult: eur, calls, async search(q) { calls.push(`${q.term}|${q.region}|${q.country}`); return rows; } };
};

const mapRows = [
  { name: "Automazioni Rossi Srl", category: "Costruzione macchine", city: "Brescia", region: "Lombardia", website: "https://automazionirossi.it", phone: "+39 030 111", rating: 4.5, reviews: 30, mapsUrl: "https://maps.google.com/?cid=1" },
];

async function ready(db: ReturnType<typeof useTestDb>) {
  const [org] = await db.insert(organizations).values({ name: "Laser Bianchi Srl", slug: `c-${Math.random().toString(36).slice(2, 8)}`, kind: "customer", country: "IT", industry: "metal" }).returning();
  await ensureProfile(db, owner, org.id);
  await saveProfile(db, owner, org.id, { sells: ["taglio laser lamiera"], buyerTypes: [{ label: "costruttori di macchine", terms: ["costruzione macchine"] }], countries: ["IT"], regions: ["Lombardia"], titles: ["Titolare"], confirm: true }, "company");
  await setBuyerFinder(db, javad, org.id, true);
  return org;
}

describe("buyer finder: more sources than the map", () => {
  const db = useTestDb();
  afterEach(() => setLlmForTests(null));

  it("each source sits behind the company-search adapter; the free tender source runs without any key", async () => {
    expect(companySearchesFromEnv({}).map((s) => s.source)).toEqual(["tender"]);
    expect(companySearchesFromEnv({ APIFY_TOKEN: "t" }).map((s) => s.source)).toEqual(["maps", "web", "tender"]);
    expect(companySearchesFromEnv({ APIFY_TOKEN: "t", COMPANY_SEARCH_SOURCES: "maps" }).map((s) => s.source)).toEqual(["maps"]);

    // TED: one place per public buyer, with its latest notice as the proof; non-EU countries are not asked
    const seen: { url: string; body: { query: string } }[] = [];
    const notice = (n: string, buyer: string, title: string) => ({ "publication-number": n, "buyer-name": { ita: [buyer] }, "notice-title": { eng: `Italy – Machinery – ${title}` }, "publication-date": "2026-10-02+02:00", links: { html: { ITA: `https://ted.europa.eu/it/notice/-/detail/${n}` } } });
    const tedFetch = (async (url: string, init: { body: string }) => (seen.push({ url, body: JSON.parse(init.body) }), Response.json({ notices: [notice("1-2026", "Comune di Brescia", "Taglio laser"), notice("2-2026", "Comune di Brescia", "Altro"), notice("3-2026", "ASST Spedali Civili", "Lamiere")] }))) as unknown as typeof fetch;
    const ted = tedTenders(tedFetch, () => new Date("2026-12-25"));
    const t = await ted.search({ term: "taglio laser", region: "Lombardia", country: "IT", max: 10 });
    expect(seen[0].url).toBe("https://api.ted.europa.eu/v3/notices/search");
    expect(seen[0].body.query).toBe('FT~"taglio laser" AND buyer-country=ITA AND publication-date>=20241225 SORT BY publication-date DESC');
    expect(t.map((p) => p.name)).toEqual(["Comune di Brescia", "ASST Spedali Civili"]);
    expect(t[0]).toMatchObject({ source: "tender", signal: { kind: "tender", title: "Taglio laser", date: "2026-10-02", url: "https://ted.europa.eu/it/notice/-/detail/1-2026" } });
    expect(await ted.search({ term: "x", region: "", country: "US", max: 5 })).toEqual([]);

    // web results: directories and social sites are dropped, the company name comes from the page title
    expect(companyName("Automazioni Rossi | Costruzione macchine Brescia")).toBe("Automazioni Rossi");
    const webFetch = (async () => Response.json([{ organicResults: [
      { title: "Automazioni Rossi - Macchine speciali", url: "https://www.automazionirossi.it/chi-siamo", description: "Costruiamo macchine speciali dal 1985" },
      { title: "Costruzione macchine Brescia | PagineGialle", url: "https://www.paginegialle.it/x", description: "elenco" },
      { title: "Rossi on LinkedIn", url: "https://it.linkedin.com/company/rossi" },
    ] }])) as unknown as typeof fetch;
    const web = await apifyWeb("t", webFetch).search({ term: "costruzione macchine", region: "Lombardia", country: "IT", max: 5 });
    expect(web).toEqual([expect.objectContaining({ name: "Automazioni Rossi", website: "https://automazionirossi.it", source: "web", note: "Costruiamo macchine speciali dal 1985" })]);

    // AI web search: only entries with a website of their own
    const ai = aiWebSearch(async () => ({ text: '{"companies":[{"name":"Rossi","website":"automazionirossi.it","city":"Brescia","why":"builds special machines"},{"name":"Ghost","website":""},{"name":"Dir","website":"https://www.europages.it/x"}]}', stop: "end", usage: { input: 1, output: 1, searches: 1 }, model: "m" }));
    expect((await ai.search({ term: "x", region: "Lombardia", country: "IT", max: 5 })).map((p) => [p.name, p.website])).toEqual([["Rossi", "https://automazionirossi.it"]]);

    expect(siteEmail("Contatti: info@automazionirossi.it · logo@2x.png · pec@pec.rossi.it · ufficio@gmail.com", "https://www.automazionirossi.it")).toBe("info@automazionirossi.it");
  });

  it("asks every source in one run, scores a public tender as a strong signal and records where each buyer came from", async () => {
    const org = await ready(db);
    const map = fake("maps", mapRows, 0.004);
    const tender = fake("tender", [{ name: "Comune di Brescia", source: "tender", sourceUrl: "https://ted.europa.eu/n/1", signal: { kind: "tender", title: "Taglio laser lamiere", date: "2026-10-02", url: "https://ted.europa.eu/n/1" } }]);
    const web = fake("web", [{ name: "Carpenteria Gialli", website: "https://gialli.it", source: "web", sourceUrl: "https://gialli.it/chi-siamo", note: "Carpenteria metallica" }, { name: "Automazioni Rossi", website: "https://automazionirossi.it", source: "web" }]);
    const r = await findBuyers(db, owner, org.id, {}, { finders: [map, tender, web], ai: false });
    expect(r.bySource).toEqual({ maps: 1, tender: 1, web: 2 });
    // tenders are searched per country, not per region
    expect(tender.calls).toEqual(["costruzione macchine||IT"]);
    const leads = await db.select().from(buyerLeads).where(eq(buyerLeads.orgId, org.id));
    // the same firm found on the map and the web is saved once
    expect(leads.map((l) => [l.name, l.source]).sort()).toEqual([["Automazioni Rossi Srl", "maps"], ["Carpenteria Gialli", "web"], ["Comune di Brescia", "tender"]]);
    const comune = leads.find((l) => l.source === "tender")!;
    expect(comune.reasons[0]).toMatchObject({ code: "tender", source: "https://ted.europa.eu/n/1", v: { title: "Taglio laser lamiere" } });
    expect(leads.find((l) => l.source === "web")!.reasons[0].code).toBe("web");
  });
});

describe("buyer finder: sending by the system, switched on and off", () => {
  const db = useTestDb();

  async function approved(phone?: string) {
    const org = await ready(db);
    await findBuyers(db, owner, org.id, {}, { finders: [fake("maps", [{ ...mapRows[0], phone }])], ai: false });
    const [l] = await db.select().from(buyerLeads).where(eq(buyerLeads.orgId, org.id));
    await reviewBuyer(db, owner, org.id, l.id, { decision: "keep" });
    await approveBuyer(db, javad, l.id);
    return { org, id: l.id };
  }
  const lead = async (id: string) => (await db.select().from(buyerLeads).where(eq(buyerLeads.id, id)))[0];

  it("sends an approved email only with the company's choice, Javad's switch and the country rules", async () => {
    const { org, id } = await approved();
    const mailer = mockMailer();
    const deps = { mailer, voice: null, appUrl: APP };
    expect(await sendApprovedBuyers(db, deps)).toEqual({ off: "switched off" });
    await setAutoSendAll(db, javad, true);
    // the company did not choose it yet: nothing goes out
    expect(await sendApprovedBuyers(db, deps)).toMatchObject({ due: 0 });
    await expect(setAutoSend(db, owner, org.id, true)).rejects.toMatchObject({ code: "reply_to" });
    await setAutoSend(db, owner, org.id, true, "sales@laserbianchi.it");
    expect((await db.select().from(events).where(eq(events.type, "buyer_profile.auto_send")))[0].payload).toMatchObject({ on: true, allOn: true });

    // Italy: no email, then cold email switched off, then no legal basis: each reason is shown, nothing sent
    await sendApprovedBuyers(db, deps);
    expect((await lead(id)).sendBlocked).toContain("no email");
    await setBuyerContact(db, javad, id, { email: "info@automazionirossi.it" });
    await sendApprovedBuyers(db, deps);
    expect((await lead(id)).sendBlocked).toContain("cold email is switched off for IT");
    await setChannel(db, javad, "IT", "email-cold", true);
    await sendApprovedBuyers(db, deps);
    expect((await lead(id)).sendBlocked).toContain("no legal basis");
    expect(mailer.sent).toHaveLength(0);

    await setBuyerContact(db, javad, id, { legalBasis: "consent" });
    expect(await sendApprovedBuyers(db, deps)).toMatchObject({ sent: 1 });
    expect(mailer.sent[0]).toMatchObject({ to: "info@automazionirossi.it", replyTo: "sales@laserbianchi.it", fromName: "Laser Bianchi Srl", unsubscribeUrl: `${APP}/api/v1/buyers/optout?t=${id}` });
    expect(mailer.sent[0].text).toContain("Inviato per conto di Laser Bianchi Srl");
    expect(await lead(id)).toMatchObject({ status: "contacted", sentBy: "system", sentVia: "email", sendBlocked: null });
    expect((await db.select().from(auditLog).where(eq(auditLog.action, "buyer.sent"))).length).toBe(1);
    expect((await buyersPage(db, owner, org.id)).open.map((l) => l.id)).toEqual([id]);
    // never twice
    expect(await sendApprovedBuyers(db, deps)).toMatchObject({ due: 0 });

    // the opt-out link closes the buyer for this company
    await buyerOptOut(db, id);
    expect(await lead(id)).toMatchObject({ optedOut: true, status: "lost" });
    expect((await db.select().from(events).where(eq(events.type, "buyer.opted_out"))).length).toBe(1);

    // Javad switches it off again: nothing more goes out
    await setAutoSendAll(db, javad, false);
    expect(await sendApprovedBuyers(db, deps)).toEqual({ off: "switched off" });
  });

  it("calls with the AI caller where AI calls are switched on, after the do-not-call check, and reads the call's end", async () => {
    const { org, id } = await approved("+39 030 111");
    await setAutoSendAll(db, javad, true);
    await setAutoSend(db, javad, org.id, true, "sales@laserbianchi.it");
    const voice = mockCaller();
    const deps = { mailer: mockMailer(), voice, appUrl: APP };
    await setChannel(db, javad, "IT", "voice-ai", true);
    await setBuyerContact(db, javad, id, { legalBasis: "consent" });
    await sendApprovedBuyers(db, deps);
    expect((await lead(id)).sendBlocked).toContain("Registro delle Opposizioni");
    expect(sendPlan(await lead(id), { "voice-ai": true }).channel).toBeNull();

    await setBuyerContact(db, javad, id, { rpo: "clear" });
    expect(await sendApprovedBuyers(db, deps)).toMatchObject({ called: 1 });
    expect(voice.calls[0]).toMatchObject({ to: "+39 030 111", metadata: { touchId: `buyer:${id}`, prospectId: id }, language: "it" });
    expect(voice.calls[0].firstMessage).toContain("Laser Bianchi Srl");
    expect(voice.calls[0].firstMessage).toContain("intelligenza artificiale");
    expect(await lead(id)).toMatchObject({ status: "contacted", sentVia: "phone" });

    await buyerCallEnded(db, `buyer:${id}`, "meeting");
    expect(await lead(id)).toMatchObject({ status: "meeting" });
  });
});
