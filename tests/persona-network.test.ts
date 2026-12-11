import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { events, leads, visitors } from "@/db/schema";
import { networkCopy } from "@/config/network-copy";
import { joinNetwork, NETWORK_GATE, NETWORK_HOOK, networkBoard } from "@/server/persona-network";
import { useTestDb } from "./helpers";

const db = useTestDb();
const base = { email: "Owner@Rossi-Impianti.it", side: "offer", country: "it", locale: "it-it", consent: true, consentText: "Accetto che Legend Partner mi scriva via email sulla rete Persona." };

describe("Persona Marketplace waiting list", () => {
  it("stores a lead with consent, the side, an event, and folds into the visitor record", async () => {
    const [v] = await db.insert(visitors).values({ basis: "all" }).returning();
    const r = await joinNetwork(db, { ...base, industry: "installers" }, { vid: v.id });
    const [l] = await db.select().from(leads).where(eq(leads.id, r.id));
    expect(l).toMatchObject({ email: "owner@rossi-impianti.it", hook: NETWORK_HOOK, industry: NETWORK_HOOK, country: "IT", tags: ["network-offer"] });
    expect(l.answers).toMatchObject({ side: "offer", trade: "installers" });
    expect(l.consentText).toContain("rete Persona");
    const [row] = await db.select().from(visitors).where(eq(visitors.id, v.id));
    expect(row.leadId).toBe(r.id);
    expect(row.facts).toMatchObject({ network: "offer" });
    const evs = await db.select().from(events).where(eq(events.type, "persona_network.joined"));
    expect(evs).toHaveLength(1);
    // no email address in events (they are forwarded to automations)
    expect(JSON.stringify(evs[0].payload)).not.toContain("@");
    // the double opt-in email follows from lead.captured, as for every hub sign-up
    expect(await db.select().from(events).where(eq(events.type, "lead.captured"))).toHaveLength(1);
  });

  it("refuses without consent or with a bot-filled honeypot; asking again updates the side", async () => {
    await expect(joinNetwork(db, { ...base, consent: false })).rejects.toThrow();
    await expect(joinNetwork(db, { ...base, website: "spam" })).rejects.toThrow();
    await joinNetwork(db, base);
    const again = await joinNetwork(db, { ...base, side: "both" });
    expect(again.repeat).toBe(true);
    const b = await networkBoard(db);
    expect(b).toMatchObject({ waitlist: 1, by: { offer: 0, find: 0, both: 1 }, paying: 0 });
    expect(b.gate).toMatchObject({ paying: NETWORK_GATE.paying, reached: false });
  });

  it("has professional copy in all four languages, results first, no price claims", () => {
    for (const l of ["en-gb", "it-it", "de-de", "fa-ir"]) {
      const c = networkCopy(l);
      expect(c.steps).toHaveLength(3);
      expect(c.consent).toContain("{brand}");
      const all = JSON.stringify(c);
      expect(all).not.toMatch(/€|\bfree\b|gratis|kostenlos|رایگان|token|AI agent/i);
    }
    expect(networkCopy("it-it").title).not.toBe(networkCopy("en-gb").title);
  });
});
