import type { Embedder } from "./index";

/*
 * Free local vectors, no vendor and no key: feature hashing of words and character trigrams (accents removed),
 * L2-normalised. Not "meaning" like a model embedding, but it finds the same words across spelling and inflection
 * ("impianti" ~ "impiantista") in every language, offline, and costs nothing. Always computed next to the model vector.
 */
export const HASH_DIMS = 512;

function fnv1a(s: string) {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

export function hashVector(text: string, dims = HASH_DIMS): number[] {
  const v = new Array<number>(dims).fill(0);
  const norm = text.toLowerCase().normalize("NFKD").replace(/[̀-ͯ]/g, "");
  const words = norm.match(/[\p{L}\p{N}]+/gu) ?? [];
  for (const w of words) {
    if (w.length < 2) continue;
    const h = fnv1a(`w:${w}`);
    v[h % dims] += (h & 0x80000000 ? -1 : 1) * 2;
    const padded = ` ${w} `;
    for (let i = 0; i + 3 <= padded.length; i++) {
      const g = fnv1a(`g:${padded.slice(i, i + 3)}`);
      v[g % dims] += g & 0x80000000 ? -1 : 1;
    }
  }
  const len = Math.hypot(...v) || 1;
  return v.map((x) => Math.round((x / len) * 1e5) / 1e5);
}

export function hashingEmbedder(): Embedder {
  return { provider: "local", model: `hash-${HASH_DIMS}`, dims: HASH_DIMS, privateOk: true, async embed(texts) { return texts.map((t) => hashVector(t)); } };
}
