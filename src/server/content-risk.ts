import { and, eq, ne, sql } from "drizzle-orm";
import type { DbOrTx } from "@/db";
import { approvals, contentItems, contentRevisions } from "@/db/schema";
import { figuresOf } from "@/agents/translate";
import { type HubDoc, parseHubDoc } from "./hubs";
import { getSwitch } from "./switches";

/*
 * Approval by risk (Javad 2026-12-11): Javad decides only what can hurt us; the rest publishes by itself and a sample
 * comes back to him as a spot check.
 *   low  → published at once: an industry page whose only change is news, or whose facts are identical to a page
 *          Javad already approved (a translation, or the same facts in other words)
 *   high → Javad: a new page, any changed number, date, rate, source, deadline, offer or price, and every other page type
 * Facts = every figure in the text plus stats, deadlines (dates, tags, sources), sources, hook and calculator numbers.
 * A translation can never change a figure (the translator drops such sentences), so it never needs a person.
 * Switch "policy:auto-publish" off in Cockpit › Systems sends everything to Javad again.
 */

export const AUTO_SWITCH = "policy:auto-publish";
/** every Nth auto-published page comes back to Javad as a spot check */
export const SPOT_CHECK_EVERY = 5;

export type Risk = { risk: "low" | "high"; reason: string };

const urls = (s: { url: string }[]) => s.map((x) => x.url).sort();

/** Everything on a hub page that is a fact (language-independent): two pages with the same fingerprint say the same thing. */
export function factsFingerprint(doc: HubDoc) {
  const texts = [doc.name, doc.tagline, doc.site?.headline ?? "", doc.overview.text, ...doc.pains.map((p) => p.text), ...doc.deadlines.flatMap((d) => [d.title, d.what, d.offer]), ...doc.solutions.flatMap((s) => [s.title, s.outcome]), doc.hook.title, doc.hook.promise];
  return JSON.stringify({
    industry: doc.industry,
    country: doc.country,
    nace: [...doc.nace].sort(),
    stats: doc.stats,
    overview: urls(doc.overview.sources),
    pains: doc.pains.map((p) => urls(p.sources)),
    deadlines: doc.deadlines.map((d) => ({ id: d.id, tags: d.tags, date: d.date, src: urls(d.sources) })),
    solutions: doc.solutions.length,
    hook: { id: doc.hook.id, q: doc.hook.questions.map((q) => [q.id, q.multi, q.options.map((o) => o.tag)]), calc: doc.hook.calc && { when: doc.hook.calc.when, bands: doc.hook.calc.bands, taxRate: doc.hook.calc.taxRate } },
    kpi: doc.kpi,
    media: (doc.media ?? []).map((m) => m.src),
    figures: texts.map(figuresOf).join("|"),
  });
}

/** The same page without its news and research date: when only these differ, the change is a news refresh. */
const withoutNews = (doc: HubDoc) => JSON.stringify({ ...doc, news: [], researchedAt: "" });

/** Published hub pages of this slug in every language. */
async function livePages(db: DbOrTx, slug: string) {
  const rows = await db.select({ locale: contentItems.locale, body: contentItems.body }).from(contentItems).where(and(eq(contentItems.slug, slug), eq(contentItems.status, "published"), eq(contentItems.type, "industry-hub")));
  return rows.flatMap((r) => {
    const d = parseHubDoc(r.body);
    return d ? [{ locale: r.locale, doc: d }] : [];
  });
}

export async function autoPublishOn(db: DbOrTx) {
  const s = await getSwitch(db, AUTO_SWITCH);
  return s ? s.enabled : true;
}

/** Who has to approve this draft. */
export async function classifyDraft(db: DbOrTx, input: { type: string; locale: string; slug: string; body: string }): Promise<Risk> {
  if (input.type === "future") return classifyFuture(db, input);
  if (input.type !== "industry-hub") return { risk: "high", reason: `${input.type} pages always need a person` };
  if (!(await autoPublishOn(db))) return { risk: "high", reason: "auto-publish is switched off" };
  const doc = parseHubDoc(input.body);
  if (!doc) return { risk: "high", reason: "page could not be read" };
  const live = await livePages(db, input.slug);
  if (!live.length) return { risk: "high", reason: "new industry site: first approval" };
  const same = live.find((p) => p.locale === input.locale);
  if (same && withoutNews(same.doc) === withoutNews(doc)) return { risk: "low", reason: "news refresh only" };
  const fp = factsFingerprint(doc);
  const twin = live.find((p) => factsFingerprint(p.doc) === fp);
  if (twin) return { risk: "low", reason: twin.locale === input.locale ? "same facts as the approved page (new wording)" : `translation of the approved ${twin.locale} page` };
  return { risk: "high", reason: same ? "facts changed (numbers, dates, sources or offer)" : "new language with facts no approved page has" };
}

/** True for every Nth low-risk publish, so Javad sees a sample. */
export async function pickSpotCheck(db: DbOrTx) {
  const [r] = await db.select({ n: sql<number>`count(*)::int` }).from(approvals).where(eq(approvals.risk, "low"));
  return (r.n + 1) % SPOT_CHECK_EVERY === 0;
}

/** Pending approvals of the same hub in other languages whose facts equal the page just approved. */
export async function twinsOf(db: DbOrTx, approvedBody: string, slug: string, exceptContentId: string) {
  const doc = parseHubDoc(approvedBody);
  if (!doc) return [];
  const fp = factsFingerprint(doc);
  const rows = await db
    .select({ id: approvals.id, locale: contentItems.locale, body: contentRevisions.body })
    .from(approvals)
    .innerJoin(contentItems, eq(contentItems.id, approvals.subjectId))
    .innerJoin(contentRevisions, and(eq(contentRevisions.contentId, approvals.subjectId), eq(contentRevisions.version, approvals.subjectVersion)))
    .where(and(eq(approvals.status, "pending"), eq(contentItems.slug, slug), eq(contentItems.type, "industry-hub"), ne(contentItems.id, exceptContentId)));
  return rows.filter((r) => {
    const d = parseHubDoc(r.body);
    return d && factsFingerprint(d) === fp;
  });
}

/** What a future-research piece states as fact in any language: its sources, which signal rests on which, and every figure. */
export function futureFacts(body: string) {
  try {
    const d = JSON.parse(body) as { axis?: string; horizon?: number; signals?: { text: string; source: number }[]; scenario?: string[]; impact?: { d: string }[]; actions?: { d: string }[]; sources?: { url: string }[] };
    const texts = [...(d.signals ?? []).map((s) => s.text), ...(d.scenario ?? []), ...(d.impact ?? []).map((x) => x.d), ...(d.actions ?? []).map((x) => x.d)];
    return JSON.stringify({ axis: d.axis, horizon: d.horizon, src: (d.sources ?? []).map((s) => s.url), refs: (d.signals ?? []).map((s) => s.source), figures: texts.map(figuresOf) });
  } catch {
    return null;
  }
}

/**
 * Future research (2026-12-13): Javad approves every new English piece; a translation publishes by itself when it states
 * exactly the facts (sources, figures) of the approved English piece of the same name. Anything else goes to Javad.
 */
async function classifyFuture(db: DbOrTx, input: { locale: string; slug: string; body: string }): Promise<Risk> {
  if (input.locale === "en-gb") return { risk: "high", reason: "new future research: Javad approves the English piece" };
  if (!(await autoPublishOn(db))) return { risk: "high", reason: "auto-publish is switched off" };
  const [en] = await db.select({ body: contentItems.body }).from(contentItems).where(and(eq(contentItems.slug, input.slug), eq(contentItems.locale, "en-gb"), eq(contentItems.type, "future"), eq(contentItems.status, "published")));
  if (!en) return { risk: "high", reason: "no approved English piece to compare with" };
  const a = futureFacts(en.body);
  return a && a === futureFacts(input.body) ? { risk: "low", reason: "translation of the approved en-gb piece (same sources and figures)" } : { risk: "high", reason: "translation states other facts than the approved English piece" };
}
