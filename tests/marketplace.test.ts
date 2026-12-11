import { readFileSync } from "node:fs";
import { eq, sql } from "drizzle-orm";
import { beforeEach, describe, expect, it } from "vitest";
import { events, leads, marketplaceListings, marketplaceRequests } from "@/db/schema";
import { marketplaceCopy } from "@/config/marketplace-copy";
import { handleMcp } from "@/server/mcp";
import { decideListing, listListings, marketplaceStuck, REQUESTS_PER_HOUR, sendRequest, submitListing } from "@/server/marketplace";
import { opsWatch } from "@/server/ops-watch";
import { javad, useTestDb } from "./helpers";

const db = useTestDb();
// the test reset truncates organizations (and with it every listing): put back our own listing as migration 0029 does
const SEED = readFileSync("drizzle/0029_persona-marketplace.sql", "utf8").split("--> statement-breakpoint").pop()!;
beforeEach(async () => {
  await db.execute(sql.raw(SEED));
});
const listing = { name: "Idraulica Bianchi Srl", country: "it", industry: "installers", offers: ["Caldaie e pompe di calore", "Manutenzione impianti"], needs: ["Ponteggi"], email: "Info@Bianchi.it", locale: "it-it", consent: true, consentText: "Accetto che Legend Partner inserisca la mia azienda nel Persona Marketplace." };
const req = (persona: string) => ({ persona, need: "Preventivo per una pompa di calore in un ufficio", email: "buyer@example.com", locale: "it-it", consent: true, consentText: "Accetto che la richiesta venga inoltrata." });

describe("Persona Marketplace directory", () => {
  it("our own company is the first real listing (migration), with texts in every language", async () => {
    const it = await listListings(db, { locale: "it-it" });
    const own = it.find((l) => l.own)!;
    expect(own).toMatchObject({ id: "legend-partner", country: "IT" });
    expect(own.offers[0]).toMatch(/Chiamate/);
    expect((await listListings(db, { locale: "fa-ir" })).find((l) => l.own)!.offers[0]).toMatch(/[؀-ۿ]/);
  });

  it("a company lists itself: pending until Javad publishes; contact email never public", async () => {
    const r = await submitListing(db, listing);
    const [row] = await db.select().from(marketplaceListings).where(eq(marketplaceListings.id, r.id));
    expect(row).toMatchObject({ status: "pending", source: "self", contactEmail: "info@bianchi.it", country: "IT", industry: "installers" });
    expect(row.offers).toHaveLength(2);
    expect((await listListings(db)).some((l) => l.name === listing.name)).toBe(false);
    expect(await db.select().from(leads).where(eq(leads.hook, "persona-marketplace-listing"))).toHaveLength(1);
    await decideListing(db, javad, r.id, "live");
    const live = (await listListings(db, { locale: "it-it" })).find((l) => l.name === listing.name)!;
    expect(live.industryName).toBeTruthy();
    expect(JSON.stringify(live)).not.toContain("bianchi.it");
    const evs = await db.select().from(events).where(eq(events.type, "marketplace.listing_submitted"));
    expect(JSON.stringify(evs[0].payload)).not.toContain("@");
  });

  it("refuses a listing without consent or offers", async () => {
    await expect(submitListing(db, { ...listing, consent: false })).rejects.toThrow();
    await expect(submitListing(db, { ...listing, offers: [] })).rejects.toThrow();
  });

  it("requests reach only live listings, are capped per caller, and are watched after 24 h", async () => {
    const r = await sendRequest(db, req("legend-partner"), { via: "site", ip: "1.1.1.1" });
    expect(r.to).toBe("Legend Partner");
    const pending = await submitListing(db, listing);
    const [p] = await db.select().from(marketplaceListings).where(eq(marketplaceListings.id, pending.id));
    await expect(sendRequest(db, req(p.slug), { via: "site", ip: "1.1.1.1" })).rejects.toThrow(/not found/);
    for (let i = 1; i < REQUESTS_PER_HOUR; i++) await sendRequest(db, req("legend-partner"), { via: "site", ip: "1.1.1.1" });
    await expect(sendRequest(db, req("legend-partner"), { via: "site", ip: "1.1.1.1" })).rejects.toThrow(/too many/);
    const later = new Date(Date.now() + 49 * 36e5);
    const stuck = await marketplaceStuck(db, later);
    expect(stuck.requests.length).toBe(REQUESTS_PER_HOUR);
    expect(stuck.listings.map((l) => l.id)).toContain(pending.id);
    const w = await opsWatch(db, later);
    expect(w.items.some((i) => i.key.startsWith("mk_request:"))).toBe(true);
    expect(w.items.some((i) => i.key === `mk_listing:${pending.id}`)).toBe(true);
  });

  it("AI assistants list Personas and send a request through MCP (consent required)", async () => {
    const call = (name: string, args: Record<string, unknown>) => handleMcp(db, { jsonrpc: "2.0", id: 1, method: "tools/call", params: { name, arguments: args } }, { ip: "5.5.5.5" }) as Promise<{ result: { isError: boolean; structuredContent?: Record<string, unknown> } }>;
    const list = await call("list_personas", { locale: "de-de" });
    expect((list.result.structuredContent!.personas as { id: string }[]).map((p) => p.id)).toContain("legend-partner");
    const no = await call("request_offer", { persona: "legend-partner", need: "Brauchen Hilfe bei Förderanträgen", email: "a@b.de", consent: false });
    expect(no.result.isError).toBe(true);
    const yes = await call("request_offer", { persona: "legend-partner", need: "Brauchen Hilfe bei Förderanträgen", email: "a@b.de", consent: true });
    expect(yes.result.structuredContent).toMatchObject({ status: "received" });
    const [r] = await db.select().from(marketplaceRequests).where(eq(marketplaceRequests.via, "mcp"));
    expect(r.fromEmail).toBe("a@b.de");
  });

  it("example cards are labelled and never look like named companies; copy in 4 languages without price claims", () => {
    for (const l of ["en-gb", "it-it", "de-de", "fa-ir"]) {
      const c = marketplaceCopy(l);
      expect(c.examples).toHaveLength(3);
      expect(c.exampleBadge.length).toBeGreaterThan(2);
      for (const e of c.examples) expect(e.name).not.toMatch(/\b(srl|gmbh|spa|ltd|s\.r\.l\.)\b/i);
      expect(JSON.stringify(c)).not.toMatch(/€|\bfree\b|gratis|kostenlos|رایگان|token/i);
    }
  });
});
