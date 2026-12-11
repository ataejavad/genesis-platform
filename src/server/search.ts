import { createHash } from "node:crypto";
import { eq, inArray, sql } from "drizzle-orm";
import { z } from "zod";
import type { Db } from "@/db";
import { searchDocs } from "@/db/schema";
import { LOCALES } from "@/config/locales";
import { cosine, type Embedder, embedderFromEnv, hashVector } from "@/providers/embeddings";
import { getCatalog } from "./catalog";
import { listPublished } from "./content";
import { AppError } from "./errors";
import { listPackages } from "./projects";

/*
 * Semantic search over what is already public (2026-12-11, AI-modernity gap "no semantic search"):
 * industries, industry × country hubs, offerings and published pages, in every site language.
 *  - index: job `search.index` (daily 05:30 + Run now) collects the documents, embeds only changed text
 *    (at most MAX_EMBED per run, so the free embedding quota is never exhausted) and drops documents that are gone;
 *  - query: hybrid score = model vector (meaning, other languages) + local word vector (exact words), so search still
 *    works when the embedding provider is down or out of quota.
 * Used by GET /api/v1/search and the MCP server (src/server/mcp.ts). No personal data is ever indexed.
 */

export const MAX_EMBED = Number(process.env.SEARCH_MAX_EMBED ?? 200);
const LOCALE_KEYS = Object.keys(LOCALES);
const langOf = (locale: string) => LOCALES[locale as keyof typeof LOCALES]?.lang ?? "en";

export type SearchDoc = { kind: "industry" | "hub" | "offering" | "page"; ref: string; locale: string; title: string; body: string; url: string };

// "a. b" without double stops when a part already ends with one
const sentences = (parts: string[]) => parts.filter(Boolean).map((x) => x.trim().replace(/[.\s]+$/, "")).join(". ");
const pickL = (r: Record<string, string> | null | undefined, locale: string) => (r ? (r[langOf(locale)] ?? r[locale] ?? r.en ?? Object.values(r)[0] ?? "") : "");

/** Every public document, in every language it exists in. */
export async function collectDocs(db: Db): Promise<SearchDoc[]> {
  const out: SearchDoc[] = [];
  const cat = await getCatalog(db);
  for (const i of cat.industries.filter((x) => x.live)) {
    for (const locale of LOCALE_KEYS) {
      const name = pickL(i.name as Record<string, string>, locale);
      out.push({ kind: "industry", ref: i.slug, locale, title: name, body: sentences([name, `NACE ${i.nace}`, i.countries.map((c) => c.country).join(", ")]), url: `/${locale}/hub/${i.slug}` });
    }
  }
  for (const s of cat.sites.filter((x) => x.status === "live")) {
    const ind = cat.industries.find((i) => i.slug === s.industry);
    for (const locale of s.locales.filter((l) => LOCALE_KEYS.includes(l))) {
      const title = pickL(s.label, locale) || `${s.industry} ${s.country}`;
      out.push({ kind: "hub", ref: `${s.industry}/${s.country}`, locale, title, body: sentences([pickL(s.headline, locale), ind ? pickL(ind.name as Record<string, string>, locale) : "", s.country]), url: `/${locale}/hub/${s.industry}/${s.country.toLowerCase()}` });
    }
  }
  for (const p of await listPackages(db)) {
    for (const locale of LOCALE_KEYS) {
      const title = p.titles[langOf(locale)] ?? p.titles[locale] ?? p.title;
      out.push({ kind: "offering", ref: p.slug, locale, title, body: `${sentences([title, p.milestones.map((m) => m.titles?.[langOf(locale)] ?? m.title).join(", ")])}. From €${p.monthlyEur}/month.`, url: `/${locale}/market` });
    }
  }
  for (const c of await listPublished(db)) out.push({ kind: "page", ref: c.slug, locale: c.locale, title: c.title, body: sentences([c.title, c.summary ?? ""]), url: `/${c.locale}/${c.slug}` });
  return out;
}

const hashOf = (d: SearchDoc) => createHash("sha256").update(`${d.title}␟${d.body}␟${d.url}`).digest("hex");
const keyOf = (d: { kind: string; ref: string; locale: string }) => `${d.kind}␟${d.ref}␟${d.locale}`;

/** Brings search_docs up to date. Returns counts for the job log. */
export async function reindex(db: Db, deps: { embedder?: Embedder; max?: number } = {}) {
  const embedder = deps.embedder ?? embedderFromEnv();
  const max = deps.max ?? MAX_EMBED;
  const docs = await collectDocs(db);
  const have = await db.select({ id: searchDocs.id, kind: searchDocs.kind, ref: searchDocs.ref, locale: searchDocs.locale, hash: searchDocs.hash, model: searchDocs.model }).from(searchDocs);
  const byKey = new Map(have.map((h) => [keyOf(h), h]));
  const wanted = new Set(docs.map(keyOf));

  // text changes: rows are written at once with the free local vector; the model vector follows below
  let written = 0;
  for (const d of docs) {
    const h = hashOf(d);
    const row = byKey.get(keyOf(d));
    if (row?.hash === h) continue;
    const lex = hashVector(`${d.title} ${d.body}`);
    await db
      .insert(searchDocs)
      .values({ ...d, hash: h, lex, vec: null, model: null })
      .onConflictDoUpdate({ target: [searchDocs.kind, searchDocs.ref, searchDocs.locale], set: { title: d.title, body: d.body, url: d.url, hash: h, lex, vec: null, model: null, updatedAt: new Date() } });
    written++;
  }
  const gone = have.filter((h) => !wanted.has(keyOf(h))).map((h) => h.id);
  if (gone.length) await db.delete(searchDocs).where(inArray(searchDocs.id, gone));

  // model vectors: rows without one, or made by another model, up to `max` per run
  let embedded = 0;
  let error: string | null = null;
  if (embedder.provider !== "local") {
    const todo = await db
      .select({ id: searchDocs.id, title: searchDocs.title, body: searchDocs.body })
      .from(searchDocs)
      .where(sql`${searchDocs.model} is distinct from ${embedder.model}`)
      .limit(max);
    for (let i = 0; i < todo.length; i += 50) {
      const chunk = todo.slice(i, i + 50);
      try {
        const vecs = await embedder.embed(chunk.map((r) => `${r.title}\n${r.body}`), "document");
        for (let j = 0; j < chunk.length; j++) await db.update(searchDocs).set({ vec: vecs[j], model: embedder.model }).where(eq(searchDocs.id, chunk[j].id));
        embedded += chunk.length;
      } catch (err) {
        // quota or outage: keep what we have; the local vectors keep search working, the next run continues
        error = err instanceof Error ? err.message.slice(0, 200) : String(err);
        break;
      }
    }
  }
  const [left] = await db.select({ n: sql<number>`count(*)::int` }).from(searchDocs).where(embedder.provider === "local" ? sql`false` : sql`${searchDocs.model} is distinct from ${embedder.model}`);
  return { docs: docs.length, written, removed: gone.length, embedded, waiting: left.n, provider: embedder.provider, ...(error ? { error } : {}) };
}

export const searchInput = z.object({
  q: z.string().trim().min(2).max(200),
  locale: z.string().max(10).optional(),
  kinds: z.array(z.enum(["industry", "hub", "offering", "page"])).max(4).optional(),
  limit: z.coerce.number().int().min(1).max(20).default(8),
});

export type SearchHit = { kind: string; ref: string; locale: string; title: string; snippet: string; url: string; score: number };

/** Hybrid search: meaning (model vector) + words (local vector). One result per document, best language first. */
export async function search(db: Db, raw: unknown, deps: { embedder?: Embedder } = {}): Promise<{ hits: SearchHit[]; by: "semantic" | "words" }> {
  const p = searchInput.safeParse(raw);
  if (!p.success) throw new AppError(400, "invalid", p.error.issues[0]?.message ?? "invalid input");
  const { q, locale, kinds, limit } = p.data;
  const embedder = deps.embedder ?? embedderFromEnv();
  const qLex = hashVector(q);
  let qVec: number[] | null = null;
  if (embedder.provider !== "local") qVec = (await embedder.embed([q], "query").catch(() => null))?.[0] ?? null;

  const rows = await db.select().from(searchDocs).where(kinds?.length ? inArray(searchDocs.kind, kinds) : undefined);
  const scored = rows.map((r) => {
    const lex = cosine(qLex, r.lex);
    const sem = qVec && r.vec && r.model === embedder.model ? cosine(qVec, r.vec) : null;
    // the visitor's language is preferred, other languages still match by meaning
    const own = locale && r.locale === locale ? 0.05 : 0;
    return { r, score: (sem === null ? lex : 0.75 * sem + 0.25 * lex) + own, sem };
  });
  const best = new Map<string, (typeof scored)[number]>();
  for (const s of scored.sort((a, b) => b.score - a.score)) {
    const k = `${s.r.kind}␟${s.r.ref}`;
    if (!best.has(k)) best.set(k, s);
  }
  const hits = [...best.values()]
    .filter((s) => s.score > (s.sem === null ? 0.12 : 0.3))
    .slice(0, limit)
    .map(({ r, score }) => ({ kind: r.kind, ref: r.ref, locale: r.locale, title: r.title, snippet: r.body.slice(0, 220), url: r.url, score: Math.round(score * 1000) / 1000 }));
  return { hits, by: qVec ? "semantic" : "words" };
}

/** Cockpit KPI: documents indexed and how many still wait for a model vector. */
export async function searchStats(db: Db, embedder = embedderFromEnv()) {
  const [r] = await db
    .select({ n: sql<number>`count(*)::int`, withModel: sql<number>`count(*) filter (where ${searchDocs.model} = ${embedder.model})::int` })
    .from(searchDocs);
  return { docs: r.n, semantic: embedder.provider === "local" ? 0 : r.withModel, provider: embedder.provider };
}
