import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { strFromU8, unzipSync } from "fflate";
import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { auditLog, events, personaFacts, subscriptions } from "@/db/schema";
import { buildExport, csv, exportPartCount, planParts } from "@/server/data-export";
import { addFact, addPerson } from "@/server/persona";
import { addSubscription, createCustomer } from "@/server/portal";
import { detectIntent, scriptedReply } from "@/server/portal-chat";
import { partyFrom, sendFileTo, workspaceFileReply } from "@/server/workspace";
import { useTestDb } from "./helpers";

process.env.FILES_DIR = mkdtempSync(path.join(tmpdir(), "genesis-export-"));
const db = useTestDb();
const sys = { type: "system", id: "test" } as const;
const file = (name: string, size = 20) => ({ name, type: "application/pdf", bytes: new TextEncoder().encode("%PDF-1.4 " + "x".repeat(size)) });

async function customer(name = "Rossi Impianti", email = "m@rossi.test") {
  const c = await db.transaction((tx) => createCustomer(tx, sys, { name, country: "IT", industry: "installers", locale: "it", baselineEur: 4000, email, contactName: "Marco" }, "a-long-test-password"));
  await db.transaction((tx) => addSubscription(tx, sys, c.org.id, "phone-agent", "Standard", 390, new Date("2026-08-01")));
  return c;
}

const open = (bytes: Uint8Array) => unzipSync(bytes);

describe("take all your data (Persona + records + files)", () => {
  it("gives the company one ZIP with its Persona for any AI, every record, tables and its files", async () => {
    const a = await customer();
    const b = await customer("Bianchi Srl", "b@bianchi.test");
    const user = { type: "user", id: a.userId } as const;
    const pub = await addFact(db, sys, a.org.id, { kind: "supplier", title: "Grossista Nord", detail: "materiale elettrico", source: "customer" });
    await db.update(personaFacts).set({ visibility: "public" }).where(eq(personaFacts.id, pub.id));
    await addFact(db, sys, a.org.id, { kind: "supplier", title: "Fornitore segreto", source: "customer" });
    await addPerson(db, sys, a.org.id, { name: "Giulia", role: "Ufficio" });
    await addFact(db, sys, b.org.id, { kind: "supplier", title: "Altro grossista", source: "customer" });
    await db.update(subscriptions).set({ supplier: "white-label-co" }).where(eq(subscriptions.orgId, a.org.id));
    await workspaceFileReply(db, user, { orgId: a.org.id }, "it", file("listino.pdf"), "listino", null);
    await sendFileTo(db, { type: "user", id: "javad" }, partyFrom(`org:${a.org.id}`), file("offerta.pdf"), "La nostra offerta");

    const out = await buildExport(db, user, a.org.id, { lang: "it" });
    expect(out.parts).toBe(1);
    const z = open(out.bytes);
    const names = Object.keys(z);
    expect(names).toEqual(expect.arrayContaining(["README.md", "data.json", "persona/persona.md", "persona/persona.json", "persona/public-profile.jsonld", "tables/persona-facts.csv"]));
    expect(names.filter((n) => n.startsWith("files/chat/sent-by-you/"))).toHaveLength(1);
    expect(names.filter((n) => n.startsWith("files/chat/sent-to-you/"))).toHaveLength(1);

    const md = strFromU8(z["persona/persona.md"]);
    expect(md).toContain("# Persona di Rossi Impianti");
    expect(md).toContain("Grossista Nord");
    expect(md).toContain("Giulia");
    const persona = JSON.parse(strFromU8(z["persona/persona.json"]));
    expect(persona.format).toBe("legendpartner.persona");
    expect(persona.facts.map((f: { title: string }) => f.title).sort()).toEqual(["Fornitore segreto", "Grossista Nord"]);
    // the public profile only says what the company made public
    const profile = strFromU8(z["persona/public-profile.jsonld"]);
    expect(profile).toContain("Grossista Nord");
    expect(profile).not.toContain("Fornitore segreto");
    // their data only, no white-label supplier, no secrets
    const all = names.filter((n) => !n.startsWith("files/")).map((n) => strFromU8(z[n])).join("\n");
    expect(all).not.toContain("Bianchi");
    expect(all).not.toContain("Altro grossista");
    expect(all).not.toContain("white-label-co");
    expect(strFromU8(z["README.md"])).toContain("I dati della vostra impresa");

    // audited, and the team hears about it
    expect(await db.select().from(events).where(eq(events.type, "data.exported"))).toHaveLength(1);
    expect(await db.select().from(auditLog).where(eq(auditLog.action, "data.exported"))).toHaveLength(1);
  });

  it("splits files over the hosting limit into further parts; part 1 always carries the data", async () => {
    const a = await customer();
    const user = { type: "user", id: a.userId } as const;
    for (const n of ["a.pdf", "b.pdf", "c.pdf"]) await workspaceFileReply(db, user, { orgId: a.org.id }, "en", file(n, 600), null, null);
    expect(await exportPartCount(db, a.org.id, 1000)).toBe(3);
    const p1 = open((await buildExport(db, user, a.org.id, { lang: "en", partLimit: 1000 })).bytes);
    expect(Object.keys(p1)).toContain("data.json");
    expect(strFromU8(p1["README.md"])).toContain("part 1 of 3");
    const p2 = await buildExport(db, user, a.org.id, { lang: "en", part: 2, partLimit: 1000 });
    expect(p2.filename).toMatch(/part2of3\.zip$/);
    const z2 = open(p2.bytes);
    expect(Object.keys(z2)).not.toContain("data.json");
    expect(Object.keys(z2).filter((n) => n.startsWith("files/"))).toHaveLength(1);
  });

  it("plans parts and writes CSV that Excel reads", () => {
    expect(planParts([{ path: "a", key: "k", size: 5 }, { path: "b", key: "k", size: 5 }, { path: "c", key: "k", size: 20 }], 10).map((p) => p.length)).toEqual([2, 1]);
    expect(planParts([], 10)).toEqual([[]]);
    expect(csv([{ a: 'x,"y"', b: null }, { a: 1, c: new Date("2026-01-01T00:00:00Z") }])).toBe('\uFEFFa,b,c\r\n"x,""y""",,\r\n1,,2026-01-01T00:00:00.000Z\r\n');
  });

  it("answers in the chat with the download one tap away", async () => {
    const a = await customer();
    expect(detectIntent("Voglio esportare tutti i miei dati")).toBe("data");
    const r = await scriptedReply(db, a.org.id, "it", "Voglio esportare tutti i miei dati");
    expect(r.cards[0]).toMatchObject({ type: "link", href: "/portal/data/export", download: true });
  });
});
