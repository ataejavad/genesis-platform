import type { Env } from "../registry";
import { chosen } from "../registry";
import { geminiEmbedder } from "./gemini";
import { hashingEmbedder } from "./hashing";

export { hashVector, HASH_DIMS } from "./hashing";

/*
 * Text → vector for semantic search (src/server/search.ts). EMBEDDINGS_PROVIDER = gemini | local; gemini is picked
 * automatically when GEMINI_API_KEY is set. "local" (feature hashing) needs nothing and is always the fallback.
 * Vectors of different models never mix: every stored vector carries its `model`.
 */
export type Embedder = {
  provider: string;
  /** stored next to each vector; a change means "embed again" */
  model: string;
  dims: number;
  embed(texts: string[], task: "document" | "query"): Promise<number[][]>;
};

let override: Embedder | null = null;
/** Tests: use this embedder everywhere (null resets). */
export function setEmbedderForTests(e: Embedder | null) {
  override = e;
}

export function embedderFromEnv(env: Env = process.env): Embedder {
  if (override) return override;
  switch (chosen("embeddings", env)) {
    case "gemini":
      return geminiEmbedder(env);
    default:
      return hashingEmbedder();
  }
}

export const localEmbedder = hashingEmbedder;

/** Cosine similarity of two normalised vectors (dot product). */
export function cosine(a: ArrayLike<number>, b: ArrayLike<number>) {
  const n = Math.min(a.length, b.length);
  let s = 0;
  for (let i = 0; i < n; i++) s += a[i] * b[i];
  return s;
}
