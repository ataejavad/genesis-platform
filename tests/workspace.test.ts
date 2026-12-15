import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { events, workspaceFiles } from "@/db/schema";
import { eraseCustomer } from "@/server/privacy";
import { applyPartner, decideApplication, servicesFor } from "@/server/partners";
import { detectPartnerIntent, parseServiceDraft, partnerReply, profileCard } from "@/server/partner-chat";
import { addSubscription, createCustomer } from "@/server/portal";
import { detectIntent, scriptedReply } from "@/server/portal-chat";
import { needsYou } from "@/server/needs-you";
import { filesFor, inboundFiles, openWorkspaceFile, ourCompanyBrief, partyFrom, sendFileTo, unseenInbound, workspaceFileReply } from "@/server/workspace";
import { workspaceCopy } from "@/config/workspace-copy";
import { useTestDb } from "./helpers";

process.env.FILES_DIR = mkdtempSync(path.join(tmpdir(), "genesis-ws-"));
const db = useTestDb();
const sys = { type: "system", id: "test" } as const;
const pdf = (name = "listino.pdf") => ({ name, type: "application/pdf", bytes: new TextEncoder().encode("%PDF-1.4 test") });

async function customer(name = "Bianchi Impianti", email = "m@bianchi.test") {
  const c = await db.transaction((tx) => createCustomer(tx, sys, { name, country: "IT", industry: "installers", locale: "it", baselineEur: 4000, email, contactName: "Marco" }, "a-long-test-password"));
  await db.transaction((tx) => addSubscription(tx, sys, c.org.id, "phone-agent", "Standard", 390, new Date("2026-08-01")));
  return c;
}

describe("chat workspace", () => {
  it("finds the new intents in four languages", () => {
    expect(detectIntent("Mostrami i file condivisi")).toBe("files");
    expect(detectIntent("Show my contract")).toBe("contract");
    expect(detectIntent("قراردادم را نشان بده")).toBe("contract");
    expect(detectIntent("Zeig mir meine Rechnungen und wie ich zahle")).toBe("billing");
    expect(detectIntent("Cosa potete fare per un'azienda come la nostra?")).toBe("about");
    expect(detectIntent("I want to cancel my contract")).toBe("cancel");
    expect(detectPartnerIntent("Come possiamo collaborare?")).toBe("collaborate");
    expect(detectPartnerIntent("I want to add a service I offer")).toBe("service");
    expect(detectPartnerIntent("فایل‌های مشترک را نشان بده")).toBe("files");
  });

  it("keeps files both ways, tells the team, and lets only the right people open them", async () => {
    const a = await customer();
    const b = await customer("Verdi Srl", "v@verdi.test");
    const r = await workspaceFileReply(db, { type: "user", id: a.userId }, { orgId: a.org.id }, "it", pdf(), "listino 2027", null);
    expect(r.text).toContain("«listino.pdf»");
    expect(r.cards.map((c) => c.type)).toEqual(["teach", "files"]);
    expect((await db.select().from(events)).some((e) => e.type === "workspace.file_received")).toBe(true);
    // demo flag is not set for a real company: it shows in Needs you
    expect((await unseenInbound(db)).length).toBe(1);
    expect((await needsYou(db)).find((n) => n.id === "files")?.n).toBe(1);

    const id = r.cards[1].type === "files" ? r.cards[1].data[0].id : "";
    expect(await openWorkspaceFile(db, id, { admin: false, orgIds: [b.org.id], partnerId: null })).toBeNull();
    expect((await openWorkspaceFile(db, id, { admin: false, orgIds: [a.org.id], partnerId: null }))?.row.name).toBe("listino.pdf");
    // the team opening it clears the inbox
    await openWorkspaceFile(db, id, { admin: true, orgIds: [], partnerId: null });
    expect((await unseenInbound(db)).length).toBe(0);

    await sendFileTo(db, { type: "user", id: "javad" }, partyFrom(`org:${a.org.id}`), pdf("offerta.pdf"), "La nostra offerta");
    const files = await filesFor(db, { orgId: a.org.id });
    expect(files.map((f) => [f.name, f.direction])).toEqual([["offerta.pdf", "out"], ["listino.pdf", "in"]]);
    expect(await filesFor(db, { orgId: b.org.id })).toEqual([]);
    expect((await inboundFiles(db)).length).toBe(2);
    await expect(workspaceFileReply(db, sys, { orgId: a.org.id }, "it", { name: "x.html", type: "text/html", bytes: new Uint8Array([1]) }, null, null)).rejects.toThrow();

    // the chat answers "files" and "contract" from the customer's own data
    const f = await scriptedReply(db, a.org.id, "it", "Mostrami i file condivisi");
    expect(f.cards[0]).toMatchObject({ type: "files" });
    const k = await scriptedReply(db, a.org.id, "en", "Show my contract");
    expect(k.text).toBe(workspaceCopy("en").contracts.none);

    // erasure takes the chat files too
    await eraseCustomer(db, sys, a.org.id);
    expect(await db.select().from(workspaceFiles).where(eq(workspaceFiles.orgId, a.org.id))).toEqual([]);
  });

  it("tells a partner what is missing and adds a service they describe", async () => {
    const app = await applyPartner(db, { kind: "person", name: "Giulia Test Partner", email: "g@partner.test", country: "IT", languages: ["it"], skills: ["crm"], consent: true });
    await decideApplication(db, sys, app.id, true, "a-long-test-password");
    const before = await profileCard(db, app.id);
    expect(before.missing).toEqual(expect.arrayContaining(["iban", "services"]));

    const ask = await partnerReply(db, app.id, "it", "Voglio aggiungere un servizio che offro");
    expect(ask.text).toBe(workspaceCopy("it").partner.serviceAsk);
    const card = await partnerReply(db, app.id, "it", "Modulo contatti collegato al CRM, 300 € fisso, 5 giorni", ask.text);
    expect(card.cards[0]).toEqual({ type: "service", data: { title: "Modulo contatti collegato al CRM", priceModel: "fixed", priceEur: 300, deliveryDays: 5 } });
    expect(await servicesFor(db, app.id)).toEqual([]);
    expect(parseServiceDraft("SEO audit, €45 per hour, 3 days")).toMatchObject({ priceModel: "hourly", priceEur: 45, deliveryDays: 3 });
    expect(parseServiceDraft("سئو، ۴۰۰ یورو، ۷ روز")).toMatchObject({ title: "سئو", priceEur: 400, deliveryDays: 7 });
    expect(parseServiceDraft("just a title")).toBeNull();
  });

  it("knows our company from public facts and the catalogue only", async () => {
    const b = await ourCompanyBrief(db, "it");
    expect(b.name).toBeTruthy();
    expect(b.howWeWork.join(" ")).toMatch(/fixed monthly fee/);
    expect(Array.isArray(b.offerings)).toBe(true);
  });
});
