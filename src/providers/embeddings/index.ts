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
  /**
   * May this provider see private text (a customer's need, a supplier's profile)? Free Gemini may train on what it
   * gets, so only with GEMINI_PAID_TIER=1; the local embedder never sends anything out. Missing = no.
   */
  privateOk?: boolean;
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

/**
 * The embedder for private text: the chosen one when it may see private data (or for demo data), else the local one.
 * Used by smart matching (src/server/matching.ts): a real customer's need never reaches a free tier.
 */
export function privateEmbedder(demo: boolean, env: Env = process.env): Embedder {
  const e = embedderFromEnv(env);
  return e.provider === "local" || e.privateOk || demo ? e : hashingEmbedder();
}

/** Cosine similarity of two normalised vectors (dot product). */
export function cosine(a: ArrayLike<number>, b: ArrayLike<number>) {
  const n = Math.min(a.length, b.length);
  let s = 0;
  for (let i = 0; i < n; i++) s += a[i] * b[i];
  return s;
}
