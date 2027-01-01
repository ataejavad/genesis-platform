import { readFileSync } from "node:fs";
import { and, eq, sql } from "drizzle-orm";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { customerRequests, events, notifications, marketplaceListings, organizations, personaFacts, personaIntakes, personas, subscriptions, user } from "@/db/schema";
import { setLlmForTests } from "@/providers/llm";
import { mockLlm } from "@/providers/llm/mock";
import { handleMcp } from "@/server/mcp";
import { decideListing } from "@/server/marketplace";
import { addFact, companyFile, personaSnapshot } from "@/server/persona";
import { decideSuggestion, fetchPage, ingest, isPublicAddress, keepAllSuggestions, normalizeUrl, ruleFactsFromText, setFactVisibility, suggestionsOf } from "@/server/persona-intake";
import { askForPersona, askPersona, onlyKnownNumbers, PERSONA_PRODUCT, publicPersona, publishPersona, publicSide, syncPublicListing, withdrawPersona } from "@/server/persona-public";
import { startFreePersona, STARTS_PER_HOUR } from "@/server/persona-start";
import { createCustomer } from "@/server/portal";
import { notifyEvent } from "@/server/notify";
import { javad, useTestDb } from "./helpers";

const db = useTestDb();
const SEED = readFileSync("drizzle/0029_persona-marketplace.sql", "utf8").split("--> statement-breakpoint").pop()!;
beforeEach(async () => {
  await db.execute(sql.raw(SEED));
});
afterEach(() => setLlmForTests(null));

const system = { type: "system", id: "test" } as const;
const publicDns = async () => ["93.184.216.34"];

async function customer(name = "Rossi Impianti", email = "m@rossi.test") {
  return db.transaction((tx) => createCustomer(tx, system, { name, country: "IT", industry: "installers", locale: "it", email, contactName: "Marco" }, "a-long-test-password"));
}

const SITE = `<!doctype html><html><head><title>Rossi Impianti · Torino</title><meta name="description" content="Impianti termici e pompe di calore a Torino dal 1998."></head>
<body><nav><a href="/chi-siamo">Chi siamo</a><a href="https://other.example/x">x</a></nav>
<h1>Rossi Impianti</h1><h2>Pompe di calore</h2><h2>Manutenzione caldaie</h2><h2>Contatti</h2><h3>Impianti fotovoltaici per aziende</h3>
<p>Lavoriamo a Torino e provincia.</p><script>var secret = "x"</script></body></html>`;
const ABOUT = `<html><head><title>Chi siamo</title></head><body><h2>Certificazione F-Gas</h2><p>12 tecnici.</p></body></html>`;

function fakeFetch(pages: Record<string, { status?: number; body?: string; location?: string; type?: string }>) {
  return (async (url: string) => {
    const p = pages[url];
    if (!p) return new Response("not found", { status: 404 });
    const headers: Record<string, string> = { "content-type": p.type ?? "text/html; charset=utf-8" };
    if (p.location) headers.location = p.location;
    return new Response(p.body ?? "", { status: p.status ?? 200, headers });
  }) as unknown as typeof fetch;
}

describe("feeding the Persona", () => {
  it("only reads public websites: no private addresses, no tricks in the URL, redirects checked again", async () => {
    expect(isPublicAddress("93.184.216.34")).toBe(true);
    for (const ip of ["127.0.0.1", "10.1.2.3", "192.168.1.1", "172.20.0.1", "169.254.169.254", "::1", "fd00::1", "::ffff:127.0.0.1", "100.64.0.1"]) expect(isPublicAddress(ip)).toBe(false);
    expect(normalizeUrl("rossi.it").toString()).toBe("https://rossi.it/");
    for (const bad of ["localhost", "http://intranet", "ftp://rossi.it", "https://user:pw@rossi.it", "https://rossi.it:8080/"]) expect(() => normalizeUrl(bad)).toThrow();
    await expect(fetchPage(normalizeUrl("https://evil.example"), { fetchImpl: fakeFetch({}), resolve: async () => ["10.0.0.5"] })).rejects.toThrow(/public/);
    const hop = fakeFetch({ "https://rossi.example/": { status: 302, location: "http://169.254.169.254/latest" } });
    await expect(fetchPage(normalizeUrl("https://rossi.example"), { fetchImpl: hop, resolve: publicDns })).rejects.toThrow(/public/);
  });

  it("built-in reader: lines by kind, amounts and notice dates, never contact details of persons", () => {
    const f = ruleFactsFromText("Contratto assistenza caldaie con Termoservice, disdetta entro 31/03/2027, € 1.200 all'anno\nFornitore principale: Grossista Nord\nUsiamo il gestionale TeamSystem\nMario Rossi mario@rossi.it +39 333 1234567\nCanone telefono 49 € al mese");
    expect(f.map((x) => x.kind)).toEqual(["contract", "supplier", "tool", "cost"]);
    expect(f[0]).toMatchObject({ amountEur: 1200, public: false });
    expect(f[0].dueAt?.toISOString().slice(0, 10)).toBe("2027-03-31");
    expect(f[3].amountEur).toBe(49);
  });

  it("website → suggested public offers + summary; nothing active until the customer keeps it", async () => {
    const c = await customer();
    const fetchImpl = fakeFetch({ "https://rossi.example/": { body: SITE }, "https://rossi.example/chi-siamo": { body: ABOUT } });
    const r = await ingest(db, system, c.org.id, c.userId, { kind: "website", url: "rossi.example" }, { fetchImpl, resolve: publicDns });
    expect(r).toMatchObject({ status: "done", readBy: "rules" });
    const s = await suggestionsOf(db, c.org.id);
    expect(s.map((x) => x.title)).toEqual(expect.arrayContaining(["Pompe di calore", "Manutenzione caldaie", "Impianti fotovoltaici per aziende", "Certificazione F-Gas"]));
    expect(s.map((x) => x.title)).not.toContain("Contatti");
    expect(s.every((x) => x.status === "suggested" && x.visibility === "public" && x.basis === "public")).toBe(true);
    const [p] = await db.select().from(personas).where(eq(personas.orgId, c.org.id));
    expect(p.summary.it).toMatch(/pompe di calore a Torino/);
    // the file shows only kept facts
    expect((await companyFile(db, system, c.org.id, "it")).areas.find((a) => a.id === "profile")!.facts).toHaveLength(0);
    await decideSuggestion(db, system, c.org.id, s[0].id, "keep");
    await decideSuggestion(db, system, c.org.id, s[1].id, "drop");
    expect((await companyFile(db, system, c.org.id, "it")).areas.find((a) => a.id === "profile")!.facts.map((f) => f.id)).toEqual([s[0].id]);
    await expect(decideSuggestion(db, system, c.org.id, s[1].id, "keep")).rejects.toThrow();
    // reading the same site again suggests nothing already known or dropped
    const again = await ingest(db, system, c.org.id, c.userId, { kind: "website", url: "https://rossi.example/" }, { fetchImpl, resolve: publicDns });
    expect(again.suggested).toBe(0);
    const [ev] = await db.select().from(events).where(eq(events.type, "persona.intake_read"));
    expect(JSON.stringify(ev.payload)).not.toContain("rossi.example");
  });

  it("text through the AI reader: unknown kinds dropped, money and contracts never public, people never read", async () => {
    setLlmForTests(mockLlm(() => JSON.stringify({ summary: "Installatore a Torino", facts: [
      { kind: "offer", title: "Pompe di calore", public: true },
      { kind: "contract", title: "Assistenza Termoservice", dueAt: "2027-03-31", amountEur: 1200, public: true },
      { kind: "role", title: "Mario è il titolare", public: true },
      { kind: "salary", title: "Stipendi", public: false },
    ] })));
    const c = await customer();
    const r = await ingest(db, system, c.org.id, c.userId, { kind: "text", text: "Siamo installatori a Torino. Contratto Termoservice fino al 31 marzo 2027." });
    expect(r).toMatchObject({ readBy: "ai", suggested: 2 });
    const s = await suggestionsOf(db, c.org.id);
    expect(s.find((x) => x.kind === "contract")).toMatchObject({ visibility: "private", amountEur: 1200, area: "contracts", basis: "contract" });
    expect(s.find((x) => x.kind === "offer")!.visibility).toBe("public");
  });

  it("files the reader cannot open go to the team as a request (promise: 1 working day)", async () => {
    const c = await customer();
    const r = await ingest(db, system, c.org.id, c.userId, { kind: "file", name: "contratti.pdf", type: "application/pdf", bytes: new Uint8Array([37, 80, 68, 70]) });
    expect(r.status).toBe("team");
    const [req] = await db.select().from(customerRequests).where(eq(customerRequests.orgId, c.org.id));
    expect(req).toMatchObject({ kind: "file" });
    const [i] = await db.select().from(personaIntakes).where(eq(personaIntakes.id, r.id));
    expect(i).toMatchObject({ status: "team", readBy: "team", requestId: req.id });
    expect(i.fileKey).toBeTruthy();
  });

  it("the dashboard advisor gets the Persona (kept facts only)", async () => {
    const c = await customer();
    await addFact(db, system, c.org.id, { kind: "cost", title: "Telefonia", amountEur: 49, source: "customer" });
    await ingest(db, system, c.org.id, c.userId, { kind: "text", text: "Fornitore principale: Grossista Nord spa" });
    const snap = await personaSnapshot(db, c.org.id, "it");
    expect(snap!.facts.map((f) => f.title)).toEqual(["Telefonia"]);
    expect(snap!.facts[0]).toMatchObject({ eur: 49 });
  });
});

describe("the public Persona", () => {
  async function published() {
    const c = await customer();
    await ingest(db, system, c.org.id, c.userId, { kind: "website", url: "rossi.example" }, { fetchImpl: fakeFetch({ "https://rossi.example/": { body: SITE } }), resolve: publicDns });
    await keepAllSuggestions(db, system, c.org.id);
    const secret = await addFact(db, system, c.org.id, { kind: "contract", title: "Contratto segreto Termoservice 1200 euro", source: "customer" });
    await addFact(db, system, c.org.id, { kind: "need", title: "Ponteggi a noleggio", source: "customer" });
    const [need] = await db.select().from(personaFacts).where(and(eq(personaFacts.orgId, c.org.id), eq(personaFacts.kind, "need")));
    await setFactVisibility(db, system, c.org.id, need.id, "public");
    // Persona is the paid level 5 (Javad 2026-12-13): the company has the Persona plan
    await db.insert(subscriptions).values({ orgId: c.org.id, product: PERSONA_PRODUCT, plan: "Persona", monthlyEur: 1 });
    return { c, secret };
  }

  it("Persona is paid: without the plan the company asks for it (one open request); earlier listings are kept", async () => {
    const { c } = await published();
    await db.delete(subscriptions).where(eq(subscriptions.orgId, c.org.id));
    const input = { email: "o@rossi.test", consent: true, consentText: "Accetto la pubblicazione della mia Persona." };
    await expect(publishPersona(db, system, c.org.id, input)).rejects.toThrow(/paid level 5/);
    expect(await publicSide(db, c.org.id)).toMatchObject({ plan: false, canShow: false, asked: false });
    const a = await askForPersona(db, system, c.org.id, c.userId);
    expect(a.already).toBe(false);
    expect((await askForPersona(db, system, c.org.id, c.userId)).already).toBe(true);
    const reqs = await db.select().from(customerRequests).where(eq(customerRequests.orgId, c.org.id));
    expect(reqs).toHaveLength(1);
    expect(reqs[0]).toMatchObject({ kind: "upgrade", status: "open" });
    expect(reqs[0].dueAt).toBeTruthy();
    expect((await publicSide(db, c.org.id)).asked).toBe(true);
    // a listing from before the rule stays and can still be updated (kept, not taken down)
    await db.insert(subscriptions).values({ orgId: c.org.id, product: PERSONA_PRODUCT, plan: "Persona", monthlyEur: 1 });
    await publishPersona(db, system, c.org.id, input);
    await db.delete(subscriptions).where(eq(subscriptions.orgId, c.org.id));
    expect(await publicSide(db, c.org.id)).toMatchObject({ plan: false, canShow: true });
    await expect(publishPersona(db, system, c.org.id, input)).resolves.toMatchObject({ status: "pending" });
  });

  it("publishing needs a public offer, waits for Javad, then shows only public facts (never contact or private data)", async () => {
    const bare = await customer("Vuota Srl", "v@vuota.test");
    await expect(publishPersona(db, system, bare.org.id, { email: "v@vuota.test", consent: true, consentText: "Accetto la pubblicazione." })).rejects.toThrow(/public/);
    const { c } = await published();
    const r = await publishPersona(db, system, c.org.id, { email: "Offerte@Rossi.test", consent: true, consentText: "Accetto la pubblicazione della mia Persona." });
    expect(r.status).toBe("pending");
    const [row] = await db.select().from(marketplaceListings).where(eq(marketplaceListings.id, r.id));
    expect(row).toMatchObject({ source: "persona", orgId: c.org.id, contactEmail: "offerte@rossi.test" });
    expect(row.offers.map((o) => o.it)).toContain("Pompe di calore");
    expect(row.needs.map((o) => o.it)).toEqual(["Ponteggi a noleggio"]);
    expect(await db.select().from(events).where(eq(events.type, "marketplace.listing_submitted"))).toHaveLength(1);
    await expect(publicPersona(db, row.slug, "it-it")).rejects.toThrow();
    await decideListing(db, javad, r.id, "live");
    const p = await publicPersona(db, row.slug, "it-it");
    expect(p.summary).toMatch(/Torino/);
    const all = JSON.stringify(p);
    expect(all).not.toContain("segreto");
    expect(all).not.toContain("rossi.test");
    expect((await publicSide(db, c.org.id)).listing).toMatchObject({ status: "live" });
    // a fact made private leaves the card; withdraw hides it
    const [offer] = await db.select().from(personaFacts).where(and(eq(personaFacts.orgId, c.org.id), eq(personaFacts.title, "Manutenzione caldaie")));
    await setFactVisibility(db, system, c.org.id, offer.id, "private");
    await syncPublicListing(db, c.org.id);
    expect((await publicPersona(db, row.slug, "it-it")).offers).not.toContain("Manutenzione caldaie");
    await withdrawPersona(db, system, c.org.id);
    await expect(publicPersona(db, row.slug, "it-it")).rejects.toThrow();
  });

  it("answers from public facts only; prices go to a request; invented numbers fall back to built-in answers", async () => {
    const { c } = await published();
    const r = await publishPersona(db, system, c.org.id, { email: "o@rossi.test", consent: true, consentText: "Accetto la pubblicazione della mia Persona." });
    await decideListing(db, javad, r.id, "live");
    const [row] = await db.select().from(marketplaceListings).where(eq(marketplaceListings.id, r.id));
    const ask = (text: string) => askPersona(db, { persona: row.slug, locale: "it-it", transcript: [{ role: "user", text }] }, { via: "site", ip: "1.2.3.4" });
    const offers = await ask("Cosa offrite?");
    expect(offers).toMatchObject({ by: "rules", request: true });
    expect(offers.reply).toMatch(/Pompe di calore/);
    expect(offers.reply).not.toMatch(/segreto/);
    expect((await ask("Quanto costa una pompa di calore?")).reply).toMatch(/confermati dalle persone/);
    expect((await ask("Cercate fornitori?")).reply).toMatch(/Ponteggi/);
    expect(onlyKnownNumbers("Costa 4000 euro", "{}")).toBe(false);
    setLlmForTests(mockLlm(() => JSON.stringify({ reply: "Una pompa di calore costa 4000 euro, installata in 3 giorni.", request: false })));
    expect((await ask("Prezzo?")).by).toBe("rules");
    setLlmForTests(mockLlm(() => JSON.stringify({ reply: "Sono la Persona AI di Rossi Impianti: installiamo pompe di calore a Torino.", request: false })));
    expect(await ask("Lavorate a Torino?")).toMatchObject({ by: "ai" });
    const evs = await db.select().from(events).where(eq(events.type, "persona.asked"));
    expect(evs.length).toBeGreaterThanOrEqual(5);
    expect(JSON.stringify(evs.map((e) => e.payload))).not.toMatch(/Torino|Prezzo/);
  });

  it("outside AI assistants read and ask it through MCP, without private data", async () => {
    const { c } = await published();
    const r = await publishPersona(db, system, c.org.id, { email: "o@rossi.test", consent: true, consentText: "Accetto la pubblicazione della mia Persona." });
    await decideListing(db, javad, r.id, "live");
    const [row] = await db.select().from(marketplaceListings).where(eq(marketplaceListings.id, r.id));
    const call = (name: string, args: Record<string, unknown>) => handleMcp(db, { jsonrpc: "2.0", id: 1, method: "tools/call", params: { name, arguments: args } }, { ip: "5.6.7.8" });
    const got = JSON.stringify(await call("get_persona", { id: row.slug, locale: "it-it" }));
    expect(got).toContain("Pompe di calore");
    expect(got).not.toContain("segreto");
    expect(got).not.toContain("o@rossi.test");
    const asked = JSON.stringify(await call("ask_persona", { persona: row.slug, question: "Cosa offrite?", locale: "it-it" }));
    expect(asked).toContain("Pompe di calore");
    expect(asked).toContain("request_offer");
    const status = JSON.stringify(await call("persona_marketplace_status", {}));
    expect(status).toContain("live");
  });
});

describe("open your free company file (not a Persona)", () => {
  const start = (over: Record<string, unknown> = {}, ip = "9.9.9.9") =>
    startFreePersona(db, { company: "Verdi Vetri", website: "verdi.example", email: "Anna@Verdi.test", locale: "it-it", consent: true, consentText: "Accetto che venga creato un account gratuito.", ...over }, { ip, fetchImpl: fakeFetch({ "https://verdi.example/": { body: SITE } }), resolve: publicDns });

  it("opens a free account, reads the website, sends the invite; no subscription", async () => {
    const r = await start();
    expect(r.suggested).toBeGreaterThan(0);
    const [org] = await db.select().from(organizations).where(eq(organizations.id, r.orgId!));
    expect(org).toMatchObject({ name: "Verdi Vetri", country: "IT", kind: "customer" });
    expect(await db.select().from(user).where(eq(user.email, "anna@verdi.test"))).toHaveLength(1);
    expect(await db.select().from(events).where(eq(events.type, "customer.created"))).toHaveLength(1);
    expect((await suggestionsOf(db, org.id)).length).toBe(r.suggested);
  });

  it("an email with an account gets the same answer and nothing is created; capped per caller", async () => {
    await start();
    const again = await start({ company: "Altra Srl" });
    expect(again).toEqual({ status: "sent" });
    expect(await db.select().from(organizations).where(eq(organizations.name, "Altra Srl"))).toHaveLength(0);
    // only the owner of the address learns it has an account, by email, with the way to sign in
    const [ev] = await db.select().from(events).where(and(eq(events.type, "persona.started"), sql`${events.payload}->>'outcome' = 'existing_account'`));
    await notifyEvent(db, ev);
    const [mail] = await db.select().from(notifications).where(eq(notifications.template, "accountExists"));
    expect(mail.body).toContain("/portal/login");
    expect(mail.body).toContain("/login/forgot");
    for (let i = 2; i < STARTS_PER_HOUR; i++) await start({ email: `x${i}@verdi.test`, website: "" });
    await expect(start({ email: "late@verdi.test", website: "" })).rejects.toThrow(/too many/);
    await expect(start({ consent: false }, "8.8.8.8")).rejects.toThrow();
  });
});
