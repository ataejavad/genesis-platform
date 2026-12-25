import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { apiKeys, events, exchangeIntros, exchangePosts, marketAgentHits, marketAgents, marketTenders, notifications, trustProfiles } from "@/db/schema";
import { mockTenders } from "@/providers/tenders";
import { authenticateAgent } from "@/server/api-keys";
import { answerIntro, myExchange, postFromPartner, postFromPortal, setListed } from "@/server/exchange";
import { createAgentKey, decideHit, expressInterest, keyWho, marketCounts, marketList, marketTenderList, myAgents, newHits, postFromAgent, publicAgents, runAgents, saveAgent, setAgentStatus, syncTenders } from "@/server/market";
import { handleMcp } from "@/server/mcp";
import { notifyEvent } from "@/server/notify";
import { applyPartner, decideApplication } from "@/server/partners";
import { createCustomer } from "@/server/portal";
import { useTestDb } from "./helpers";

const db = useTestDb();
const sys = { type: "system", id: "test" } as const;

async function customer(name: string, email: string) {
  return db.transaction((tx) => createCustomer(tx, sys, { name, country: "IT", industry: "manufacturing", locale: "en", email, contactName: name }, "a-long-test-password"));
}
async function supplier(name: string, email: string) {
  const app = await applyPartner(db, { kind: "company", name, email, country: "IT", languages: ["it"], skills: ["industry"], consent: true });
  await decideApplication(db, sys, app.id, true, "a-long-test-password");
  return app.id;
}
const need = { door: "need", text: "We need 5000 printed cardboard boxes every month", area: "products", answers: {}, lang: "en" } as const;

describe("Marketplace lists", () => {
  it("shows posts the company chose to show, without names; unlisting takes it out", async () => {
    const c = await customer("Bianchi Imballaggi", "m@bianchi.test");
    const r = await postFromPortal(db, sys, c.org.id, "m@bianchi.test", need);
    const hidden = await postFromPortal(db, sys, c.org.id, "m@bianchi.test", { ...need, text: "We need a private warehouse cleaning service", listed: false });
    const list = await marketList(db, { kind: "need", lang: "en" });
    expect(list.map((x) => x.id)).toEqual([r.postId]);
    expect(JSON.stringify(list)).not.toContain("Bianchi");
    expect(JSON.stringify(list)).not.toContain("m@bianchi");
    expect(list.map((x) => x.id)).not.toContain(hidden.postId);
    await setListed(db, sys, { orgId: c.org.id }, r.postId, false);
    expect(await marketList(db, { kind: "need" })).toEqual([]);
    expect((await myExchange(db, { orgId: c.org.id })).posts.find((p) => p.id === r.postId)?.listed).toBe(false);
  });

  it("shows a company's trust level only when it made its badge public; suppliers stay white-label", async () => {
    const c = await customer("Verde Srl", "v@verde.test");
    await postFromPortal(db, sys, c.org.id, "v@verde.test", need);
    await db.insert(trustProfiles).values({ orgId: c.org.id, level: "verified", score: 80, parts: [], public: true });
    expect((await marketList(db, { kind: "need" }))[0].trust).toBe("verified");
    await db.update(trustProfiles).set({ public: false }).where(eq(trustProfiles.orgId, c.org.id));
    expect((await marketList(db, { kind: "need" }))[0].trust).toBeNull();
  });

  it("filters by words and counts real listings only", async () => {
    const c = await customer("Demo Test Co", "demo@local.test");
    await postFromPortal(db, sys, c.org.id, "demo@local.test", need);
    const s = await supplier("Cartotecnica Rossi", "r@rossi.test");
    await postFromPartner(db, sys, s, { door: "offer", text: "We make printed cardboard boxes and packaging", area: "products", answers: {}, lang: "en" });
    expect((await marketList(db, { kind: "offer", q: "boxes" })).length).toBe(1);
    expect((await marketList(db, { kind: "offer", q: "software" })).length).toBe(0);
    const n = await marketCounts(db);
    expect(n.supply).toBe(1);
  });
});

describe("Interested", () => {
  it("opens a double opt-in match with the interested side's yes; two yeses connect", async () => {
    const c = await customer("Bianchi Imballaggi", "m@bianchi.test");
    const posted = await postFromPortal(db, sys, c.org.id, "m@bianchi.test", { ...need, text: "We need a special laser engraving service for glass" });
    const s = await supplier("Vetro Laser", "l@vetro.test");
    const who = { viewer: { partnerId: s }, email: "l@vetro.test", actor: sys };
    const r = await expressInterest(db, who, { post: posted.postId, text: "We do laser engraving on glass, 2 weeks", lang: "en" });
    const [intro] = await db.select().from(exchangeIntros).where(eq(exchangeIntros.id, r.introId));
    expect(intro.offerAnswer).toBe("yes");
    expect(intro.why).toContain("interest");
    const [mine] = await db.select().from(exchangePosts).where(eq(exchangePosts.id, r.myPost));
    expect(mine.kind).toBe("offer");
    expect(mine.listed).toBe(false);
    // the post owner answers yes → connected
    const a = await answerIntro(db, sys, { orgId: c.org.id }, r.introId, true);
    expect(["connected", "connecting", "waiting_check"]).toContain(a.status);
    // own post and repeat are handled
    await expect(expressInterest(db, { viewer: { orgId: c.org.id }, email: "m@bianchi.test", actor: sys }, { post: posted.postId })).rejects.toThrow(/own/);
    const [ev] = await db.select().from(events).where(eq(events.type, "market.interest"));
    expect(JSON.stringify(ev.payload)).not.toContain("laser engraving on glass, 2 weeks");
  });

  it("a hidden post cannot be answered from outside", async () => {
    const c = await customer("Bianchi Imballaggi", "m@bianchi.test");
    const p = await postFromPortal(db, sys, c.org.id, "m@bianchi.test", { ...need, listed: false });
    const s = await supplier("Cartotecnica Rossi", "r@rossi.test");
    await expect(expressInterest(db, { viewer: { partnerId: s }, email: "r@rossi.test", actor: sys }, { post: p.postId })).rejects.toThrow(/not found/i);
  });
});

describe("Tenders", () => {
  it("adds open tenders per area × country once, and expires past deadlines", async () => {
    const now = new Date("2026-12-20T06:00:00Z");
    const src = mockTenders([
      { ref: "123-2026", title: "Supply of packaging materials and components", buyer: "Comune di Prato", country: "IT", url: "https://ted.europa.eu/en/notice/-/detail/123-2026", publishedAt: new Date("2026-12-10"), deadline: new Date("2027-01-15") },
      { ref: "124-2026", title: "Old materials tender", buyer: "ASL", country: "IT", url: "https://ted.europa.eu/x", publishedAt: new Date("2026-12-09"), deadline: new Date("2026-12-19") },
    ]);
    const r = await syncTenders(db, now, src);
    expect(r.added).toBe(1);
    expect((await syncTenders(db, now, src)).added).toBe(0);
    const list = await marketTenderList(db, { country: "IT" });
    expect(list[0]).toMatchObject({ buyer: "Comune di Prato", url: expect.stringContaining("ted.europa.eu") });
    await syncTenders(db, new Date("2027-01-16T06:00:00Z"), mockTenders([]));
    expect(await marketTenderList(db, {})).toEqual([]);
  });

  it("fails the job when every search fails", async () => {
    await expect(syncTenders(db, new Date(), { provider: "ted", search: async () => { throw new Error("blocked"); } })).rejects.toThrow(/all .* searches failed/);
  });
});

describe("Company agents", () => {
  it("a selling agent finds matching demand and tenders, emails once a day, and may say interested within its cap", async () => {
    const buyer = await customer("Bianchi Imballaggi", "m@bianchi.test");
    const now = new Date();
    const p = await postFromPortal(db, sys, buyer.org.id, "m@bianchi.test", need);
    await db.insert(marketTenders).values({ source: "ted", ref: "9-2026", title: "Printed cardboard boxes for the municipal archive", buyer: "Comune", country: "IT", area: "products", url: "https://ted.europa.eu/9", publishedAt: now });
    const s = await supplier("Cartotecnica Rossi", "r@rossi.test");
    const v = { partnerId: s };
    const a = await saveAgent(db, sys, v, { mission: "sell", brief: "printed cardboard boxes and packaging", area: "products", countries: ["IT"], authority: "interest", public: true });
    const run = await runAgents(db, new Date(now.getTime() + 1000));
    expect(run.hits).toBe(2);
    expect(run.interested).toBe(1);
    const mine = await myAgents(db, v);
    expect(mine.hits.map((h) => (h.tender ? "tender" : h.status)).sort()).toEqual(["interested", "tender"]);
    expect(await newHits(db, v)).toBe(1); // the tender waits for the company
    const [intro] = await db.select().from(exchangeIntros).where(eq(exchangeIntros.needId, p.postId));
    expect(intro.offerAnswer).toBe("yes");
    const found = await db.select().from(events).where(eq(events.type, "market.agent_found"));
    expect(found.length).toBe(1);
    await notifyEvent(db, found[0]);
    const [mail] = await db.select().from(notifications).where(eq(notifications.template, "marketAgentFound"));
    expect(mail.email).toBe("r@rossi.test");
    // shown in public without the company's name
    const pub = await publicAgents(db, "en");
    expect(pub.length).toBe(1);
    expect(JSON.stringify(pub)).not.toContain("Rossi");
    // a second run finds nothing new and sends no second email the same day
    await runAgents(db, new Date(now.getTime() + 2000));
    expect((await db.select().from(events).where(eq(events.type, "market.agent_found"))).length).toBe(1);
    // pause stops it
    await setAgentStatus(db, sys, v, a.id, "paused");
    expect((await runAgents(db, new Date(now.getTime() + 3000))).agents).toBe(0);
  });

  it("a notify-only agent never says interested; the company decides on each result", async () => {
    const s = await supplier("Vetro Laser", "l@vetro.test");
    const a = await saveAgent(db, sys, { partnerId: s }, { mission: "find", brief: "printed cardboard boxes for our shipping", area: "products" });
    const now = new Date();
    const offerer = await supplier("Cartotecnica Rossi", "r@rossi.test");
    await postFromPartner(db, sys, offerer, { door: "offer", text: "We make printed cardboard boxes", area: "products", answers: {}, lang: "en" });
    const run = await runAgents(db, new Date(now.getTime() + 1000));
    expect(run).toMatchObject({ hits: 1, interested: 0 });
    const [h] = await db.select().from(marketAgentHits).where(eq(marketAgentHits.agentId, a.id));
    const d = await decideHit(db, { viewer: { partnerId: s }, email: "l@vetro.test", actor: sys }, h.id, "interest");
    expect(d.status).toBe("interested");
    await expect(decideHit(db, { viewer: { partnerId: offerer }, email: "r@rossi.test", actor: sys }, h.id, "drop")).rejects.toThrow(/not found/i);
  });

  it("ends an agent past its end date", async () => {
    const s = await supplier("Vetro Laser", "l@vetro.test");
    await saveAgent(db, sys, { partnerId: s }, { mission: "find", brief: "glass cutting machines", until: "2026-01-01" });
    await runAgents(db, new Date("2026-02-01T00:00:00Z"));
    const [a] = await db.select().from(marketAgents);
    expect(a.status).toBe("ended");
  });
});

describe("Outside agents", () => {
  it("a company key acts only for its company, is capped, and switching it off revokes it", async () => {
    const c = await customer("Bianchi Imballaggi", "m@bianchi.test");
    const k = await createAgentKey(db, sys, { orgId: c.org.id }, { name: "Purchasing bot", public: true });
    expect(k.key).toMatch(/^gk_/);
    const auth = await authenticateAgent(db, `Bearer ${k.key}`, "market:act");
    expect(auth.orgId).toBe(c.org.id);
    const who = await keyWho(db, auth, "post");
    const posted = await postFromAgent(db, who, need);
    const [row] = await db.select().from(exchangePosts).where(eq(exchangePosts.id, posted.postId));
    expect(row.orgId).toBe(c.org.id);
    expect(row.listed).toBe(true);
    // the key cannot be used for another company's scope
    await expect(authenticateAgent(db, `Bearer ${k.key}`, "persona:write")).rejects.toThrow(/scope/);
    // switching off revokes
    await setAgentStatus(db, sys, { orgId: c.org.id }, k.agentId, "ended");
    const [key] = await db.select().from(apiKeys);
    expect(key.revokedAt).not.toBeNull();
    await expect(authenticateAgent(db, `Bearer ${k.key}`, "market:act")).rejects.toThrow(/revoked/);
  });

  it("MCP: reading needs no key, writing needs the company key", async () => {
    const c = await customer("Bianchi Imballaggi", "m@bianchi.test");
    const p = await postFromPortal(db, sys, c.org.id, "m@bianchi.test", need);
    const list = (await handleMcp(db, { jsonrpc: "2.0", id: 1, method: "tools/call", params: { name: "list_demand", arguments: {} } }, { ip: "1.2.3.4" })) as { result: { structuredContent: { demand: { id: string }[] } } };
    expect(list.result.structuredContent.demand.map((d) => d.id)).toEqual([p.postId]);
    const denied = (await handleMcp(db, { jsonrpc: "2.0", id: 2, method: "tools/call", params: { name: "express_interest", arguments: { post: p.postId } } }, { ip: "1.2.3.4" })) as { result: { isError: boolean; content: { text: string }[] } };
    expect(denied.result.isError).toBe(true);
    expect(denied.result.content[0].text).toMatch(/key/);
    const s = await customer("Cartotecnica Rossi", "r@rossi.test");
    const k = await createAgentKey(db, sys, { orgId: s.org.id }, { name: "Sales agent" });
    const okCall = (await handleMcp(db, { jsonrpc: "2.0", id: 3, method: "tools/call", params: { name: "express_interest", arguments: { post: p.postId, text: "We make printed cardboard boxes" } } }, { ip: "1.2.3.4", auth: `Bearer ${k.key}` })) as { result: { isError: boolean } };
    expect(okCall.result.isError).toBe(false);
    const tools = (await handleMcp(db, { jsonrpc: "2.0", id: 4, method: "tools/list" }, { ip: "1.2.3.4" })) as { result: { tools: { name: string; annotations: { readOnlyHint: boolean } }[] } };
    expect(tools.result.tools.find((t) => t.name === "express_interest")?.annotations.readOnlyHint).toBe(false);
    expect(tools.result.tools.find((t) => t.name === "list_supply")?.annotations.readOnlyHint).toBe(true);
  });
});
