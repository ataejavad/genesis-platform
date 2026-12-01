import { and, asc, desc, eq, gte, inArray, isNotNull, isNull, like, lt, lte, ne, or, sql } from "drizzle-orm";
import { type WriterInput, type WriterOut, writeWeek, writerEnabled } from "@/agents/media-writer";
import { type Cta, HOOK_CHARS, MEDIA, type MediaChannel, type MediaTheme, mediaFocus, type Slot } from "@/config/media";
import type { Db, DbOrTx } from "@/db";
import { agentRuns, checkups, leads, mediaPosts, partners, prospects, radarItems, socialStats, touches } from "@/db/schema";
import { type ChannelDef, PUBLISH_TRIES, SOCIAL_CHANNELS } from "@/config/social";
import type { SocialPublisher } from "@/providers/social";
import { type Actor, actorRef } from "./actor";
import { runAgent, spentEur } from "./agents";
import { planEnv } from "./crm";
import { AppError, conflict, notFound } from "./errors";
import { audit, emit } from "./events";
import { type HubResearch, loadResearch } from "./hubs";
import { leadUnsubscribeUrl, queue } from "./notify";
import { romeDay, romeInstant } from "./orchestrator";
import { adaptFor, credentialOf, isAuthError, markNeedsReconnect, notePosted } from "./social";

/*
 * Media engine (doc 11; Javad "turn it on" 2026-11-21).
 *   Monday 07:00  media.drafts : the media agent writes the week (LinkedIn posts, a video script, the newsletter issues)
 *   phone / cockpit            : Javad approves or rejects each piece (approve/reject buttons, src/server/phone-asks.ts)
 *   every 10 min  media.publish: due pieces go out. Social posts: on every channel of src/config/social.ts by API where
 *                                the account is connected (Cockpit › Media › Accounts), each in its own version and with a
 *                                picture; what is not connected goes to the phone by hand (LinkedIn one-tap link). Newsletter:
 *                                by email to confirmed subscribers only, each with a one-click unsubscribe.
 * Every piece links to the newsletter or the free check-up with ?from=media-<id>, so Cockpit › Media can count what
 * the media brings (goal: 500 subscribers and 5 check-ups a month by May 2027).
 */

type Post = typeof mediaPosts.$inferSelect;
const DAY = 864e5;
const HOUR = 36e5;
const LOCALE: Record<string, string> = { it: "it-it", en: "en-gb", de: "de-de", fa: "fa-ir" };

/* ───────────── calendar (Rome time) ───────────── */

const addDays = (date: string, n: number) => new Date(Date.parse(`${date}T12:00:00Z`) + n * DAY).toISOString().slice(0, 10);
const isoDow = (date: string) => new Date(`${date}T12:00:00Z`).getUTCDay() || 7;
/** Monday (Rome date) of the week `now` is in */
export const weekMonday = (now: Date) => {
  const d = romeDay(now);
  return addDays(d, 1 - isoDow(d));
};
/** ISO week label, e.g. 2026-W48 */
export function isoWeek(now: Date) {
  const thu = new Date(Date.parse(`${weekMonday(now)}T12:00:00Z`) + 3 * DAY);
  const jan1 = Date.UTC(thu.getUTCFullYear(), 0, 1);
  return `${thu.getUTCFullYear()}-W${String(Math.floor((thu.getTime() - jan1) / DAY / 7) + 1).padStart(2, "0")}`;
}
const slotOf = (monday: string, s: Slot) => romeInstant(addDays(monday, s.weekday - 1), s.at);
const romeHour = (d: Date) => Number(new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Rome", hour: "2-digit", hourCycle: "h23" }).format(d));

/** Where the piece sends people, tagged so the check-up and the sign-up know it came from this piece. */
export function ctaLink(p: Pick<Post, "id" | "cta" | "lang" | "industry">, appUrl = planEnv().appUrl) {
  const locale = LOCALE[p.lang] ?? "en-gb";
  const from = `media-${p.id.slice(0, 8)}`;
  return p.cta === "checkup" ? `${appUrl}/${locale}/checkup?from=${from}${p.industry ? `&industry=${p.industry}` : ""}` : `${appUrl}/${locale}?from=${from}#newsletter`;
}

/* ───────────── two versions per post, the problem hook (lessons 2026-11-28, src/config/media.ts MEDIA_LESSONS) ───────────── */

/** The opening LinkedIn shows before "…see more": the first two non-empty lines. */
export const hookOf = (text: string) =>
  text
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean)
    .slice(0, 2)
    .join("\n");

/**
 * What is wrong with a post's opening, for the draft card (empty = fine). A cheap check, not a judge: the opening must fit
 * before "…see more" and carry something concrete (a number, €, %, hours) or speak to the reader ("you", "your").
 */
export function hookIssues(text: string): string[] {
  const hook = hookOf(text);
  const out: string[] = [];
  if (hook.length > HOOK_CHARS) out.push(`opening is ${hook.length} characters; LinkedIn hides everything after ~${HOOK_CHARS} behind "see more"`);
  if (!/\d|€|%|\byou(r)?\b/i.test(hook)) out.push("opening names no concrete problem (no number, € or 'you'): readers scroll past");
  if (/^(news|breaking|update|new|announcing|we are|legend partner)\b/i.test(hook)) out.push("opening is a headline or about us, not the reader's problem");
  return out;
}

/**
 * The founder-profile version when the writer gave none (rule-based week, radar posts): the same problem hook and body, framed in
 * Javad's own voice. The AI writer normally writes a real first-person version (src/agents/media-writer.ts textPersonal).
 */
export function personalFallback(body: string, brand = planEnv().brand) {
  const text = body.trim();
  const hashtags = text.match(/(\n+(#\w+\s*)+)$/)?.[0] ?? "";
  const main = hashtags ? text.slice(0, -hashtags.length).trimEnd() : text;
  return `${main}\n\nWhy I share this: I'm building ${brand} so small firms get problems like this solved and pay for the result, not for software. What would you do first?${hashtags ? `\n\n${hashtags.trim()}` : ""}`;
}

/* ───────────── weekly drafts ───────────── */

const pickText = (t: Record<string, string> | undefined, lang: string) => (t ? (t[lang] ?? t.en ?? "") : "");

async function weekFacts(db: Db, now: Date) {
  const from = new Date(now.getTime() - 7 * DAY);
  const n = async (q: Promise<{ n: number }[]>) => Number((await q)[0]?.n ?? 0);
  return {
    companiesFound: await n(db.select({ n: sql<number>`count(*)::int` }).from(prospects).where(gte(prospects.createdAt, from))),
    messagesSent: await n(db.select({ n: sql<number>`count(*)::int` }).from(touches).where(gte(touches.sentAt, from))),
    checkups: await n(db.select({ n: sql<number>`count(*)::int` }).from(checkups).where(gte(checkups.createdAt, from))),
    newSignups: await n(db.select({ n: sql<number>`count(*)::int` }).from(leads).where(gte(leads.createdAt, from))),
    agentRuns: await n(db.select({ n: sql<number>`count(*)::int` }).from(agentRuns).where(gte(agentRuns.createdAt, from))),
    activePartners: await n(db.select({ n: sql<number>`count(*)::int` }).from(partners).where(eq(partners.status, "active"))),
    aiCostEur: Number((await db.select({ eur: sql<string>`coalesce(sum(${agentRuns.costEur}), 0)` }).from(agentRuns).where(gte(agentRuns.createdAt, from)))[0]?.eur ?? 0).toFixed(2),
  };
}

type Row = typeof mediaPosts.$inferInsert;

/** Rule-based week from the hub research (no model, or the model failed): news + our one-line take, a pain, a number. */
export function fallbackWeek(r: HubResearch | undefined, facts: Record<string, number | string>, used: Set<string>): WriterOut {
  const news = [...(r?.news ?? [])].sort((a, b) => b.date.localeCompare(a.date)).filter((n) => !used.has(pickText(n.title, "en")));
  const pains = (r?.pains ?? []).filter((p) => !used.has(pickText(p.text, "en").slice(0, 120)));
  const name = (lang: string) => pickText(r?.name, lang) || "small firms";
  let ni = 0;
  let pi = 0;
  const linkedin = MEDIA.linkedin.map((p, index) => {
    if (p.theme === "news" && news[ni]) {
      const n = news[ni++];
      return { index, title: pickText(n.title, "en").slice(0, 140), text: `${pickText(n.title, p.lang)}\n\n${pickText(n.takeaway, p.lang)}\n\n(${n.publisher}, ${n.date})`, textFa: pickText(n.takeaway, "fa") || pickText(n.takeaway, "en"), sourceUrl: n.url, sourceTitle: n.publisher };
    }
    if (p.theme !== "build" && pains[pi]) {
      const x = pains[pi++];
      return { index, title: pickText(x.text, "en").slice(0, 120), text: `${name(p.lang)}:\n\n${pickText(x.text, p.lang)}`, textFa: pickText(x.text, "fa") || pickText(x.text, "en"), sourceUrl: x.sources[0]?.url ?? null, sourceTitle: x.sources[0]?.name ?? null };
    }
    const line = `This week our small team and its AI agents found ${facts.companiesFound} companies, ran ${facts.agentRuns} agent tasks for €${facts.aiCostEur} and welcomed ${facts.newSignups} new sign-ups. Building a company in public, one week at a time.`;
    return { index, title: `Week in numbers ${facts.companiesFound}/${facts.agentRuns}`, text: line, textFa: `این هفته: ${facts.companiesFound} شرکت پیدا شد، ${facts.agentRuns} کار ایجنت با ${facts.aiCostEur} یورو، ${facts.newSignups} عضو تازه.` };
  });
  const youtube = MEDIA.youtube.flatMap((p, index) => {
    const x = pains[pi] ?? pains[0];
    return x ? [{ index, title: `Video: ${pickText(x.text, "en").slice(0, 100)}`, text: `[SHOT] ${name(p.lang)}\n${pickText(x.text, p.lang)}\n[SHOT] check-up`, textFa: pickText(x.text, "fa") || pickText(x.text, "en") }] : [];
  });
  const newsletter = MEDIA.newsletter.langs.map((lang) => ({
    lang,
    subject: `${name(lang)}: brief ${new Date().toISOString().slice(0, 10)}`,
    text: [...news.slice(0, 2).map((n) => `${pickText(n.title, lang)}\n${pickText(n.takeaway, lang)}\n${n.url}`), ...pains.slice(0, 1).map((p) => pickText(p.text, lang))].join("\n\n") || name(lang),
    summaryFa: "نسخه خودکار از تحقیق هاب (بدون مدل هوش مصنوعی).",
  }));
  return { linkedin, youtube, newsletter: newsletter.filter((n) => n.text.length >= 1) };
}

/** Solutions Javad kept from the radar in the last week: fresh seeds for the newsletter and posts (src/server/radar.ts). */
async function keptSolutions(db: Db, now: Date) {
  const rows = await db.select().from(radarItems).where(and(eq(radarItems.status, "shortlisted"), gte(radarItems.decidedAt, new Date(now.getTime() - 7 * DAY)))).orderBy(desc(radarItems.fit)).limit(5);
  return rows.map((x) => ({ date: (x.publishedAt ?? x.createdAt).toISOString().slice(0, 10), publisher: x.maker ?? x.source, url: x.url, title: `New solution: ${x.title} (${x.problem ?? ""})`, takeaway: x.takeaway.en ?? "" }));
}

/** What the media writer gets: the plan, the sector research, fresh news and kept solutions, what was used or rejected. */
async function writerInput(db: Db, now: Date, plan: WriterInput["plan"], newsletterLangs: string[], extraNews: WriterInput["news"] = []) {
  const focus = mediaFocus();
  const research = loadResearch();
  const r = research.find((x) => x.industry === focus.industry && x.country === focus.country) ?? research[0];
  const past = await db.select({ title: mediaPosts.title, status: mediaPosts.status, note: mediaPosts.note }).from(mediaPosts).where(gte(mediaPosts.createdAt, new Date(now.getTime() - 84 * DAY)));
  const input: WriterInput = {
    today: romeDay(now),
    brand: planEnv().brand,
    founder: planEnv().sender,
    focus: { industry: focus.industry, country: focus.country, name: pickText(r?.name, "en") || focus.industry },
    plan,
    newsletterLangs,
    pains: (r?.pains ?? []).map((p) => ({ text: pickText(p.text, "en"), source: p.sources[0]?.url })),
    news: [...extraNews, ...(await keptSolutions(db, now)), ...(r?.news ?? []).map((n) => ({ date: n.date, publisher: n.publisher, url: n.url, title: pickText(n.title, "en"), takeaway: pickText(n.takeaway, "en") }))],
    week: await weekFacts(db, now),
    used: past.filter((p) => p.status !== "rejected").map((p) => p.title),
    rejected: past.filter((p) => p.status === "rejected").map((p) => ({ title: p.title, note: p.note })),
  };
  return { input, r };
}

/** Monday job: the media agent writes the week's pieces as drafts for Javad. Once per week unless `force`. */
export async function weeklyDrafts(db: Db, now = new Date(), opts: { force?: boolean; write?: (i: WriterInput) => Promise<WriterOut> } = {}) {
  const week = isoWeek(now);
  const monday = weekMonday(now);
  const have = await db.select({ id: mediaPosts.id }).from(mediaPosts).where(eq(mediaPosts.week, week)).limit(1);
  if (have.length && !opts.force) return { skipped: `week ${week} already written` };
  const { input, r } = await writerInput(db, now, [...MEDIA.linkedin.map((p, index) => ({ channel: "linkedin" as const, index, ...p })), ...MEDIA.youtube.map((p, index) => ({ channel: "youtube" as const, index, ...p }))].map(({ slot: _s, ...p }) => p), MEDIA.newsletter.langs);
  const focus = mediaFocus();
  const facts = input.week;

  let out: WriterOut;
  let writer = "ai";
  let error: string | null = null;
  const write = opts.write ?? (writerEnabled() ? writeWeek : null);
  try {
    if (!write) throw new Error("no AI model with web search connected");
    out = await runAgent(db, "media-writer", "week", () => write(input), { week });
  } catch (err) {
    // the week is never empty: news + our one-line take from the hub research (memory: value filter fallback)
    error = err instanceof Error ? err.message.slice(0, 200) : "failed";
    writer = "rules";
    out = fallbackWeek(r, facts, new Set(input.used));
  }

  const base = { week, industry: focus.industry, country: focus.country, writer };
  const rows: Row[] = [];
  for (const [channel, plan, items] of [
    ["linkedin", MEDIA.linkedin, out.linkedin],
    ["youtube", MEDIA.youtube, out.youtube],
  ] as const) {
    for (const it of items) {
      const p = plan[it.index];
      if (!p) continue;
      const bodyPersonal = channel === "linkedin" ? (it.textPersonal ?? personalFallback(it.text)) : null;
      rows.push({ ...base, channel, position: it.index, theme: p.theme, lang: p.lang, cta: p.cta, title: it.title, body: it.text, bodyPersonal, bodyFa: it.textFa, sourceUrl: it.sourceUrl ?? null, sourceTitle: it.sourceTitle ?? null, scheduledFor: slotOf(monday, p.slot) });
    }
  }
  for (const [i, n] of out.newsletter.entries()) {
    if (!MEDIA.newsletter.langs.includes(n.lang)) continue;
    rows.push({ ...base, channel: "newsletter", position: i, theme: "digest", lang: n.lang, cta: "checkup", title: n.subject, body: n.text, bodyFa: n.summaryFa, scheduledFor: slotOf(monday, MEDIA.newsletter.slot) });
  }
  const saved = rows.length ? await db.insert(mediaPosts).values(rows).onConflictDoNothing().returning({ id: mediaPosts.id }) : [];
  await audit(db, { type: "system", id: "media-writer" }, "media.drafted", { type: "media_week", id: week }, null, { pieces: saved.length, writer, error });
  return { week, drafts: saved.length, writer, ...(error ? { error } : {}) };
}

/* ───────────── one topic, one post ───────────── */

const topicUrl = (u: string | null | undefined) => (u ? u.trim().toLowerCase().replace(/^https?:\/\/(www\.)?/, "").replace(/[?#].*$/, "").replace(/\/+$/, "") : "");
/** Two LinkedIn pieces are about the same thing: same source page, or one's short title (a product name) appears in the other's title. */
export function sameTopic(a: Pick<Post, "title" | "sourceUrl">, b: Pick<Post, "title" | "sourceUrl">) {
  const ua = topicUrl(a.sourceUrl);
  if (ua && ua === topicUrl(b.sourceUrl)) return true;
  const ta = a.title.trim().toLowerCase();
  const tb = b.title.trim().toLowerCase();
  const short = (t: string) => t.length >= 4 && t.split(/\s+/).length <= 3;
  const has = (hay: string, needle: string) => new RegExp(`(^|[^a-z0-9])${needle.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}([^a-z0-9]|$)`).test(hay);
  return (short(ta) && has(tb, ta)) || (short(tb) && has(ta, tb));
}

/* ───────────── one post a working day ───────────── */

/** Daily posts and posts Javad asked for live from this position on (weekly plan 0–99, radar 100–199). */
export const DAILY_POSITION = 200;

/**
 * Daily 07:15 (Mon–Fri): when today has no LinkedIn piece (none planned, or Javad rejected it) and no draft waits, the media
 * writer writes ONE fresh post (news + our take, from the radar and the hub research) as a draft for today's 12:30 slot; Javad
 * approves it on the phone. Started by hand ("Run now", or GitHub "Run workflow" with media.today) it always writes one,
 * for the next free time. Without a model: the best solution the radar proposed in the last 3 days (its post is AI-written).
 */
export async function todayPost(db: Db, now = new Date(), opts: { manual?: boolean; write?: (i: WriterInput) => Promise<WriterOut> } = {}) {
  const day = romeDay(now);
  if (!opts.manual) {
    if (isoDow(day) > 5) return { skipped: "weekend" };
    const from = romeInstant(day, "00:00");
    const to = romeInstant(addDays(day, 1), "00:00");
    const [planned] = await db.select({ id: mediaPosts.id }).from(mediaPosts).where(and(eq(mediaPosts.channel, "linkedin"), inArray(mediaPosts.status, ["draft", "approved", "handed", "posted"]), gte(mediaPosts.scheduledFor, from), lt(mediaPosts.scheduledFor, to))).limit(1);
    if (planned) return { skipped: `a LinkedIn post is already planned for ${day}` };
    const [waiting] = await db.select({ id: mediaPosts.id }).from(mediaPosts).where(and(eq(mediaPosts.channel, "linkedin"), eq(mediaPosts.status, "draft"))).limit(1);
    if (waiting) return { skipped: "a LinkedIn draft already waits for Javad" };
  }
  const week = isoWeek(now);
  const recent = await db.select().from(radarItems).where(and(inArray(radarItems.status, ["proposed", "shortlisted"]), gte(radarItems.createdAt, new Date(now.getTime() - 3 * DAY)))).orderBy(desc(radarItems.fit), desc(radarItems.createdAt)).limit(8);
  const fresh = recent.map((x) => ({ date: (x.publishedAt ?? x.createdAt).toISOString().slice(0, 10), publisher: x.maker ?? x.source, url: x.url, title: `${x.title}${x.problem ? ` (problem it solves: ${x.problem})` : ""}`, takeaway: x.takeaway.en ?? "" }));
  const { input } = await writerInput(db, now, [{ channel: "linkedin", index: 0, theme: "news", lang: "en", cta: "checkup" }], [], fresh);
  // a topic already posted, approved or waiting (e.g. a kept radar solution with its own post) is not offered again
  const live = await db.select({ title: mediaPosts.title, sourceUrl: mediaPosts.sourceUrl }).from(mediaPosts).where(and(eq(mediaPosts.channel, "linkedin"), inArray(mediaPosts.status, ["draft", "approved", "handed", "posted"]), gte(mediaPosts.createdAt, new Date(now.getTime() - 30 * DAY))));
  const taken = (n: { title: string; url: string; publisher?: string }) => live.some((l) => sameTopic(l, { title: n.title, sourceUrl: n.url }) || (n.publisher ? sameTopic(l, { title: n.publisher, sourceUrl: null }) : false));
  input.news = input.news.filter((n) => !taken(n));
  const used = new Set(input.used);

  let row: Row | null = null;
  let writer = "ai";
  let error: string | null = null;
  const base = { week, channel: "linkedin", lang: "en", industry: input.focus.industry, country: input.focus.country, status: "draft" } as const;
  const write = opts.write ?? (writerEnabled() ? writeWeek : null);
  try {
    if (!write) throw new Error("no AI model connected");
    const out = await runAgent(db, "media-writer", "day", () => write(input), { day });
    const it = out.linkedin[0];
    if (!it) throw new Error("the writer returned no LinkedIn post");
    row = { ...base, position: 0, theme: "news", cta: "checkup", title: it.title, body: it.text, bodyPersonal: it.textPersonal ?? personalFallback(it.text), bodyFa: it.textFa, sourceUrl: it.sourceUrl ?? null, sourceTitle: it.sourceTitle ?? null, writer };
  } catch (err) {
    error = err instanceof Error ? err.message.slice(0, 200) : "failed";
    writer = "radar";
    const r = recent.find((x) => x.linkedin && !used.has(x.maker ?? x.title) && !taken({ title: x.maker ?? x.title, url: x.url }));
    if (r) row = { ...base, position: 0, theme: "solution", cta: "newsletter", title: `${r.maker ?? r.title}`.slice(0, 140), body: r.linkedin!, bodyPersonal: personalFallback(r.linkedin!), bodyFa: r.summaryFa, sourceUrl: r.url, sourceTitle: r.source, writer };
  }
  if (!row) return { day, drafts: 0, ...(error ? { error } : {}) };
  const [{ pos }] = await db.select({ pos: sql<number>`coalesce(max(${mediaPosts.position}), ${DAILY_POSITION - 1})::int` }).from(mediaPosts).where(and(eq(mediaPosts.week, week), eq(mediaPosts.channel, "linkedin"), eq(mediaPosts.lang, "en"), gte(mediaPosts.position, DAILY_POSITION)));
  const noon = romeInstant(day, "12:30");
  const scheduledFor = !opts.manual && noon.getTime() > now.getTime() + 30 * 60e3 ? noon : new Date(now.getTime() + 10 * 60e3);
  const [saved] = await db.insert(mediaPosts).values({ ...row, position: Number(pos) + 1, scheduledFor }).returning({ id: mediaPosts.id, title: mediaPosts.title });
  await audit(db, { type: "system", id: "media-writer" }, "media.drafted", { type: "media_post", id: saved.id }, null, { day, writer, manual: Boolean(opts.manual), error });
  return { day, drafts: 1, writer, title: saved.title, ...(error ? { error } : {}) };
}

/* ───────────── decisions (cockpit and phone call the same functions) ───────────── */

/** The next time this piece may go out: its slot, or (slot passed) soon in working hours, never too close to another post. */
export async function nextFree(db: DbOrTx, p: Post, now: Date) {
  let at = p.scheduledFor && p.scheduledFor > now ? p.scheduledFor : new Date(now.getTime() + 10 * 60e3);
  const workday = (d: Date) => {
    const h = romeHour(d);
    return h < 8 || h >= 19 ? romeInstant(addDays(romeDay(new Date(d.getTime() + (h >= 19 ? 12 * HOUR : 0))), 0), "08:30") : d;
  };
  at = workday(at);
  if (p.channel !== "linkedin") return at;
  // a daily post (or one Javad asked for) fills a day without a post; it only keeps clear of the next post by a few hours
  const gap = (p.position >= DAILY_POSITION ? MEDIA.dailyGapHours : MEDIA.minGapHours) * HOUR;
  const others = await db
    .select({ at: mediaPosts.scheduledFor })
    .from(mediaPosts)
    .where(and(eq(mediaPosts.channel, "linkedin"), inArray(mediaPosts.status, ["approved", "handed", "posted"]), ne(mediaPosts.id, p.id), isNotNull(mediaPosts.scheduledFor)))
    .orderBy(asc(mediaPosts.scheduledFor));
  for (let i = 0; i < 30; i++) {
    const clash = others.find((o) => Math.abs(o.at!.getTime() - at.getTime()) < gap);
    if (!clash) break;
    at = workday(new Date(clash.at!.getTime() + gap));
  }
  return at;
}

/** Approve (goes out at its slot) or reject (with an optional note the agent learns from). Only drafts. */
export async function decideMedia(db: Db, actor: Actor, id: string, approve: boolean, note?: string, now = new Date()) {
  return db.transaction(async (tx) => {
    const [p] = await tx.select().from(mediaPosts).where(eq(mediaPosts.id, id)).for("update");
    if (!p) throw notFound("media post");
    if (p.status !== "draft") throw conflict(`already ${p.status}`);
    const set = approve
      ? { status: "approved", scheduledFor: await nextFree(tx, p, now) }
      : { status: "rejected", note: note?.slice(0, 500) ?? null };
    const [row] = await tx.update(mediaPosts).set({ ...set, decidedBy: actorRef(actor), decidedAt: now }).where(eq(mediaPosts.id, id)).returning();
    await audit(tx, actor, approve ? "media.approved" : "media.rejected", { type: "media_post", id }, { status: p.status }, { status: row.status, scheduledFor: row.scheduledFor?.toISOString() ?? null, note: row.note });
    // one topic, one post: the same topic waiting for its slot (or still a draft) steps aside, so Javad never skips it by hand
    if (approve && p.channel === "linkedin") {
      const others = await tx.select().from(mediaPosts).where(and(eq(mediaPosts.channel, "linkedin"), inArray(mediaPosts.status, ["draft", "approved"]), ne(mediaPosts.id, id)));
      for (const o of others.filter((o) => sameTopic(o, p))) {
        await tx.update(mediaPosts).set({ status: "skipped", note: `same topic as "${p.title}" (approved ${romeDay(now)})`.slice(0, 500) }).where(eq(mediaPosts.id, o.id));
        await audit(tx, { type: "system", id: "media-dedupe" }, "media.skipped", { type: "media_post", id: o.id }, { status: o.status }, { status: "skipped", duplicateOf: id });
      }
    }
    return row;
  });
}

/** Edit text before (or after) approval; an approved piece goes back to draft, so what is published is what Javad saw. */
export async function editMedia(db: Db, actor: Actor, id: string, v: { title?: string; body: string; bodyPersonal?: string }) {
  const body = v.body.trim();
  if (body.length < 20) throw new AppError(400, "invalid", "text too short");
  const personal = v.bodyPersonal?.trim();
  if (personal !== undefined && personal.length > 0 && personal.length < 20) throw new AppError(400, "invalid", "personal text too short");
  return db.transaction(async (tx) => {
    const [p] = await tx.select().from(mediaPosts).where(eq(mediaPosts.id, id)).for("update");
    if (!p) throw notFound("media post");
    if (!["draft", "approved"].includes(p.status)) throw conflict(`already ${p.status}`);
    const [row] = await tx.update(mediaPosts).set({ title: v.title?.trim() || p.title, body, ...(personal !== undefined ? { bodyPersonal: personal || null } : {}), status: "draft", decidedBy: null, decidedAt: null }).where(eq(mediaPosts.id, id)).returning();
    await audit(tx, actor, "media.edited", { type: "media_post", id }, { title: p.title, status: p.status }, { title: row.title, status: "draft" });
    return row;
  });
}

/** Javad confirms he posted a handed-over piece (or skips it). */
export async function confirmMediaPosted(db: Db, actor: Actor, id: string, posted: boolean, now = new Date()) {
  return db.transaction(async (tx) => {
    const [was] = await tx.select().from(mediaPosts).where(and(eq(mediaPosts.id, id), eq(mediaPosts.status, "handed"))).for("update");
    if (!was) throw conflict("nothing waiting to be posted");
    // the channels Javad posted by hand count as posted (what the API posted already stays as it was)
    const targets = posted ? Object.fromEntries(Object.entries(was.targets ?? {}).map(([k, v]) => [k, v.state === "handed" ? { state: "posted" as const, at: now.toISOString(), by: "hand" } : v])) : was.targets;
    const [p] = await tx.update(mediaPosts).set(posted ? { status: "posted", publishedAt: now, targets } : { status: "skipped" }).where(eq(mediaPosts.id, id)).returning();
    if (posted) await emit(tx, actor, "media.published", { type: "media_post", id }, { channel: p.channel, lang: p.lang, theme: p.theme, via: "manual" });
    await audit(tx, actor, posted ? "media.posted" : "media.skipped", { type: "media_post", id }, { status: "handed" }, { status: p.status });
    return p;
  });
}

/* ───────────── publishing ───────────── */

/** Confirmed newsletter subscribers, one row per email (the newsletter sign-up, or a lead that ticked the newsletter). */
export async function subscribers(db: DbOrTx) {
  const rows = await db
    .select({ id: leads.id, email: leads.email, locale: leads.locale })
    .from(leads)
    .where(and(isNotNull(leads.confirmedAt), isNull(leads.unsubscribedAt), or(eq(leads.hook, "newsletter"), sql`'newsletter' = any(${leads.tags})`)))
    .orderBy(asc(leads.createdAt));
  const seen = new Set<string>();
  return rows.filter((r) => (seen.has(r.email) ? false : (seen.add(r.email), true)));
}

async function sendIssue(tx: DbOrTx, p: Post) {
  const issues = await tx.select({ lang: mediaPosts.lang }).from(mediaPosts).where(and(eq(mediaPosts.week, p.week), eq(mediaPosts.channel, "newsletter"), inArray(mediaPosts.status, ["approved", "sent"])));
  const covered = new Set(issues.map((i) => i.lang));
  const fallback = covered.has("en") ? "en" : p.lang;
  let n = 0;
  for (const s of await subscribers(tx)) {
    const lang = s.locale.slice(0, 2);
    // each subscriber gets the issue in their language, English (or the only issue) when theirs was not written
    if (lang !== p.lang && !(p.lang === fallback && !covered.has(lang))) continue;
    const unsub = leadUnsubscribeUrl(s.id);
    await queue(tx, { audience: "lead", email: s.email, locale: p.lang, name: "" }, "newsletter", { subject: p.title, body: p.body, link: ctaLink(p), unsubscribe: unsub }, undefined, "marketing", unsub);
    n++;
  }
  return n;
}

/** A post's picture as a public URL: its own image, else the one we draw (/api/media/<id>/image, a JPEG Instagram accepts). */
export function imageOf(p: Pick<Post, "id" | "imageUrl">, appUrl = planEnv().appUrl) {
  if (p.imageUrl) return p.imageUrl.startsWith("https://") || p.imageUrl.startsWith("http://") ? p.imageUrl : `${appUrl}${p.imageUrl.startsWith("/") ? "" : "/"}${p.imageUrl}`;
  return `${appUrl}/api/media/${p.id}/image`;
}

type Targets = Post["targets"];
/** The channels a handed-over post still waits for (posts from before 2026-12-01 carry no channel list: both LinkedIn accounts). */
export function handedChannels(p: Pick<Post, "targets" | "status" | "channel">): ChannelDef[] {
  if (p.channel !== "linkedin") return [];
  const t = p.targets ?? {};
  if (!Object.keys(t).length) return p.status === "handed" ? SOCIAL_CHANNELS.filter((c) => c.network === "linkedin") : [];
  return SOCIAL_CHANNELS.filter((c) => t[c.target]?.state === "handed");
}
/** The channels a post already went out on by itself, with the link to each. */
export const postedChannels = (p: Pick<Post, "targets">) => SOCIAL_CHANNELS.filter((c) => p.targets?.[c.target]?.state === "posted").map((c) => ({ ...c, url: p.targets[c.target].url ?? null, by: p.targets[c.target].by ?? null }));

/**
 * One social post on every channel of src/config/social.ts (Javad 2026-12-01): a connected account gets it by API in its
 * own version (adaptFor); an account not connected is handed to Javad (LinkedIn) or left out (Facebook, Instagram until
 * connected). A refused token marks the account for reconnecting and hands that channel over; a passing error is retried
 * on the next runs (PUBLISH_TRIES) before it is handed over. A channel never gets the same post twice.
 */
async function publishSocial(db: Db, publisher: SocialPublisher, p: Post, now: Date) {
  const targets: Targets = { ...(p.targets ?? {}) };
  const appUrl = planEnv().appUrl;
  const link = ctaLink(p, appUrl);
  const personal = p.bodyPersonal ?? personalFallback(p.body);
  const image = imageOf(p, appUrl);
  for (const c of SOCIAL_CHANNELS) {
    if (c.state !== "ready") continue;
    const was = targets[c.target];
    if (was?.state === "posted" || was?.state === "handed") continue;
    const net = publisher.network(c.network);
    const cred = net ? await credentialOf(db, c.target, now) : null;
    if (!net || !cred) {
      if (c.whenOff === "hand" || was?.state === "retry") targets[c.target] = { state: "handed", ...(was?.error ? { error: was.error } : {}) };
      continue;
    }
    try {
      const r = await net.publish(c.target, cred, adaptFor(c, { id: p.id, body: p.body, bodyPersonal: personal, link, imageUrl: image }));
      targets[c.target] = { state: "posted", ref: r.ref, ...(r.url ? { url: r.url } : {}), at: now.toISOString(), by: c.network };
      await notePosted(db, c.target, now);
    } catch (err) {
      const error = (err instanceof Error ? err.message : String(err)).slice(0, 300);
      if (isAuthError(err)) {
        await markNeedsReconnect(db, c.target, error, now);
        targets[c.target] = { state: "handed", error };
      } else {
        const tries = (was?.tries ?? 0) + 1;
        targets[c.target] = { state: tries >= PUBLISH_TRIES ? "handed" : "retry", error, tries };
      }
    }
  }
  return targets;
}

/** Every 10 minutes (outward, held by the emergency stop): approved pieces whose time has come go out. */
export async function publishDue(db: Db, publisher: SocialPublisher, now = new Date()) {
  const stale = new Date(now.getTime() - 20 * 60e3); // a run that died halfway: its post is taken up again
  const due = await db
    .select()
    .from(mediaPosts)
    .where(and(lte(mediaPosts.scheduledFor, now), or(eq(mediaPosts.status, "approved"), and(eq(mediaPosts.status, "publishing"), lt(mediaPosts.updatedAt, stale)))))
    .orderBy(asc(mediaPosts.scheduledFor))
    .limit(10);
  const out = { posted: 0, handed: 0, sent: 0, recipients: 0, retry: 0, channels: 0, errors: [] as string[], live: [] as { title: string; on: string[] }[] };
  const actor: Actor = { type: "system", id: "media-publish" };
  for (const p of due) {
    try {
      if (p.channel === "newsletter") {
        await db.transaction(async (tx) => {
          const [mine] = await tx.update(mediaPosts).set({ status: "sending" }).where(and(eq(mediaPosts.id, p.id), eq(mediaPosts.status, "approved"))).returning();
          if (!mine) return;
          const n = await sendIssue(tx, p);
          await tx.update(mediaPosts).set({ status: "sent", publishedAt: now, recipients: n, publisher: "email" }).where(eq(mediaPosts.id, p.id));
          await emit(tx, actor, "media.published", { type: "media_post", id: p.id }, { channel: "newsletter", lang: p.lang, theme: p.theme, via: "email", recipients: n });
          await audit(tx, actor, "media.sent", { type: "media_post", id: p.id }, null, { recipients: n });
          out.sent++;
          out.recipients += n;
        });
        continue;
      }
      // claim it, so two runs never post the same piece twice
      const [mine] = await db.update(mediaPosts).set({ status: "publishing" }).where(and(eq(mediaPosts.id, p.id), eq(mediaPosts.status, p.status))).returning();
      if (!mine) continue;
      const hand = { id: p.id, channel: p.channel as "linkedin" | "youtube", text: p.body, personalText: p.channel === "linkedin" ? (p.bodyPersonal ?? personalFallback(p.body)) : null, link: ctaLink(p) };
      const targets = p.channel === "linkedin" ? await publishSocial(db, publisher, mine, now) : {};
      const states = Object.values(targets);
      const retry = states.some((t) => t.state === "retry");
      const handed = p.channel !== "linkedin" || states.some((t) => t.state === "handed");
      const shareUrl = handed && (p.channel !== "linkedin" || targets["linkedin-personal"]?.state === "handed") ? ((await publisher.handOver(hand)) as { shareUrl?: string | null }).shareUrl ?? null : null;
      const firstUrl = states.find((t) => t.state === "posted" && t.url)?.url ?? null;
      const fresh = Object.entries(targets).filter(([, t]) => t.state === "posted" && t.at === now.toISOString()).map(([k]) => k);
      out.channels += fresh.length;
      if (fresh.length) out.live.push({ title: p.title, on: fresh });
      await db.transaction(async (tx) => {
        if (retry) {
          await tx.update(mediaPosts).set({ status: "approved", targets }).where(eq(mediaPosts.id, p.id));
          out.retry++;
        } else if (!handed) {
          await tx.update(mediaPosts).set({ status: "posted", targets, publishedAt: now, publisher: publisher.provider, publishedRef: firstUrl }).where(eq(mediaPosts.id, p.id));
          await emit(tx, actor, "media.published", { type: "media_post", id: p.id }, { channel: p.channel, lang: p.lang, theme: p.theme, via: publisher.provider, on: Object.keys(targets) });
          out.posted++;
        } else {
          // the phone gets what is left to post by hand with "posted / skip" buttons (phone-asks kind media)
          await tx.update(mediaPosts).set({ status: "handed", targets, publisher: publisher.provider, publishedRef: shareUrl }).where(eq(mediaPosts.id, p.id));
          out.handed++;
        }
        await audit(tx, actor, retry ? "media.retry" : handed ? "media.handed" : "media.posted", { type: "media_post", id: p.id }, null, { provider: publisher.provider, targets: Object.fromEntries(Object.entries(targets).map(([k, v]) => [k, v.state])) });
      });
      for (const [t, v] of Object.entries(targets)) if (v.error && v.state !== "posted") out.errors.push(`${t}: ${v.error}`.slice(0, 200));
    } catch (err) {
      out.errors.push(err instanceof Error ? err.message.slice(0, 200) : String(err));
    }
  }
  return out;
}

/** What the post's picture says (/api/media/<id>/image): its problem hook, plain (no emoji or links: the image font has none). */
export async function postImage(db: DbOrTx, id: string) {
  if (!/^[0-9a-f-]{36}$/.test(id)) return null;
  const [p] = await db.select().from(mediaPosts).where(eq(mediaPosts.id, id));
  if (!p || p.channel !== "linkedin" || !["approved", "publishing", "handed", "posted"].includes(p.status)) return null;
  const plain = (t: string) => t.replace(/https?:\/\/\S+/g, "").replace(/[^\p{L}\p{N}\p{P}\p{Zs}€$£%+=<>\n]/gu, "").replace(/[ \t]+/g, " ").trim();
  let hook = plain(hookOf(p.body)) || plain(p.title);
  if (hook.length > 230) hook = `${hook.slice(0, 229).replace(/\s+\S*$/, "")}…`;
  const kicker = { news: "Industry news · our take", pain: "A problem we solve", build: "Building in public", solution: "New solution · our take" }[p.theme] ?? "Legend Partner";
  return { hook, kicker, cta: p.cta === "checkup" ? "Free check-up" : "Weekly brief" };
}

/** The one-tap link for a handed-over LinkedIn post (public redirect; the text is about to be public anyway). */
export async function shareUrlOf(db: Db, id: string) {
  if (!/^[0-9a-f-]{36}$/.test(id)) return null;
  const [p] = await db.select({ ref: mediaPosts.publishedRef, status: mediaPosts.status }).from(mediaPosts).where(eq(mediaPosts.id, id));
  return p && ["handed", "posted"].includes(p.status) && p.ref?.startsWith("https://") ? p.ref : null;
}

/* ───────────── what the media brings (Cockpit › Media, Systems, agent KPI) ───────────── */

export async function newSubscribers(db: DbOrTx, from: Date, to = new Date()) {
  const [r] = await db
    .select({ n: sql<number>`count(distinct ${leads.email})::int` })
    .from(leads)
    .where(and(isNotNull(leads.confirmedAt), gte(leads.createdAt, from), lte(leads.createdAt, to), or(eq(leads.hook, "newsletter"), sql`'newsletter' = any(${leads.tags})`)));
  return Number(r?.n ?? 0);
}

/* ───────────── weekly reach (LinkedIn has no free analytics API: numbers are read once a week and recorded here) ───────────── */

export const SOCIAL_ACCOUNTS = ["linkedin-page", "linkedin-personal"] as const;
export type SocialAccount = (typeof SOCIAL_ACCOUNTS)[number];
const count = (v: unknown) => {
  const n = Math.round(Number(v ?? 0));
  if (!Number.isFinite(n) || n < 0 || n > 1e8) throw new AppError(400, "invalid", "numbers must be 0 or more");
  return n;
};

/** Record (or correct) one account's numbers for a week; `week` = any date in it, stored as that week's Monday. */
export async function recordSocialStats(
  db: Db,
  actor: Actor,
  v: { week: string; account: string; impressions: unknown; followers: unknown; reactions?: unknown; comments?: unknown; clicks?: unknown; posts?: unknown },
) {
  if (!(SOCIAL_ACCOUNTS as readonly string[]).includes(v.account)) throw new AppError(400, "invalid", "unknown account");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(v.week)) throw new AppError(400, "invalid", "week must be a date");
  const week = addDays(v.week, 1 - isoDow(v.week));
  const vals = { impressions: count(v.impressions), followers: count(v.followers), reactions: count(v.reactions), comments: count(v.comments), clicks: count(v.clicks), posts: count(v.posts) };
  return db.transaction(async (tx) => {
    const [before] = await tx.select().from(socialStats).where(and(eq(socialStats.week, week), eq(socialStats.account, v.account)));
    const [row] = await tx
      .insert(socialStats)
      .values({ week, account: v.account, ...vals, recordedBy: actorRef(actor) })
      .onConflictDoUpdate({ target: [socialStats.week, socialStats.account], set: { ...vals, recordedBy: actorRef(actor), updatedAt: new Date() } })
      .returning();
    await emit(tx, actor, "media.reach_recorded", { type: "social_stats", id: row.id }, { week, account: v.account, impressions: vals.impressions, followers: vals.followers });
    await audit(tx, actor, "media.reach_recorded", { type: "social_stats", id: row.id }, before ? { impressions: before.impressions, followers: before.followers } : null, { week, account: v.account, ...vals });
    return row;
  });
}

/** The last `weeks` weeks of reach per account, newest first, with the change in followers against the week before. */
export async function socialReach(db: DbOrTx, weeks = 8) {
  const rows = await db.select().from(socialStats).orderBy(desc(socialStats.week)).limit(weeks * SOCIAL_ACCOUNTS.length + SOCIAL_ACCOUNTS.length);
  const byWeek = new Map<string, Partial<Record<SocialAccount, typeof socialStats.$inferSelect>>>();
  for (const r of rows) byWeek.set(r.week, { ...byWeek.get(r.week), [r.account]: r });
  const list = [...byWeek.entries()].sort((a, b) => b[0].localeCompare(a[0]));
  return list.slice(0, weeks).map(([week, acc], i) => {
    const prev = list[i + 1]?.[1];
    const one = (a: SocialAccount) => {
      const r = acc[a];
      if (!r) return null;
      const p = prev?.[a];
      return { impressions: r.impressions, followers: r.followers, newFollowers: p ? r.followers - p.followers : null, reactions: r.reactions, comments: r.comments, clicks: r.clicks, posts: r.posts };
    };
    return { week, page: one("linkedin-page"), personal: one("linkedin-personal") };
  });
}

/** Monday of the week before `now`: the week whose numbers should be recorded by now. */
export const lastWeekMonday = (now: Date) => addDays(weekMonday(now), -7);

export async function mediaKpi(db: Db, now = new Date()) {
  const month = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
  const subs = (await subscribers(db)).length;
  const [ck] = await db.select({ n: sql<number>`count(*)::int` }).from(checkups).where(and(like(checkups.source, "media-%"), gte(checkups.createdAt, month)));
  const counts = await db.select({ status: mediaPosts.status, n: sql<number>`count(*)::int` }).from(mediaPosts).groupBy(mediaPosts.status);
  const by = (s: string) => Number(counts.find((c) => c.status === s)?.n ?? 0);
  const [postedMonth] = await db.select({ n: sql<number>`count(*)::int` }).from(mediaPosts).where(and(inArray(mediaPosts.status, ["posted", "sent"]), gte(mediaPosts.publishedAt, month)));
  const [lastIssue] = await db.select().from(mediaPosts).where(and(eq(mediaPosts.channel, "newsletter"), eq(mediaPosts.status, "sent"))).orderBy(desc(mediaPosts.publishedAt)).limit(1);
  return {
    subscribers: subs,
    subscribersGoal: MEDIA.goals.subscribers,
    newSubscribers30: await newSubscribers(db, new Date(now.getTime() - 30 * DAY), now),
    checkupsFromMedia: Number(ck?.n ?? 0),
    checkupsGoal: MEDIA.goals.checkupsPerMonth,
    publishedMonth: Number(postedMonth?.n ?? 0),
    drafts: by("draft"),
    approved: by("approved"),
    handed: by("handed"),
    lastIssue: lastIssue ? { at: lastIssue.publishedAt, recipients: lastIssue.recipients, subject: lastIssue.title } : null,
    spentEurMonth: await spentEur(db, "media-writer", month),
    reach: await socialReach(db, 8),
    reachWeekDue: lastWeekMonday(now),
  };
}

/** The site's media page: LinkedIn posts that are out (posted by hand or by a provider), newest first, never before their time. */
export async function publicMedia(db: Db, now = new Date(), limit = 30) {
  return db
    .select({ id: mediaPosts.id, title: mediaPosts.title, body: mediaPosts.body, lang: mediaPosts.lang, theme: mediaPosts.theme, cta: mediaPosts.cta, industry: mediaPosts.industry, imageUrl: mediaPosts.imageUrl, sourceUrl: mediaPosts.sourceUrl, sourceTitle: mediaPosts.sourceTitle, publishedAt: mediaPosts.publishedAt })
    .from(mediaPosts)
    .where(and(eq(mediaPosts.channel, "linkedin"), eq(mediaPosts.status, "posted"), isNotNull(mediaPosts.publishedAt), lte(mediaPosts.publishedAt, now)))
    .orderBy(desc(mediaPosts.publishedAt))
    .limit(limit);
}

export async function mediaList(db: Db, limit = 80) {
  return db.select().from(mediaPosts).orderBy(desc(mediaPosts.week), asc(mediaPosts.channel), asc(mediaPosts.lang), asc(mediaPosts.position)).limit(limit);
}

export type { Cta, MediaChannel, MediaTheme };
