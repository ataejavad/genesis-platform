import { and, eq } from "drizzle-orm";
import { afterEach, describe, expect, it } from "vitest";
import { agentRuns, auditLog, buyerLeads, buyerProfiles, events, memberships, notifications, offerings, organizations, personaFacts, user } from "@/db/schema";
import { notifyEvent } from "@/server/notify";
import type { CompanySearch } from "@/providers/company-search";
import { setLlmForTests } from "@/providers/llm";
import {
  approveBuyer, buyerBoard, buyersAwaitingApproval, buyersPage, channelFor, draftProfile, ensureProfile, findBuyers, parseBuyerTypes, planQueries,
  recordBuyerOutcome, reviewBuyer, saveProfile, setBuyerFinder, splitWhom, templateMessage,
} from "@/server/buyer-finder";
import { needsYou } from "@/server/needs-you";
import { ensurePersona } from "@/server/persona";
import { useTestDb } from "./helpers";

const javad = { type: "user", id: "javad" } as const;
const owner = { type: "user", id: "owner-1" } as const;

// a map search that answers like Apify: a fitting firm, a weak one, a closed one, the company itself, a duplicate
const maps = (over: Partial<Record<string, unknown>> = {}): CompanySearch & { calls: string[] } => {
  const calls: string[] = [];
  return {
    provider: "fake-maps", eurPerResult: 0.004, calls,
    async search({ term, region, country }) {
      calls.push(`${term}|${region}|${country}`);
      return [
        { name: "Automazioni Rossi Srl", category: "Costruzione macchine", city: "Brescia", region: "Lombardia", website: "https://automazionirossi.it", phone: "+39 030 111", rating: 4.5, reviews: 30, mapsUrl: "https://maps.google.com/?cid=1" },
        { name: "Meccanica Verdi Snc", category: "Officina meccanica", city: "Bergamo", website: "https://meccanicaverdi.it", phone: "+39 035 222", reviews: 8 },
        { name: "Bar Sport", category: "Bar", city: "Brescia" },
        { name: "Chiusa Srl", category: "Costruzione macchine", city: "Monza", closed: true },
        { name: "Laser Bianchi Srl", category: "Taglio laser", city: "Brescia", website: "https://laserbianchi.it" },
        ...((over.extra as never[]) ?? []),
      ];
    },
  };
};

async function company(db: ReturnType<typeof useTestDb>, name = "Laser Bianchi Srl") {
  const [org] = await db.insert(organizations).values({ name, slug: `c-${Math.random().toString(36).slice(2, 8)}`, kind: "customer", country: "IT", industry: "metal" }).returning();
  await db.insert(offerings).values({ orgId: org.id, side: "customer", title: "Taglio laser lamiera fino a 20 mm", forWhom: "costruttori di macchine, officine meccaniche e carpenterie", status: "confirmed", source: "chat", createdBy: "owner-1", lang: "it", confirmedAt: new Date() });
  const persona = await ensurePersona(db, owner, org.id);
  await db.insert(personaFacts).values({ orgId: org.id, personaId: persona.id, area: "profile", kind: "customer_type", title: "Produttori di arredo metallico", source: "customer", createdBy: "owner-1" });
  return org;
}

async function ready(db: ReturnType<typeof useTestDb>) {
  const org = await company(db);
  await ensureProfile(db, owner, org.id);
  await saveProfile(db, owner, org.id, { sells: ["taglio laser lamiera fino a 20 mm"], buyerTypes: [{ label: "costruttori di macchine", terms: ["costruzione macchine"] }, { label: "officine meccaniche", terms: ["officina meccanica"] }], countries: ["IT"], regions: ["Lombardia"], titles: ["Titolare"], confirm: true }, "company");
  await setBuyerFinder(db, javad, org.id, true);
  return org;
}

describe("buyer finder: likely buyers outside the platform for a company on it", () => {
  const db = useTestDb();
  afterEach(() => setLlmForTests(null));

  it("reads buyer kinds from the company's package cards and Persona", async () => {
    expect(splitWhom("costruttori di macchine, officine meccaniche e carpenterie")).toEqual(["costruttori di macchine", "officine meccaniche", "carpenterie"]);
    const org = await company(db);
    const d = await draftProfile(db, org.id);
    expect(d.sells).toEqual(["Taglio laser lamiera fino a 20 mm"]);
    expect(d.buyerTypes.map((b) => b.label)).toEqual(["costruttori di macchine", "officine meccaniche", "carpenterie", "Produttori di arredo metallico"]);
    expect(d).toMatchObject({ countries: ["IT"], lang: "it" });
    expect(parseBuyerTypes("Costruttori: costruzione macchine, automazione\nCarpenterie")).toEqual([{ label: "Costruttori", terms: ["costruzione macchine", "automazione"] }, { label: "Carpenterie", terms: ["Carpenterie"] }]);
    // every buyer kind gets a search before any gets a second region or word
    const q = planQueries({ buyerTypes: [{ label: "A", terms: ["a1", "a2"] }, { label: "B", terms: ["b1"] }], countries: ["IT"], regions: ["Lombardia", "Veneto"] }, 3);
    expect(q.map((x) => `${x.term}/${x.region}`)).toEqual(["a1/Lombardia", "b1/Lombardia", "a1/Veneto"]);
  });

  it("does not search before the company confirmed its profile and our team switched it on", async () => {
    const org = await company(db);
    await ensureProfile(db, owner, org.id);
    await expect(findBuyers(db, owner, org.id, {}, { finder: maps(), ai: false })).rejects.toMatchObject({ code: "not_confirmed" });
    await expect(saveProfile(db, owner, org.id, { sells: [], buyerTypes: [], countries: ["IT"], confirm: true }, "company")).rejects.toMatchObject({ code: "incomplete" });
    await saveProfile(db, owner, org.id, { sells: ["laser"], buyerTypes: [{ label: "costruttori", terms: ["costruzione macchine"] }], countries: ["it"], confirm: true }, "company");
    await expect(findBuyers(db, owner, org.id, {}, { finder: maps(), ai: false })).rejects.toMatchObject({ code: "not_enabled" });
    expect((await db.select().from(events).where(eq(events.type, "buyer_profile.confirmed"))).length).toBe(1);
  });

  it("finds, filters and scores buyers with reasons, prepares the first message, sends nothing", async () => {
    const org = await ready(db);
    const finder = maps();
    const r = await findBuyers(db, owner, org.id, {}, { finder, ai: false });
    // two buyer kinds in one region
    expect(finder.calls).toEqual(["costruzione macchine|Lombardia|IT", "officina meccanica|Lombardia|IT"]);
    expect(r.skipped.closed).toBe(1);
    expect(r.skipped.self).toBe(1); // the company itself is never its own buyer
    expect(r.skipped.weak).toBe(1); // the bar
    const leads = await db.select().from(buyerLeads).where(eq(buyerLeads.orgId, org.id));
    expect(leads.map((l) => l.name).sort()).toEqual(["Automazioni Rossi Srl", "Meccanica Verdi Snc"]);
    const rossi = leads.find((l) => l.name.startsWith("Automazioni"))!;
    expect(rossi.status).toBe("suggested");
    expect(rossi.reasons.map((x) => x.code)).toEqual(["category", "active", "website", "region"]);
    expect(rossi.reasons[0].source).toBe("https://maps.google.com/?cid=1");
    expect(rossi.message.by).toBe("template");
    expect(rossi.message.local).toContain("Laser Bianchi Srl");
    expect(rossi.message.local).toContain("Automazioni Rossi Srl lavora come Costruzione macchine a Brescia");
    expect(rossi.message.fa).toBeTruthy();
    expect(rossi.channelNote).toMatch(/Registro delle Opposizioni/);
    expect(rossi.contact.linkedinSearch).toContain("linkedin.com/search/results/people");
    expect((await db.select().from(events).where(eq(events.type, "buyers.found"))).length).toBe(1);
    expect((await db.select().from(auditLog).where(eq(auditLog.action, "buyers.found"))).length).toBe(1);
    expect((await db.select().from(agentRuns).where(and(eq(agentRuns.agent, "buyer-finder"), eq(agentRuns.action, "buyer.run")))).length).toBe(1);

    // the same firms again: no duplicates
    const again = await findBuyers(db, owner, org.id, {}, { finder: maps(), ai: false });
    expect(again.added).toBe(0);
    expect(again.skipped.seen).toBe(2);
  });

  it("learns from the company: 'wrong kind' is never suggested again; kept buyers wait for our yes", async () => {
    const org = await ready(db);
    await findBuyers(db, owner, org.id, {}, { finder: maps(), ai: false });
    const [rossi, verdi] = (await db.select().from(buyerLeads).where(eq(buyerLeads.orgId, org.id))).sort((a, b) => a.name.localeCompare(b.name));
    await reviewBuyer(db, owner, org.id, verdi.id, { decision: "drop", reason: "wrong_type" });
    const [p] = await db.select().from(buyerProfiles).where(eq(buyerProfiles.orgId, org.id));
    expect(p.avoid).toEqual(["Officina meccanica"]);
    const next = await findBuyers(db, owner, org.id, {}, { finder: maps({ extra: [{ name: "Officina Neri", category: "Officina meccanica", city: "Lecco", website: "https://neri.it", reviews: 40 }] }), ai: false });
    expect(next.skipped.avoided).toBe(1);

    // only a kept buyer can be approved; another company cannot touch it
    await expect(approveBuyer(db, javad, rossi.id)).rejects.toMatchObject({ code: "not_kept" });
    const other = await company(db, "Altra Srl");
    await expect(reviewBuyer(db, owner, other.id, rossi.id, { decision: "keep" })).rejects.toMatchObject({ status: 404 });
    await reviewBuyer(db, owner, org.id, rossi.id, { decision: "keep" });
    expect((await db.select().from(events).where(eq(events.type, "buyer.kept"))).length).toBe(1);
    expect((await needsYou(db)).find((n) => n.id === "buyers")?.n).toBe(1);
    expect(await buyersAwaitingApproval(db, new Date(Date.now() + 25 * 36e5))).toHaveLength(1);
    // the company cannot record a send before our yes
    await expect(recordBuyerOutcome(db, owner, org.id, rossi.id, "contacted")).rejects.toMatchObject({ code: "not_approved" });

    await approveBuyer(db, javad, rossi.id, { local: "Buongiorno, messaggio corretto da noi." });
    const [a] = await db.select().from(buyerLeads).where(eq(buyerLeads.id, rossi.id));
    expect(a).toMatchObject({ status: "approved", approvedBy: "javad" });
    expect(a.message.local).toBe("Buongiorno, messaggio corretto da noi.");
    expect((await buyersPage(db, owner, org.id)).toSend.map((l) => l.id)).toEqual([rossi.id]);
    // the company hears it by email in its language
    await db.insert(user).values({ id: "owner-1", name: "Marco", email: "marco@laserbianchi.it", emailVerified: true });
    await db.insert(memberships).values({ orgId: org.id, userId: "owner-1", role: "owner" });
    await db.update(organizations).set({ locale: "it" }).where(eq(organizations.id, org.id));
    for (const e of await db.select().from(events).where(eq(events.type, "buyer.approved"))) await notifyEvent(db, e);
    const [mail] = await db.select().from(notifications).where(eq(notifications.template, "buyersReady"));
    expect(mail).toMatchObject({ email: "marco@laserbianchi.it" });
    expect(mail.body).toContain("/portal/buyers");

    await recordBuyerOutcome(db, owner, org.id, rossi.id, "contacted");
    await recordBuyerOutcome(db, owner, org.id, rossi.id, "meeting");
    await recordBuyerOutcome(db, owner, org.id, rossi.id, "won");
    const [w] = await db.select().from(buyerLeads).where(eq(buyerLeads.id, rossi.id));
    expect(w.status).toBe("won");
    expect(w.contactedAt && w.meetingAt && w.closedAt).toBeTruthy();
    // a won buyer becomes part of the company's Persona
    const deal = await db.select().from(personaFacts).where(and(eq(personaFacts.orgId, org.id), eq(personaFacts.kind, "deal")));
    expect(deal.map((d) => d.title)).toEqual(["Automazioni Rossi Srl"]);
    const board = await buyerBoard(db);
    expect(board.companies.find((c) => c.org.id === org.id)?.counts.won).toBe(1);
  });

  it("with the AI model on, reads the best buyers' websites for a sharper reason and first line", async () => {
    const org = await ready(db);
    const prompts: string[] = [];
    setLlmForTests({
      provider: "fake", model: "fake", webSearch: false,
      complete: async (req) => {
        prompts.push(req.messages[0].content);
        return { text: JSON.stringify({ fit: 9, reason: "Costruiscono linee di taglio su misura e citano fornitori esterni per la lamiera.", message: "Buongiorno, ho visto che costruite linee su misura…", messageFa: "سلام…" }), stop: "end", usage: { input: 100, output: 50, searches: 0 }, model: "fake" };
      },
    });
    const r = await findBuyers(db, owner, org.id, {}, { finder: maps(), read: async (url) => ({ text: `Sito di ${url}: linee su misura`, urls: [url] }) });
    expect(r.aiRead).toBe(2);
    expect(prompts[0]).toContain("taglio laser lamiera");
    const rossi = (await db.select().from(buyerLeads).where(eq(buyerLeads.orgId, org.id))).find((l) => l.name.startsWith("Automazioni"))!;
    expect(rossi.message.by).toBe("ai");
    expect(rossi.reasons[0]).toMatchObject({ code: "site", source: "https://automazionirossi.it" });
    expect((await db.select().from(agentRuns).where(and(eq(agentRuns.agent, "buyer-finder"), eq(agentRuns.action, "buyer.read")))).length).toBe(2);
  });

  it("stops at the monthly number of searches", async () => {
    const org = await ready(db);
    for (let i = 0; i < 4; i++) await findBuyers(db, owner, org.id, {}, { finder: maps(), ai: false });
    await expect(findBuyers(db, owner, org.id, {}, { finder: maps(), ai: false })).rejects.toMatchObject({ code: "monthly_cap" });
  });

  it("follows the country rules for the first contact", () => {
    expect(channelFor("DE", "+49 1").note).toMatch(/No cold calls here/);
    expect(channelFor("IT", "+39 1").note).toMatch(/Registro/);
    expect(channelFor("IT", null).note).toMatch(/consent/);
    expect(channelFor("IT", null).note).toMatch(/No listed phone/);
    expect(templateMessage("de", "Firma A", "Laserschneiden", { name: "B GmbH", category: "Maschinenbau", city: "Ulm" }).local).toContain("Wir bieten Laserschneiden");
    expect(templateMessage("xx", "A", "laser", { name: "B" }).lang).toBe("en");
  });
});
