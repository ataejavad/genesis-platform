import { and, asc, eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { accessGrants, accessLog, events, notifications, personaFacts, workspaceFiles } from "@/db/schema";
import { learn } from "@/server/brain";
import { notifyEvent } from "@/server/notify";
import { renewalAlerts } from "@/server/persona";
import { createCustomer } from "@/server/portal";
import { detectIntent, scriptedReply } from "@/server/portal-chat";
import { grantAccess, openShared, openSharedFile, profileOf, providersFor, replaceLink, revokeAccess, savePlatform, setDocument, setProfileField, sharingHome, sharingKpi } from "@/server/sharing";
import { putFile } from "@/server/files";
import { useTestDb } from "./helpers";

const db = useTestDb();
const sys = { type: "system", id: "test" } as const;
const me = { type: "user", id: "u-test" } as const;
const day = 864e5;
const tokenOf = (url: string) => url.split("/share/")[1];

async function customer(name = "Bianchi Impianti", email = "m@bianchi.test") {
  return db.transaction((tx) => createCustomer(tx, sys, { name, country: "IT", industry: "installers", locale: "it", baselineEur: 4000, email, contactName: "Marco" }, "a-long-test-password"));
}

async function file(orgId: string, name = "fatture-2026.pdf") {
  const key = await putFile(Buffer.from("%PDF-1.4 test"));
  const [f] = await db.insert(workspaceFiles).values({ orgId, direction: "in", name, type: "application/pdf", size: 13, fileKey: key, createdBy: "user:u-test" }).returning();
  return f;
}

describe("One profile, shared with consent", () => {
  it("reuses what the Persona knows and keeps the history of every detail", async () => {
    const a = await customer();
    await learn(db, sys, a.org.id, [{ area: "profile", kind: "fact", title: "Partita IVA: IT01234567890" }], "build", "active");
    expect(await profileOf(db, a.org.id)).toMatchObject({ legal_name: "Bianchi Impianti", vat: "IT01234567890" });
    await setProfileField(db, me, a.org.id, "pec", "bianchi@pec.example", "it");
    await setProfileField(db, me, a.org.id, "pec", "amministrazione@pec.example", "it");
    expect((await profileOf(db, a.org.id)).pec).toBe("amministrazione@pec.example");
    const pec = await db.select().from(personaFacts).where(and(eq(personaFacts.orgId, a.org.id), eq(personaFacts.kind, "identity")));
    expect(pec.map((f) => f.status).sort()).toEqual(["active", "superseded"]);
    await expect(setProfileField(db, me, a.org.id, "password", "x")).rejects.toThrow(/unknown field/);
  });

  it("gives a finance firm exactly the ticked part through one private link, logs every opening and stops at once", async () => {
    const a = await customer();
    const b = await customer("Verdi Srl", "v@verdi.test");
    await setProfileField(db, me, a.org.id, "vat", "IT01234567890");
    await setProfileField(db, me, a.org.id, "contact_name", "Marco Bianchi");
    await learn(db, sys, a.org.id, [{ area: "money", kind: "cost", title: "Energia: 2.400 €/mese" }, { area: "suppliers", kind: "supplier", title: "Fornitore (energia): Enel" }], "build", "active");
    const invoices = await file(a.org.id);
    const other = await file(b.org.id, "verdi.pdf");

    // another company's file cannot be shared, and an empty scope is refused
    await expect(grantAccess(db, me, a.org.id, { providerName: "Studio Rossi", providerKind: "finance", fileIds: [other.id] })).rejects.toThrow(/not your company/);
    await expect(grantAccess(db, me, a.org.id, { providerName: "Studio Rossi" })).rejects.toThrow(/at least one/);

    const r = await grantAccess(db, me, a.org.id, { providerName: "Studio Rossi", providerKind: "finance", purpose: "Analisi dei conti 2026", fields: ["legal_name", "vat", "nonsense"], fileIds: [invoices.id], areas: ["money", "people"], days: 30, email: "info@studiorossi.example" }, "it");
    expect(r.url).toMatch(/\/share\/sh_/);
    const [g] = await db.select().from(accessGrants).where(eq(accessGrants.id, r.grant.id));
    // only the hash is stored; unknown fields and the people area are dropped
    expect(g.tokenHash).not.toContain(tokenOf(r.url));
    expect(g.fields).toEqual(["legal_name", "vat"]);
    expect(g.areas).toEqual(["money"]);
    // the provider is the company's own (others don't see it) and a private Persona fact
    expect((await providersFor(db, a.org.id, "IT")).map((p) => p.name)).toContain("Studio Rossi");
    expect((await providersFor(db, b.org.id, "IT")).map((p) => p.name)).not.toContain("Studio Rossi");
    const rel = await db.select().from(personaFacts).where(and(eq(personaFacts.orgId, a.org.id), eq(personaFacts.kind, "platform")));
    expect(rel).toEqual([expect.objectContaining({ area: "deals", title: "Lavora con: Studio Rossi", visibility: "private" })]);
    // the link went to the provider in the company's name
    const sent = await db.select().from(notifications).where(eq(notifications.template, "accessShared"));
    expect(sent).toHaveLength(1);
    expect(sent[0]).toMatchObject({ email: "info@studiorossi.example" });
    expect(sent[0].body).toContain("Bianchi Impianti");

    const seen = await openShared(db, tokenOf(r.url), "api");
    expect(seen).not.toBeNull();
    expect(seen!.details).toEqual([{ key: "legal_name", label: "Ragione sociale", value: "Bianchi Impianti" }, { key: "vat", label: "Partita IVA", value: "IT01234567890" }]);
    expect(JSON.stringify(seen)).not.toMatch(/Marco Bianchi|Enel|verdi/);
    expect(seen!.profile).toEqual([{ area: "money", label: expect.any(String), items: [{ title: "Energia: 2.400 €/mese", detail: null }] }]);
    expect(seen!.files.map((f) => f.name)).toEqual(["fatture-2026.pdf"]);
    expect((await openSharedFile(db, tokenOf(r.url), invoices.id))?.name).toBe("fatture-2026.pdf");
    expect(await openSharedFile(db, tokenOf(r.url), other.id)).toBeNull();
    expect(await openShared(db, "sh_unknown_token_value_123456", "page")).toBeNull();

    // the company is told the first time, and sees the log
    for (const e of await db.select().from(events).orderBy(asc(events.id))) await notifyEvent(db, e);
    const opened = await db.select().from(notifications).where(eq(notifications.template, "accessOpened"));
    expect(opened).toHaveLength(1);
    expect(opened[0].body).toContain("Studio Rossi");
    let home = await sharingHome(db, a.org.id, "it");
    expect(home.grants[0]).toMatchObject({ state: "active", views: 2 });
    expect(home.grants[0].log.map((l) => l.what).sort()).toEqual(["api", "file"]);
    expect(await sharingHome(db, b.org.id, "it")).toMatchObject({ grants: [] });

    // a new link replaces the old one; stopping ends it at once and the attempt is logged
    const fresh = await replaceLink(db, me, a.org.id, r.grant.id);
    expect(await openShared(db, tokenOf(r.url), "page")).toBeNull();
    expect(await openShared(db, tokenOf(fresh.url), "page")).not.toBeNull();
    await expect(revokeAccess(db, me, b.org.id, r.grant.id)).rejects.toThrow(/not found/);
    await revokeAccess(db, me, a.org.id, r.grant.id);
    expect(await openShared(db, tokenOf(fresh.url), "page")).toBeNull();
    const log = await db.select().from(accessLog).where(eq(accessLog.grantId, r.grant.id));
    expect(log.filter((l) => l.what === "refused")).toHaveLength(1);
    home = await sharingHome(db, a.org.id, "it");
    expect(home.grants[0].state).toBe("revoked");
    expect((await sharingKpi(db)).total).toBe(1);
  });

  it("access ends by itself on its date", async () => {
    const a = await customer();
    const r = await grantAccess(db, me, a.org.id, { providerName: "Banca Test Locale", providerKind: "bank", fields: ["legal_name"], days: 7 });
    expect(await openShared(db, tokenOf(r.url), "page", new Date(Date.now() + 8 * day))).toBeNull();
    expect((await sharingHome(db, a.org.id, "en", new Date(Date.now() + 8 * day))).grants[0].state).toBe("expired");
  });

  it("listed providers pre-fill the usual scope and are shared by every company", async () => {
    const a = await customer();
    const p = await savePlatform(db, sys, null, { name: "Commercialisti Associati Test", kind: "finance", country: "IT", fields: ["legal_name", "vat"], docs: ["financials"], areas: ["money"] });
    expect((await providersFor(db, a.org.id, "IT"))[0]).toMatchObject({ id: p.id, areas: ["money"] });
    expect((await providersFor(db, a.org.id, "DE")).some((x) => x.id === p.id)).toBe(false);
    const r = await grantAccess(db, me, a.org.id, { platformId: p.id, docs: ["financials"] });
    expect(r.provider.name).toBe("Commercialisti Associati Test");
    await expect(savePlatform(db, sys, null, { name: "Bad", website: "javascript:alert(1)" })).rejects.toThrow();
  });

  it("a document's valid-until date feeds the 30-day renewal reminder", async () => {
    const a = await customer();
    const until = new Date(Date.now() + 20 * day).toISOString().slice(0, 10);
    await setDocument(db, me, a.org.id, "tax_clearance", until, "it");
    const home = await sharingHome(db, a.org.id, "it");
    expect(home.docs.find((d) => d.key === "tax_clearance")).toMatchObject({ state: "expiring", validUntil: until });
    expect((await renewalAlerts(db)).reminded).toBe(1);
  });

  it("the chat understands the ask in four languages and answers with the card", async () => {
    for (const t of ["Give a provider access to my data", "Vorrei dare accesso ai miei conti allo studio", "Ich möchte meinem Steuerberater Zugriff geben", "می‌خواهم به شرکت مالی دسترسی بدهم"]) expect(detectIntent(t)).toBe("share");
    expect(detectIntent("Show my apps")).toBe("apps");
    const a = await customer();
    const reply = await scriptedReply(db, a.org.id, "it", "Dare accesso ai miei dati a un fornitore");
    expect(reply.cards[0]?.type).toBe("share");
  });
});
