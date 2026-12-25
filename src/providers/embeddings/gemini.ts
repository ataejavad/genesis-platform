import type { Env } from "../registry";
import type { Embedder } from "./index";

/*
 * Google Gemini embeddings (plain fetch, no SDK): GEMINI_API_KEY, EMBEDDINGS_MODEL (default gemini-embedding-001),
 * 768 dimensions. Free tier: only public catalogue text is sent (search_docs holds no personal data), so the
 * "Google may use prompts" condition of the free tier is acceptable here (free-first, Javad 2026-11-20).
 */
const BASE = "https://generativelanguage.googleapis.com/v1beta";
export const GEMINI_EMBED_DIMS = 768;

export function geminiEmbedder(env: Env = process.env, fetchImpl: typeof fetch = fetch): Embedder {
  const model = env.EMBEDDINGS_MODEL || "gemini-embedding-001";
  return {
    provider: "gemini",
    model: `gemini:${model}:${GEMINI_EMBED_DIMS}`,
    dims: GEMINI_EMBED_DIMS,
    // paid tier: Google does not use what it gets (needs and supplier profiles for smart matching may go there)
    privateOk: env.GEMINI_PAID_TIER === "1",
    async embed(texts, task) {
      const out: number[][] = [];
      // the API takes up to 100 texts per batch call
      for (let i = 0; i < texts.length; i += 100) {
        const chunk = texts.slice(i, i + 100);
        const res = await fetchImpl(`${BASE}/models/${encodeURIComponent(model)}:batchEmbedContents`, {
          method: "POST",
          headers: { "x-goog-api-key": env.GEMINI_API_KEY ?? "", "content-type": "application/json" },
          body: JSON.stringify({
            requests: chunk.map((text) => ({
              model: `models/${model}`,
              content: { parts: [{ text: text.slice(0, 8000) }] },
              taskType: task === "query" ? "RETRIEVAL_QUERY" : "RETRIEVAL_DOCUMENT",
              outputDimensionality: GEMINI_EMBED_DIMS,
            })),
          }),
          signal: AbortSignal.timeout(30_000),
        });
        if (!res.ok) throw new Error(`gemini embeddings ${res.status}: ${(await res.text()).slice(0, 200)}`);
        const body = (await res.json()) as { embeddings?: { values: number[] }[] };
        if (!body.embeddings || body.embeddings.length !== chunk.length) throw new Error("gemini embeddings: wrong number of vectors");
        // 768-d output is not normalised by the API: normalise so cosine = dot product
        for (const e of body.embeddings) {
          const len = Math.hypot(...e.values) || 1;
          out.push(e.values.map((x) => x / len));
        }
      }
      return out;
    },
  };
}
