import { eq } from "drizzle-orm";
import { afterEach, describe, expect, it } from "vitest";
import { brainConnections, brainItems, personaFacts } from "@/db/schema";
import { mockMailbox, setMailboxForTests } from "@/providers/mailbox";
import { mockTeamChat, setTeamChatForTests } from "@/providers/team-chat";
import { authenticateAgent } from "@/server/api-keys";
import { brainForApi, brainFromApi, brokenConnections, buildTurn, buildStepOf, connectionsOf, createPersonaKey, disconnect, factsFor, factsFromText, finishConnect, learn, linkedRecords, partnerOrg, personaPanel, pushBrainUpdate, saveWebhook, startConnect, syncBrain, wantsBuild } from "@/server/brain";
import { brainCopy } from "@/config/brain-copy";
import { applyPartner, decideApplication } from "@/server/partners";
import { personaSnapshot } from "@/server/persona";
import { setFactVisibility } from "@/server/persona-intake";
import { createCustomer } from "@/server/portal";
import { eraseCustomer } from "@/server/privacy";
import { useTestDb } from "./helpers";

const db = useTestDb();
const sys = { type: "system", id: "test" } as const;
const publicDns = async () => ["93.184.216.34"];

async function customer(name = "Bianchi Impianti", email = "m@bianchi.test") {
  return db.transaction((tx) => createCustomer(tx, sys, { name, country: "IT", industry: "installers", locale: "it", baselineEur: 4000, email, contactName: "Marco" }, "a-long-test-password"));
}

afterEach(() => {
  setMailboxForTests(null);
  setTeamChatForTests(null);
});

describe("Brain: facts from the conversation", () => {
  it("reads plain facts in four languages", () => {
    expect(factsFromText("Abbiamo 2 stabilimenti e 35 dipendenti", "it").map((f) => f.title)).toEqual(["Persone: 35", "Sedi: 2"]);
    expect(factsFromText("our energy supplier is Enel", "en")[0]).toMatchObject({ kind: "supplier", title: "Supplier (energy): Enel" });
    expect(factsFromText("ما ۱۲ نفر هستیم", "fa")[0].title).toBe("تعداد نفرات: 12");
    expect(factsFromText("quanto costa?", "it")).toEqual([]);
  });

  it("adds low-risk facts at once and keeps outward ones as suggestions, never twice", async () => {
    const c = await customer();
    const r = await learn(db, sys, c.org.id, [{ kind: "fact", area: "people", title: "Persone: 35" }, { kind: "offer", title: "Impianti fotovoltaici chiavi in mano" }], "chat");
    expect(r.added.map((x) => x.title)).toEqual(["Persone: 35"]);
    expect(r.suggested.map((x) => x.title)).toEqual(["Impianti fotovoltaici chiavi in mano"]);
    const again = await learn(db, sys, c.org.id, [{ kind: "fact", area: "people", title: "persone: 35 " }], "chat");
    expect(again.added).toEqual([]);
    const [f] = await db.select().from(personaFacts).where(eq(personaFacts.id, r.added[0].id));
    expect(f).toMatchObject({ status: "active", visibility: "private", source: "chat" });
    // a newer "Persone: 40" replaces "Persone: 35"; the old one stays as superseded
    const newer = await learn(db, sys, c.org.id, [{ kind: "fact", area: "people", title: "Persone: 40" }], "chat");
    const [old] = await db.select().from(personaFacts).where(eq(personaFacts.id, r.added[0].id));
    const [now] = await db.select().from(personaFacts).where(eq(personaFacts.id, newer.added[0].id));
    expect(old.status).toBe("superseded");
    expect(now).toMatchObject({ status: "active", supersedes: old.id });
  });
});

describe("Brain: Build your Persona in the chat", () => {
  it("asks for the website, then at most four one-tap questions, then shows the meter", async () => {
    const c = await customer();
    const b = brainCopy("it").build;
    const actor = { type: "user", id: c.userId } as const;
    expect(wantsBuild(b.ask, "it")).toBe(true);
    expect(wantsBuild("crea la persona della mia azienda", "it")).toBe(true);
    expect(wantsBuild("quanto pago?", "it")).toBe(false);
    const t1 = (await buildTurn(db, actor, c.org.id, "it", "portal", b.ask, undefined))!;
    expect(t1.text).toBe(b.site);
    expect(t1.cards).toEqual([{ type: "choices", options: [b.noSite] }]);
    const t2 = (await buildTurn(db, actor, c.org.id, "it", "portal", b.noSite, t1.text))!;
    expect(buildStepOf(t2.text, "it", "portal")).toBe("sell");
    const t3 = (await buildTurn(db, actor, c.org.id, "it", "portal", "Impianti elettrici per aziende", t2.text))!;
    expect(t3.cards[0]).toMatchObject({ type: "learned" });
    expect(t3.cards.at(-1)).toEqual({ type: "choices", options: b.customerOpts });
    const t4 = (await buildTurn(db, actor, c.org.id, "it", "portal", "Aziende", t3.text))!;
    const t5 = (await buildTurn(db, actor, c.org.id, "it", "portal", "10–49", t4.text))!;
    const t6 = (await buildTurn(db, actor, c.org.id, "it", "portal", "2–3", t5.text))!;
    expect(t6.cards.at(-1)).toMatchObject({ type: "persona", data: { href: "/portal/company" } });
    const kept = await db.select().from(personaFacts).where(eq(personaFacts.orgId, c.org.id));
    expect(kept.map((k) => k.title)).toEqual(expect.arrayContaining(["Impianti elettrici per aziende", "Aziende", "Persone: 10–49", "Sedi: 2–3"]));
    // a sentence instead of a one-tap answer leaves the build
    expect(await buildTurn(db, actor, c.org.id, "it", "portal", "Quanto costa il servizio di manutenzione?", t4.text)).toBeNull();
    // not part of the build: null
    expect(await buildTurn(db, actor, c.org.id, "it", "portal", "ciao", "Buongiorno")).toBeNull();
    // a second build skips what is already known
    const again = (await buildTurn(db, actor, c.org.id, "it", "portal", b.noSite, b.site))!;
    expect(again.cards.at(-1)).toMatchObject({ type: "persona" });
    expect((await personaPanel(db, c.org.id, "it")).completeness).toBeGreaterThan(0);
  });

  it("keeps a VAT number given instead of a website", async () => {
    const c = await customer();
    const t = (await buildTurn(db, sys, c.org.id, "en", "portal", "IT 01234567890", brainCopy("en").build.site))!;
    expect(t.cards[0]).toMatchObject({ type: "learned", data: [{ title: "VAT number: IT01234567890" }] });
  });

  it("works on a partner's own company", async () => {
    const app = await applyPartner(db, { kind: "person", name: "Giulia Test Partner", email: "g@partner.test", country: "IT", languages: ["it"], skills: ["crm"], consent: true });
    await decideApplication(db, sys, app.id, true, "a-long-test-password");
    const orgId = await partnerOrg(db, app.id);
    const t = (await buildTurn(db, sys, orgId, "en", "partner", brainCopy("en").build.ask, undefined))!;
    const t2 = (await buildTurn(db, sys, orgId, "en", "partner", brainCopy("en").build.noSite, t.text))!;
    expect(t2.text.endsWith(brainCopy("en").build.sellPartner)).toBe(true);
    expect((await linkedRecords(db, { orgId, partnerId: app.id })).map((g) => g.key)).toEqual(["contracts", "files", "items"]);
  });
});

describe("Brain: who sees what", () => {
  it("managers-only facts stay out of the Face, the API and a member's chat", async () => {
    const c = await customer();
    const r = await learn(db, sys, c.org.id, [{ kind: "fact", title: "Margine 22%" }, { kind: "fact", title: "Sede a Brescia" }], "chat");
    await setFactVisibility(db, sys, c.org.id, r.added[0].id, "owner");
    await setFactVisibility(db, sys, c.org.id, r.added[1].id, "public");
    expect((await factsFor(db, c.org.id, "outside")).map((f) => f.title)).toEqual(["Sede a Brescia"]);
    expect((await factsFor(db, c.org.id, "team")).map((f) => f.title)).toEqual(["Sede a Brescia"]);
    expect((await factsFor(db, c.org.id, "manager")).length).toBe(2);
    expect((await brainForApi(db, c.org.id)).facts.map((f) => f.title)).toEqual(["Sede a Brescia"]);
    const snap = await personaSnapshot(db, c.org.id, "it", 40, ["company", "private", "public"]);
    expect(snap?.facts.map((f) => f.title)).toEqual(["Sede a Brescia"]);
  });
});

describe("Brain: connected apps", () => {
  it("connects a mailbox, reads senders and subjects, suggests frequent contacts, disconnects", async () => {
    const c = await customer();
    const now = new Date();
    const mails = [1, 2, 3, 4].map((i) => ({ id: `m${i}`, fromDomain: "acme-forniture.it", subject: `Ordine ${i}`, at: new Date(now.getTime() - i * 36e5), link: null }));
    setMailboxForTests(mockMailbox(mails));
    const { url } = await startConnect(db, sys, c.org.id, "mailbox", "/portal/company");
    const state = new URL(url).searchParams.get("state")!;
    await expect(finishConnect(db, sys, "mailbox", "code", `${state.split(".")[0]}.forged`)).rejects.toThrow(/does not match/);
    expect((await finishConnect(db, sys, "mailbox", "code", state)).returnTo).toBe("/portal/company");
    const [row] = await db.select().from(brainConnections).where(eq(brainConnections.orgId, c.org.id));
    expect(row.status).toBe("connected");
    expect(row.secret).not.toContain("mock-token");
    const r = await syncBrain(db, now);
    expect(r).toMatchObject({ items: 4, suggested: 1, failed: 0 });
    expect((await syncBrain(db, new Date(now.getTime() + 1000))).items).toBe(0);
    const facts = await db.select().from(personaFacts).where(eq(personaFacts.orgId, c.org.id));
    expect(facts.find((f) => f.kind === "contact")).toMatchObject({ status: "suggested", title: "Contatto frequente: acme-forniture.it" });
    expect((await connectionsOf(db, c.org.id)).mailbox.row?.status).toBe("connected");
    await disconnect(db, sys, c.org.id, row.id);
    const [off] = await db.select().from(brainConnections).where(eq(brainConnections.id, row.id));
    expect(off).toMatchObject({ status: "off", secret: null });
  });

  it("tells Slack and a signed webhook what it learned; a failing app needs attention", async () => {
    const c = await customer();
    const posted: string[] = [];
    setTeamChatForTests(mockTeamChat([], posted));
    const { url } = await startConnect(db, sys, c.org.id, "team_chat", "/portal/company");
    await finishConnect(db, sys, "team_chat", "code", new URL(url).searchParams.get("state")!);
    await expect(saveWebhook(db, sys, c.org.id, "http://example.com/hook", { resolve: publicDns })).rejects.toThrow(/https/);
    await expect(saveWebhook(db, sys, c.org.id, "https://intranet.example/hook", { resolve: async () => ["10.0.0.5"] })).rejects.toThrow(/public/);
    await saveWebhook(db, sys, c.org.id, "https://hooks.example.com/persona", { resolve: publicDns });
    const calls: { url: string; headers: Record<string, string>; body: string }[] = [];
    const fetchImpl = (async (u: string, init: RequestInit) => {
      calls.push({ url: u, headers: init.headers as Record<string, string>, body: String(init.body) });
      return new Response("ok");
    }) as unknown as typeof fetch;
    const r = await learn(db, sys, c.org.id, [{ kind: "fact", title: "Sedi: 2" }], "chat");
    expect(await pushBrainUpdate(db, { orgId: c.org.id, op: "learned", added: r.added.map((x) => x.id) }, fetchImpl)).toBe(2);
    expect(posted[0]).toContain("Sedi: 2");
    expect(calls[0].url).toBe("https://hooks.example.com/persona");
    expect(calls[0].headers["x-persona-signature"]).toMatch(/^sha256=[0-9a-f]{64}$/);
    expect(JSON.parse(calls[0].body).facts[0].title).toBe("Sedi: 2");
    const failing = (async () => new Response("no", { status: 500 })) as unknown as typeof fetch;
    await pushBrainUpdate(db, { orgId: c.org.id, op: "learned", added: r.added.map((x) => x.id) }, failing);
    expect((await brokenConnections(db)).map((b) => b.connector)).toEqual(["webhook"]);
  });

  it("the company's own API key reads and writes only its Persona", async () => {
    const c = await customer();
    const other = await customer("Rossi Srl", "r@rossi.test");
    const k = await createPersonaKey(db, sys, c.org.id);
    const auth = await authenticateAgent(db, `Bearer ${k.key}`, "persona:write");
    expect(auth.orgId).toBe(c.org.id);
    await expect(authenticateAgent(db, `Bearer ${k.key}`, "portal:write")).rejects.toThrow(/scope/);
    const r = await brainFromApi(db, auth.actor, c.org.id, { facts: [{ kind: "tool", title: "Gestionale: Danea" }], items: [{ id: "crm-1", title: "Offerta Verdi", url: "https://crm.example.com/1" }] });
    expect(r).toEqual({ items: 1, suggested: 1 });
    expect((await db.select().from(brainItems).where(eq(brainItems.orgId, c.org.id))).length).toBe(1);
    expect((await db.select().from(personaFacts).where(eq(personaFacts.orgId, other.org.id))).filter((f) => f.title.includes("Danea"))).toEqual([]);
    await expect(brainFromApi(db, auth.actor, c.org.id, { facts: "nope" })).rejects.toThrow();
  });

  it("erasing a customer removes its connections and stops its keys", async () => {
    const c = await customer();
    const k = await createPersonaKey(db, sys, c.org.id);
    await saveWebhook(db, sys, c.org.id, "https://hooks.example.com/x", { resolve: publicDns });
    await eraseCustomer(db, sys, c.org.id);
    expect(await db.select().from(brainConnections).where(eq(brainConnections.orgId, c.org.id))).toEqual([]);
    await expect(authenticateAgent(db, `Bearer ${k.key}`, "persona:read")).rejects.toThrow(/revoked/);
  });
});
