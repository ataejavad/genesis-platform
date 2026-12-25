import { createHash } from "node:crypto";
import { and, eq, inArray, sql } from "drizzle-orm";
import type { DbOrTx } from "@/db";
import { jobs, offerings, partnerServices, partners, trustProfiles } from "@/db/schema";
import { cosine, type Embedder, hashVector, privateEmbedder } from "@/providers/embeddings";
import { SKILLS } from "./partner-rules";

/*
 * Smart matching: a need (a customer's mission, later any request) → the suppliers and resources that fit it best,
 * by MEANING, not only by shared words (Javad 2026-12-25: "the AI connects resources to needs").
 *
 *   need text ──► vector ─┐
 *                         ├─ similarity per piece of the supplier (profile, each service, each package card)
 *   supplier pieces ► vectors ┘        │
 *                                       ▼
 *   fit 0–100 = meaning (55) + same words (15) + price within the limit (10) + trust (10) + room for work (5)
 *               + same country or language (5); each part is shown to our team as a reason.
 *
 * Privacy: the need is a customer's private text. It goes to a model only when that model may see private data
 * (Embedder.privateOk: GEMINI_PAID_TIER=1) or for demo data; otherwise the free local vectors (words + letter
 * groups, every language) do the work, so matching never stops and never leaks. Supplier vectors are kept per process
 * by text hash (a few hundred suppliers); move them to a table with pgvector past that.
 */

export const MATCH = {
  /** below this relevance (0–1) a supplier is not a candidate at all */
  minRelevance: 0.12,
  /** missions invite by themselves from this fit */
  autoInviteFit: 40,
  /** fewer good fits than this → outside sourcing starts (src/server/sourcing.ts) */
  enoughFits: 2,
} as const;

export type NeedQuery = { text: string; demo: boolean; maxPriceEur?: number | null; country?: string | null; lang?: string | null };
export type Part = { factor: "meaning" | "words" | "price" | "trust" | "capacity" | "place"; points: number; max: number };
export type SupplierMatch = {
  partner: typeof partners.$inferSelect;
  fit: number;
  /** short reasons for our team: the pieces that matched and the signals */
  why: string[];
  parts: Part[];
  /** the service or package that fits best (what the supplier would most likely offer) */
  best: { title: string; priceEur: number | null; deliveryDays: number | null } | null;
  by: "meaning" | "words";
};

type Piece = { title: string; text: string; priceEur: number | null; deliveryDays: number | null };

const ALL_LABELS = (id: string) => {
  const s = SKILLS.find((x) => x.id === id);
  return s ? Object.values(s.label).join(". ") : id;
};

/** Plain words of 3+ letters, for the "same words" reason (accents and case removed). */
export const words = (s: string) =>
  new Set(
    s
      .toLowerCase()
      .normalize("NFKD")
      .replace(/[̀-ͯ]/g, "")
      .replace(/[^\p{L}\p{N}\s-]/gu, " ")
      .split(/[\s_-]+/)
      .filter((w) => w.length >= 3 && !STOP.has(w)),
  );
// words that say nothing about what is needed (four site languages)
const STOP = new Set(
  "the and for with from that this our your need needs want looking month per each about into have will can also una uno per con che del della dei delle nel nella alla sono come serve cerco cerchiamo vogliamo mese der die das und mit für von ein eine einen wir suchen brauchen monat".split(" "),
);

/** The pieces a supplier is made of: its profile, each active service, each confirmed package card. */
async function piecesOf(db: DbOrTx, list: (typeof partners.$inferSelect)[]) {
  const ids = list.map((p) => p.id);
  const [services, cards] = ids.length
    ? await Promise.all([
        db.select().from(partnerServices).where(and(inArray(partnerServices.partnerId, ids), eq(partnerServices.active, true))),
        db.select().from(offerings).where(and(inArray(offerings.partnerId, ids), eq(offerings.side, "supplier"), eq(offerings.status, "confirmed"))),
      ])
    : [[], []];
  const out = new Map<string, Piece[]>();
  for (const p of list) {
    const skills = p.skills.map(ALL_LABELS).join(". ");
    const pieces: Piece[] = [{ title: "profile", text: [skills, p.pitch ?? ""].filter(Boolean).join(". "), priceEur: null, deliveryDays: null }];
    for (const s of services.filter((x) => x.partnerId === p.id))
      pieces.push({ title: s.title, text: [s.title, s.skills.map(ALL_LABELS).join(". ")].filter(Boolean).join(". "), priceEur: s.priceEur, deliveryDays: s.deliveryDays });
    for (const c of cards.filter((x) => x.partnerId === p.id))
      pieces.push({ title: c.title, text: [c.title, c.includes.join(", "), c.outcome ?? "", c.forWhom ?? ""].filter(Boolean).join(". "), priceEur: c.priceEur, deliveryDays: c.deliveryDays });
    out.set(p.id, pieces.filter((x) => x.text.trim()));
  }
  return out;
}

const cache = new Map<string, number[]>();
const keyOf = (model: string, task: string, text: string) => createHash("sha256").update(`${model}␟${task}␟${text}`).digest("base64url");

/** Model vectors with a per-process cache; null when the model is out (quota, outage): words still match. */
async function modelVectors(e: Embedder, texts: string[], task: "document" | "query") {
  if (e.provider === "local") return null;
  const missing = [...new Set(texts.filter((t) => !cache.has(keyOf(e.model, task, t))))];
  try {
    if (missing.length) {
      const vecs = await e.embed(missing, task);
      missing.forEach((t, i) => cache.set(keyOf(e.model, task, t), vecs[i]));
      if (cache.size > 5000) cache.clear();
    }
    return texts.map((t) => cache.get(keyOf(e.model, task, t))!);
  } catch {
    return null;
  }
}

/**
 * How close a need is to a set of texts, 0–1, by meaning when the embedder may see it, else by words.
 * Calibrated on real pieces: local vectors give related texts 0.15–0.4 and unrelated ones under 0.1; model vectors
 * give related texts 0.6–0.85 and unrelated ones about 0.45.
 */
export async function relevance(need: string, texts: string[], e: Embedder): Promise<{ rel: number[]; by: "meaning" | "words" }> {
  const qLex = hashVector(need);
  const lex = texts.map((t) => cosine(qLex, hashVector(t)));
  const [qv, dv] = await Promise.all([modelVectors(e, [need], "query"), modelVectors(e, texts, "document")]);
  const clamp = (x: number) => Math.max(0, Math.min(1, x));
  if (!qv || !dv) return { rel: lex.map((x) => clamp((x - 0.1) / 0.3)), by: "words" };
  // meaning leads; shared words only add (a need in Italian still fully fits a service written in English)
  return { rel: lex.map((x, i) => clamp(clamp((cosine(qv[0], dv[i]) - 0.45) / 0.35) + 0.15 * clamp((x - 0.1) / 0.3))), by: "meaning" };
}

/** Active suppliers that fit a need, best first, each with its reasons (EU Platform Work Directive: decisions explain themselves). */
export async function matchSuppliers(db: DbOrTx, q: NeedQuery, deps: { embedder?: Embedder } = {}): Promise<SupplierMatch[]> {
  const e = deps.embedder ?? privateEmbedder(q.demo);
  const active = await db.select().from(partners).where(and(eq(partners.status, "active"), eq(partners.demo, q.demo)));
  if (!active.length) return [];
  const pieces = await piecesOf(db, active);
  const flat = active.flatMap((p) => (pieces.get(p.id) ?? []).map((piece) => ({ p, piece })));
  const { rel, by } = await relevance(q.text, flat.map((x) => x.piece.text), e);
  const ids = active.map((p) => p.id);
  const [trust, busy] = await Promise.all([
    db.select().from(trustProfiles).where(inArray(trustProfiles.partnerId, ids)),
    db.select({ id: jobs.partnerId, n: sql<number>`count(*)::int` }).from(jobs).where(and(inArray(jobs.partnerId, ids), inArray(jobs.status, ["offered", "assigned"]))).groupBy(jobs.partnerId),
  ]);
  const needWords = words(q.text);
  const out: SupplierMatch[] = [];
  for (const p of active) {
    const mine = flat.map((x, i) => ({ ...x, r: rel[i] })).filter((x) => x.p.id === p.id).sort((a, b) => b.r - a.r);
    const top = mine[0];
    // same words: skills (in every language) and the titles of services and packages
    const hits = new Set<string>();
    for (const sk of p.skills) for (const w of words(ALL_LABELS(sk))) if (needWords.has(w)) hits.add(SKILLS.find((s) => s.id === sk)?.label.en ?? sk);
    for (const x of mine) if (x.piece.title !== "profile") for (const w of words(x.piece.title)) if (needWords.has(w)) hits.add(x.piece.title);
    if ((!top || top.r < MATCH.minRelevance) && !hits.size) continue;
    const parts: Part[] = [];
    parts.push({ factor: "meaning", points: Math.round(55 * (top?.r ?? 0)), max: 55 });
    parts.push({ factor: "words", points: Math.min(15, hits.size * 5), max: 15 });
    // price: the cheapest fitting service within the customer's limit (no limit = full points)
    const priced = mine.filter((x) => x.r >= MATCH.minRelevance && x.piece.priceEur != null).map((x) => x.piece.priceEur!);
    const cheapest = priced.length ? Math.min(...priced) : null;
    parts.push({ factor: "price", points: q.maxPriceEur == null || cheapest == null ? 5 : cheapest <= q.maxPriceEur ? 10 : 0, max: 10 });
    const t = trust.find((x) => x.partnerId === p.id);
    parts.push({ factor: "trust", points: (t?.level === "verified" ? 6 : t?.level === "basic" ? 3 : 0) + (t?.score != null ? Math.round((4 * t.score) / 100) : 2), max: 10 });
    const n = busy.find((b) => b.id === p.id)?.n ?? 0;
    parts.push({ factor: "capacity", points: n < p.capacity ? 5 : 0, max: 5 });
    const near = (q.country && p.country.toUpperCase() === q.country.toUpperCase()) || (q.lang && p.languages.includes(q.lang));
    parts.push({ factor: "place", points: near ? 5 : 0, max: 5 });
    const fit = Math.min(100, parts.reduce((s, x) => s + x.points, 0));
    const why = [
      ...(top && top.r >= MATCH.minRelevance ? [`${by === "meaning" ? "close in meaning" : "similar words"}: ${top.piece.title === "profile" ? "profile" : `"${top.piece.title}"`} (${Math.round(top.r * 100)}%)`] : []),
      ...[...hits].slice(0, 3).map((h) => `same words: ${h}`),
      ...(cheapest != null && q.maxPriceEur != null ? [cheapest <= q.maxPriceEur ? `from €${cheapest}, within the limit` : `from €${cheapest}, above the limit`] : []),
      ...(t?.level && t.level !== "none" ? [`trust: ${t.level}`] : []),
      ...(n >= p.capacity ? ["busy (no free capacity)"] : []),
    ];
    const bestPiece = mine.find((x) => x.piece.title !== "profile" && x.r >= MATCH.minRelevance)?.piece ?? null;
    out.push({ partner: p, fit, why, parts, best: bestPiece ? { title: bestPiece.title, priceEur: bestPiece.priceEur, deliveryDays: bestPiece.deliveryDays } : null, by });
  }
  return out.sort((a, b) => b.fit - a.fit);
}

/** Tests: forget the cached model vectors. */
export const clearMatchCache = () => cache.clear();
