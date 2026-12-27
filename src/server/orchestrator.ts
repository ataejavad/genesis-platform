import { and, desc, eq, gte } from "drizzle-orm";
import { researchBacklog } from "./outbound-run";
import type { Db } from "@/db";
import { jobRuns } from "@/db/schema";
import { checkBudgets } from "./agents";
import { autoApprove } from "./auto-approve";
import { aiScout } from "./ai-scout";
import { ensurePartnerContracts } from "./contracts";
import { planEnv } from "./crm";
import { dailyReport } from "./daily-report";
import { billSubscriptions, dunning } from "./finance";
import { customerHealthWeek, monthlyResults } from "./health";
import { checkExperiments } from "./improve";
import { leadReminders } from "./lead-reminders";
import { factoryWorkWaiting, hubFactory } from "./hub-factory";
import { publishDue, todayPost, weeklyDrafts } from "./media";
import { futureDrafts } from "./future";
import { dailyRadar } from "./radar";
import { RADAR } from "@/config/radar";
import { socialFromEnv } from "@/providers/social";
import type { Mailer } from "./mailer";
import { opsWatch } from "./ops-watch";
import { renewalAlerts } from "./persona";
import { sendDueEmails, startDueAiCalls } from "./outreach";
import { sendApprovedBuyers } from "./buyer-send";
import { deliveryWatch } from "./projects";
import { loopWatch } from "./order-loop";
import { cancelWatch } from "./order-cancel";
import { expireAgentOrders, sendWebhooks } from "./agent-buy";
import { askSatisfaction, inputsWatch } from "./aftercare";
import { retention } from "./retention";
import { cachePurge } from "./llm-cache";
import { runEvals } from "./evals";
import { reindex } from "./search";
import { trustRefresh } from "./trust";
import { exchangeWatch } from "./exchange";
import { runAgents, syncTenders } from "./market";
import { guestWatch } from "./guests";
import { endSubscriptions, monthlyService } from "./service";
import { autoInvite } from "./supply";
import { sourcingDue } from "./sourcing";
import { isStopped, switchesLike } from "./switches";
import { syncBrain } from "./brain";
import type { AdminChat } from "./admin-chat";
import type { VoiceCaller } from "./voice";

/*
 * Orchestrator (step 9): one list of every recurring job, when it runs and what it did (job_runs). The worker
 * and local mode both call runDue() in their loop; nothing else keeps its own timer. Calendar times are Rome
 * time. A job that fails is retried on the next loop after 15 minutes and shows red in Cockpit › Today.
 */

export type JobDeps = { mailer: Mailer | null; voice: VoiceCaller | null; adminChat: AdminChat | null };
type Schedule = { every: number } | { daily: string } | { weekly: number; at: string } | { monthly: number; at: string };
export type JobDef = { id: string; what: string; schedule: Schedule; /** reaches people outside: held by the emergency stop */ outward?: boolean; run: (db: Db, deps: JobDeps, now: Date, /** started by hand (cockpit "Run now", ?run=) */ manual: boolean) => Promise<unknown> };

export const JOBS: JobDef[] = [
  { id: "agent.webhooks", what: "Order news for buying agents: signed POST to the webhook each company set on its key, retried up to 5 times", schedule: { every: 10 }, outward: true, run: async (db) => ({ sent: await sendWebhooks(db) }) },
  { id: "outreach.send", what: "Approved emails that are due; AI calls where switched on", schedule: { every: 10 }, outward: true, run: async (db, d) => ({ emails: d.mailer ? await sendDueEmails(db, d.mailer) : "no mailer", calls: d.voice ? await startDueAiCalls(db, d.voice, planEnv()) : "no voice" }) },
  { id: "buyers.send", what: "Buyer finder: approved first contacts of companies that chose sending by the system go out by email or AI call where the country rules allow (Javad's switch buyer-finder:auto-send, off by default)", schedule: { every: 10 }, outward: true, run: (db, d, now) => sendApprovedBuyers(db, { mailer: d.mailer, voice: d.voice, appUrl: planEnv().appUrl }, now) },
  { id: "outreach.autoapprove", what: "Template-only first messages of a sequence type Javad approved 20 times in a row (≤5% edited) approve themselves; 1 in 10 still goes to him", schedule: { every: 10 }, run: (db, _d, now) => autoApprove(db, now) },
  { id: "media.publish", what: "Approved LinkedIn posts, video scripts and newsletter issues whose time has come (one-tap hand-over or email)", schedule: { every: 10 }, outward: true, run: (db, _d, now) => publishDue(db, socialFromEnv(), now) },
  { id: "delivery.watch", what: "Milestones waiting on the customer, project health, order loop (progress mails, unanswered update asks, rating reminders), unsigned contracts and unpaid orders (reminders, closing on day 14)", schedule: { every: 60 }, run: async (db, _d, now) => ({ ...(await deliveryWatch(db, now)), ...(await loopWatch(db, now)), ...(await cancelWatch(db, now)), agentOrdersExpired: await expireAgentOrders(db, now) }) },
  { id: "inputs.watch", what: "Projects waiting on the customer's material: email reminder day 1 and 3, Javad told on day 3", schedule: { every: 60 }, outward: true, run: (db, _d, now) => inputsWatch(db, now) },
  { id: "satisfaction.ask", what: "30 days after a monthly service starts: one-click 'are you happy with it?' email", schedule: { daily: "09:30" }, outward: true, run: (db, _d, now) => askSatisfaction(db, now) },
  { id: "ops.watch", what: "Work that stopped moving (process auditor at run time)", schedule: { every: 60 }, run: async (db, _d, now) => { const { items: _items, ...r } = await opsWatch(db, now); return r; } },
  { id: "money", what: "Monthly fees (ending notices), payment reminders, partner framework contracts", schedule: { every: 60 }, run: async (db, _d, now) => ({ ended: await endSubscriptions(db, now), billed: await billSubscriptions(db), dunning: await dunning(db), contracts: await ensurePartnerContracts(db) }) },
  { id: "sourcing.due", what: "Smart matching: open missions never looked at outside (marketplace, earlier applicants, the map) get their outside search; drafts wait for our approval", schedule: { every: 60 }, run: (db, _d, now) => sourcingDue(db, now) },
  { id: "supply.invite", what: "Skill gaps open 48 h: earlier well-screened applicants with the skill get one invitation to apply again", schedule: { every: 60 }, outward: true, run: (db, _d, now) => autoInvite(db, now) },
  { id: "agents.budget", what: "Pause agents over their monthly budget", schedule: { every: 60 }, run: (db, _d, now) => checkBudgets(db, now) },
  { id: "lead.reminders", what: "Deadline reminders the hub leads asked for (30 days before)", schedule: { daily: "07:00" }, outward: true, run: (db, _d, now) => leadReminders(db, now) },
  // after the free AI quota resets (midnight Pacific = 09:00 Rome): companies saved without research get it
  { id: "outbound.research", what: "Research companies saved without it; rewrite their drafts with the personal line", schedule: { daily: "09:30" }, run: (db, d, now) => researchBacklog(db, { type: "system", id: "research-backlog" }, { adminChat: d.adminChat }, now) },
  // after the free AI quota resets: one site researched, two translated, changed pages drafted (risk tiers decide who approves)
  { id: "hubs.factory", what: "Hub factory: industry × country site rows → research (web, with culture profile) → translations → pages (new pages and changed facts to Javad, news and translations publish by themselves) → trade pack for a new industry (to Javad)", schedule: { daily: "10:00" }, run: (db, _d, now) => hubFactory(db, now, { budgetMs: 240_000 }) },
  // a row Javad started by hand, or a pack still to write, does not wait for tomorrow: hourly, at most 4 working runs a day
  { id: "hubs.followup", what: "Hub factory follow-up: every hour while a row asked for by hand waits for research or a researched industry has no trade pack yet (at most 4 working runs a day, free AI quota; only 09:00-21:00 Rome time, when the free quota is fresh and Javad can see the result)", schedule: { every: 60 }, run: async (db, _d, now) => {
    const hour = Number(parts(now).time.slice(0, 2));
    if (hour < 9 || hour >= 21) return { ran: false, why: "outside 09:00-21:00" };
    const why = await factoryWorkWaiting(db, now);
    if (!why) return { ran: false, why: "nothing waiting" };
    const today = await db.select({ result: jobRuns.result }).from(jobRuns).where(and(eq(jobRuns.job, "hubs.followup"), gte(jobRuns.startedAt, new Date(now.getTime() - 864e5))));
    if (today.filter((r) => (r.result as { ran?: boolean } | null)?.ran !== false).length > 4) return { ran: false, why: "4 runs today already" };
    return { ran: true, why, ...(await hubFactory(db, now, { budgetMs: 240_000 })) };
  } },
  { id: "persona.renewals", what: "Company brains: contracts whose notice date is within 30 days → one reminder to the customer", schedule: { daily: "07:45" }, outward: true, run: (db, _d, now) => renewalAlerts(db, now) },
  { id: "brain.sync", what: "Connected apps → Brains: each company's Gmail (senders + subjects) and Slack channel since the last read; frequent contacts become suggested facts", schedule: { every: 360 }, run: (db, _d, now) => syncBrain(db, now) },
  { id: "trust.refresh", what: "Trust hub: checks past their date expire, VAT and LEI asked again 30 days before they lapse, every level and trust score recomputed from real work", schedule: { daily: "04:30" }, run: (db, _d, now) => trustRefresh(db, now) },
  { id: "exchange.watch", what: "Supply & demand: \"still needed?\" 3 days before a need or offer ends, expire what nobody renewed (30 days), retire matches nobody answered in 14 days", schedule: { daily: "07:15" }, outward: true, run: (db, _d, now) => exchangeWatch(db, now) },
  { id: "market.tenders", what: "Marketplace: open EU public tenders (TED, free) for every open area × every country we have a site for, shown with Demand and their official link; past deadlines leave", schedule: { daily: "06:00" }, run: (db, _d, now) => syncTenders(db, now) },
  { id: "market.agents", what: "Marketplace: every company's agent looks at new Demand, Supply and tenders for its mission; results to the company with reasons; \"interested\" by itself only where the company allowed it (max 5 a day, never a price)", schedule: { every: 60 }, outward: true, run: (db, _d, now) => runAgents(db, now) },
  { id: "guest.watch", what: "Guest entry: one reminder to an outside person who has not answered (day 3, fresh link), unanswered invitations end on day 7 (data wiped), \"still interested?\" after 25 quiet days, the guest leaves at 30, guests with nothing open for 90 days are wiped", schedule: { daily: "07:20" }, outward: true, run: (db, _d, now) => guestWatch(db, now) },
  { id: "search.index", what: "Semantic search: public catalogue text (industries, hubs, offerings, pages) → vectors for site search, the public API and the MCP server; only changed text is embedded", schedule: { daily: "05:30" }, run: (db) => reindex(db) },
  { id: "agents.evals", what: "Agent quality check: golden cases for the site chat (guard, built-in answers, live model answers) and the personal-data filter; a low score goes to Needs you", schedule: { weekly: 1, at: "06:30" }, run: (db) => runEvals(db) },
  { id: "experiments", what: "Close experiment windows; mark winners ready for Javad", schedule: { daily: "07:30" }, run: (db, _d, now) => checkExperiments(db, now) },
  { id: "radar.daily", what: "Solutions radar: new products + tech news → problem, industries, resell / build / ignore; proposals to Javad's phone", schedule: { daily: RADAR.at }, run: (db, d, now) => dailyRadar(db, now, { adminChat: d.adminChat }) },
  { id: "daily.report", what: "Javad's morning brief (phone chat + Cockpit › Today)", schedule: { daily: "08:00" }, run: async (db, d, now) => { const r = await dailyReport(db, now, d.adminChat); return { verdict: r.verdict, sent: Boolean(r.sentAt) }; } },
  { id: "media.drafts", what: "Media agent writes the week: LinkedIn posts, a video script, the newsletter issues (drafts for Javad)", schedule: { weekly: 1, at: "07:00" }, run: (db, _d, now) => weeklyDrafts(db, now) },
  // after the free AI quota resets and the hub factory: approved future pieces translated, every 2 weeks one new English piece for Javad
  { id: "future.drafts", what: "Future research: approved English pieces translated (publish by themselves when figures and sources match); every 14 days one new piece with sources (draft for Javad)", schedule: { daily: "10:30" }, run: (db, _d, now, manual) => futureDrafts(db, now, { force: manual }) },
  { id: "media.today", what: "One fresh LinkedIn post for a working day that has none (planned piece missing or rejected); by hand: one post now (draft for Javad)", schedule: { daily: "07:15" }, run: (db, _d, now, manual) => todayPost(db, now, { manual }) },
  { id: "customer.health", what: "Weekly health score per customer; at-risk alert", schedule: { weekly: 1, at: "07:00" }, run: (db, _d, now) => customerHealthWeek(db, now) },
  // day 5: the monthly checks (due day 3) have reported last month's results by then
  { id: "results.monthly", what: "Each customer's results of last month by email", schedule: { monthly: 5, at: "09:00" }, outward: true, run: (db, _d, now) => monthlyResults(db, now) },
  { id: "service.monthly", what: "Monthly service: each subscription's check-up tasks to partners + its expected running costs", schedule: { monthly: 1, at: "06:00" }, run: (db, _d, now) => monthlyService(db, now) },
  { id: "data.retention", what: "Delete data past its retention period (GDPR)", schedule: { monthly: 1, at: "03:00" }, run: async (db, _d, now) => ({ ...(await retention(db, now)), aiCacheDropped: await cachePurge(db, now) }) },
  { id: "ai.scout", what: "AI-capability scout: what new AI can take over or make cheaper (proposals, switched off)", schedule: { monthly: 3, at: "06:00" }, run: (db, _d, now) => aiScout(db, now) },
];

const RETRY_MS = 15 * 60_000;
const TZ = "Europe/Rome";

/* ───────────── Rome calendar ───────────── */

const parts = (d: Date) => {
  const p = Object.fromEntries(new Intl.DateTimeFormat("en-GB", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", weekday: "short", hourCycle: "h23" }).formatToParts(d).map((x) => [x.type, x.value]));
  return { date: `${p.year}-${p.month}-${p.day}`, time: `${p.hour}:${p.minute}`, dow: ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(p.weekday) };
};
/** Rome wall-clock date + time → the instant (two passes settle the DST offset). */
export function romeInstant(date: string, time: string) {
  const want = Date.parse(`${date}T${time}:00Z`);
  let t = want;
  for (let i = 0; i < 2; i++) {
    const p = parts(new Date(t));
    t += want - Date.parse(`${p.date}T${p.time}:00Z`);
  }
  return new Date(t);
}
const addDays = (date: string, n: number) => new Date(Date.parse(`${date}T12:00:00Z`) + n * 864e5).toISOString().slice(0, 10);
export const romeDay = (d: Date) => parts(d).date;

/** The most recent moment this calendar job was meant to run (null for interval jobs). */
export function lastSlot(s: Schedule, now: Date): Date | null {
  if ("every" in s) return null;
  const n = parts(now);
  if ("daily" in s) return romeInstant(n.time >= s.daily ? n.date : addDays(n.date, -1), s.daily);
  if ("weekly" in s) {
    let back = (n.dow - s.weekly + 7) % 7;
    if (back === 0 && n.time < s.at) back = 7;
    return romeInstant(addDays(n.date, -back), s.at);
  }
  const [y, m, d] = n.date.split("-").map(Number);
  const thisMonth = `${y}-${String(m).padStart(2, "0")}-${String(s.monthly).padStart(2, "0")}`;
  if (d > s.monthly || (d === s.monthly && n.time >= s.at)) return romeInstant(thisMonth, s.at);
  const prev = new Date(Date.UTC(y, m - 2, s.monthly)).toISOString().slice(0, 10);
  return romeInstant(prev, s.at);
}

/** Due when the slot passed after the last run; a failed run is retried after 15 minutes. A fresh install only catches up on the last 12 hours. */
export function isDue(job: JobDef, last: { startedAt: Date; ok: boolean | null } | undefined, now: Date) {
  if (last && last.ok === false && now.getTime() - last.startedAt.getTime() >= RETRY_MS) return true;
  if ("every" in job.schedule) return !last || now.getTime() - last.startedAt.getTime() >= job.schedule.every * 60_000;
  const slot = lastSlot(job.schedule, now)!;
  if (!last) return now.getTime() - slot.getTime() <= 12 * 36e5;
  return last.startedAt < slot;
}

/* ───────────── Running ───────────── */

export async function lastRuns(db: Db) {
  const out = new Map<string, typeof jobRuns.$inferSelect>();
  for (const j of JOBS) {
    const [r] = await db.select().from(jobRuns).where(eq(jobRuns.job, j.id)).orderBy(desc(jobRuns.startedAt)).limit(1);
    if (r) out.set(j.id, r);
  }
  return out;
}

/** Runs every job that is due, one after the other; one failing job never stops the others. */
export async function runDue(db: Db, deps: JobDeps, now = new Date(), only?: string[]) {
  const last = await lastRuns(db);
  const off = await switchesLike(db, "job:");
  const stopped = await isStopped(db);
  const ran: { job: string; ok: boolean; result?: string }[] = [];
  for (const job of JOBS) {
    if (only ? !only.includes(job.id) : !isDue(job, last.get(job.id), now)) continue;
    // Javad switched it off, or the emergency stop holds everything that reaches people outside
    if (off.get(`job:${job.id}`)?.enabled === false || (stopped && job.outward)) continue;
    const ok = await runJob(db, deps, job, now, Boolean(only));
    // a short result next to each job, so the hourly tick's log (GitHub Actions) shows what happened without the cockpit
    const [done] = await db.select({ result: jobRuns.result, error: jobRuns.error }).from(jobRuns).where(eq(jobRuns.job, job.id)).orderBy(desc(jobRuns.startedAt)).limit(1);
    const short = JSON.stringify(ok ? (done?.result ?? null) : done?.error ?? null)?.slice(0, 800);
    ran.push({ job: job.id, ok, ...(short && short !== "null" ? { result: short } : {}) });
  }
  return ran;
}

export async function runJob(db: Db, deps: JobDeps, job: JobDef, now = new Date(), manual = false) {
  const [row] = await db.insert(jobRuns).values({ job: job.id, startedAt: now }).returning({ id: jobRuns.id });
  try {
    const result = await job.run(db, deps, now, manual);
    await db.update(jobRuns).set({ finishedAt: new Date(), ok: true, result: result ?? null }).where(eq(jobRuns.id, row.id));
    return true;
  } catch (err) {
    console.error(`job ${job.id} failed:`, err);
    await db.update(jobRuns).set({ finishedAt: new Date(), ok: false, error: err instanceof Error ? err.message.slice(0, 500) : String(err) }).where(eq(jobRuns.id, row.id));
    return false;
  }
}

/** Javad's "run now" button in the cockpit. */
export async function runNow(db: Db, deps: JobDeps, id: string) {
  const job = JOBS.find((j) => j.id === id);
  if (!job) throw new Error(`unknown job ${id}`);
  return runJob(db, deps, job, new Date(), true);
}

/** The board for Cockpit › Today: every job, its schedule, last run and next due. */
export async function jobBoard(db: Db, now = new Date()) {
  const last = await lastRuns(db);
  const off = await switchesLike(db, "job:");
  return JOBS.map((j) => {
    const r = last.get(j.id);
    const enabled = off.get(`job:${j.id}`)?.enabled !== false;
    const s = j.schedule;
    const when = "every" in s ? `every ${s.every} min` : "daily" in s ? `daily ${s.daily}` : "weekly" in s ? `${["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][s.weekly]} ${s.at}` : `day ${s.monthly} ${s.at}`;
    return { id: j.id, what: j.what, when, enabled, outward: Boolean(j.outward), lastAt: r?.startedAt ?? null, ok: r?.ok ?? null, error: r?.error ?? null, result: r?.result ?? null, due: isDue(j, r, now) };
  });
}
