import { afterEach, describe, expect, it } from "vitest";
import { searchDocs } from "@/db/schema";
import { cosine, type Embedder, hashVector, setEmbedderForTests } from "@/providers/embeddings";
import { chosen } from "@/providers/registry";
import { handleMcp, MCP_PER_HOUR } from "@/server/mcp";
import { collectDocs, reindex, search } from "@/server/search";
import { useTestDb } from "./helpers";

const db = useTestDb();
afterEach(() => setEmbedderForTests(null));

// a fake "model": the local vector plus a marker, so tests can see which vector answered
const fakeModel = (fail = false): Embedder & { calls: number } => {
  const e = { provider: "fake", model: "fake-1", dims: 512, calls: 0, async embed(texts: string[]) { e.calls++; if (fail) throw new Error("429 quota"); return texts.map((t) => hashVector(t)); } };
  return e;
};

describe("semantic search", () => {
  it("local vectors: similar words score higher than unrelated text, in any language", () => {
    const q = hashVector("impianti elettrici");
    expect(cosine(q, hashVector("impiantista elettricista Italia"))).toBeGreaterThan(cosine(q, hashVector("Glaserei Fenster Berlin")));
    expect(Math.abs(cosine(q, q) - 1)).toBeLessThan(1e-3);
  });

  it("picks Gemini when its key is set, the free local vectors otherwise", () => {
    expect(chosen("embeddings", {})).toBe("local");
    expect(chosen("embeddings", { GEMINI_API_KEY: "x" })).toBe("gemini");
    expect(chosen("embeddings", { GEMINI_API_KEY: "x", EMBEDDINGS_PROVIDER: "local" })).toBe("local");
  });

  it("indexes public catalogue rows once, re-embeds only changed text and drops what is gone", async () => {
    const docs = await collectDocs(db);
    expect(docs.length).toBeGreaterThan(0);
    expect(docs.every((d) => d.url.startsWith("/"))).toBe(true);
    const m = fakeModel();
    const first = await reindex(db, { embedder: m });
    expect(first).toMatchObject({ written: docs.length, embedded: docs.length, waiting: 0 });
    const again = await reindex(db, { embedder: m });
    expect(again).toMatchObject({ written: 0, embedded: 0, removed: 0 });
    await db.insert(searchDocs).values({ kind: "page", ref: "gone", locale: "en-gb", title: "Old", body: "Old", url: "/x", hash: "h", lex: hashVector("old") });
    expect((await reindex(db, { embedder: m })).removed).toBe(1);
  });

  it("keeps working on word vectors when the embedding provider is out of quota", async () => {
    const r = await reindex(db, { embedder: fakeModel(true) });
    expect(r.error).toMatch(/quota/);
    expect(r.written).toBeGreaterThan(0);
    const docs = await collectDocs(db);
    const term = docs.find((d) => d.kind === "industry" && d.locale === "it-it")!.title;
    const res = await search(db, { q: term, locale: "it-it" }, { embedder: fakeModel(true) });
    expect(res.by).toBe("words");
    expect(res.hits[0]?.title).toBe(term);
  });

  it("returns one hit per document, the visitor's language first", async () => {
    setEmbedderForTests(fakeModel());
    await reindex(db);
    const docs = await collectDocs(db);
    const ind = docs.find((d) => d.kind === "industry" && d.locale === "de-de")!;
    const res = await search(db, { q: ind.title, locale: "de-de" });
    expect(res.by).toBe("semantic");
    expect(res.hits.filter((h) => h.kind === "industry" && h.ref === ind.ref)).toHaveLength(1);
    expect(res.hits[0].ref.split("/")[0]).toBe(ind.ref);
    expect(res.hits[0].locale).toBe("de-de");
    await expect(search(db, { q: "x" })).rejects.toThrow();
  });
});

describe("MCP server", () => {
  const call = (body: unknown, ip = "1.2.3.4") => handleMcp(db, body, { ip });

  it("initializes, lists read-only tools and ignores notifications", async () => {
    const init = (await call({ jsonrpc: "2.0", id: 1, method: "initialize", params: { protocolVersion: "2025-06-18", capabilities: {}, clientInfo: { name: "t", version: "1" } } })) as { result: { protocolVersion: string; capabilities: unknown } };
    expect(init.result.protocolVersion).toBe("2025-06-18");
    expect(init.result.capabilities).toMatchObject({ tools: {} });
    expect(await call({ jsonrpc: "2.0", method: "notifications/initialized" })).toBeNull();
    const list = (await call({ jsonrpc: "2.0", id: 2, method: "tools/list" })) as { result: { tools: { name: string; annotations: { readOnlyHint: boolean } }[] } };
    expect(list.result.tools.map((t) => t.name)).toEqual(["search", "list_offerings", "list_packages", "list_industries", "get_industry_hub", "list_personas", "get_persona", "ask_persona", "verify_company", "request_offer", "list_demand", "list_supply", "list_tenders", "list_market_agents", "express_interest", "post_to_market", "persona_marketplace_status"]);
    // writes: request_offer (a request passed on by people) and the marketplace tools that need a company's own key; never a deal
    expect(list.result.tools.filter((t) => !t.annotations.readOnlyHint).map((t) => t.name)).toEqual(["request_offer", "express_interest", "post_to_market"]);
    const unknown = (await call({ jsonrpc: "2.0", id: 3, method: "resources/write" })) as { error: { code: number } };
    expect(unknown.error.code).toBe(-32601);
  });

  it("answers tool calls from the catalogue; a wrong hub is a readable tool error, not a crash", async () => {
    setEmbedderForTests(fakeModel());
    await reindex(db);
    const inds = (await call({ jsonrpc: "2.0", id: 4, method: "tools/call", params: { name: "list_industries", arguments: { locale: "it-it" } } })) as { result: { structuredContent: { industries: { id: string; hubs: { country: string }[] }[] }; isError: boolean } };
    expect(inds.result.isError).toBe(false);
    const withHub = inds.result.structuredContent.industries.find((i) => i.hubs.length);
    if (withHub) {
      const hub = (await call({ jsonrpc: "2.0", id: 5, method: "tools/call", params: { name: "get_industry_hub", arguments: { industry: withHub.id, country: withHub.hubs[0].country } } })) as { result: { structuredContent: { url: string }; isError: boolean } };
      expect(hub.result.isError).toBe(false);
      expect(hub.result.structuredContent.url).toContain(`/hub/${withHub.id}/`);
    }
    const bad = (await call({ jsonrpc: "2.0", id: 6, method: "tools/call", params: { name: "get_industry_hub", arguments: { industry: "nope", country: "ZZ" } } })) as { result: { isError: boolean } };
    expect(bad.result.isError).toBe(true);
    const net = (await call({ jsonrpc: "2.0", id: 7, method: "tools/call", params: { name: "persona_marketplace_status", arguments: { locale: "de-de" } } })) as { result: { structuredContent: { status: string; join: string } } };
    expect(net.result.structuredContent).toMatchObject({ status: "live" });
    expect(net.result.structuredContent.join).toContain("/de-de/persona/marketplace?tab=companies#list");
    // batches answer in one array
    const batch = (await call([{ jsonrpc: "2.0", id: 8, method: "ping" }, { jsonrpc: "2.0", method: "notifications/x" }])) as unknown[];
    expect(batch).toHaveLength(1);
  });

  it("caps calls per caller per hour", async () => {
    const msg = { jsonrpc: "2.0", id: 9, method: "tools/call", params: { name: "persona_marketplace_status", arguments: {} } };
    for (let i = 0; i < MCP_PER_HOUR; i++) await call(msg, "9.9.9.9");
    const over = (await call(msg, "9.9.9.9")) as { error?: { code: number } };
    expect(over.error?.code).toBe(-32000);
    const other = (await call(msg, "8.8.8.8")) as { result?: unknown };
    expect(other.result).toBeDefined();
  });
});
