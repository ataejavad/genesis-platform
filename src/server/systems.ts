import { and, count, desc, eq, gte, inArray, gt, isNotNull, isNull, lt, sql, sum } from "drizzle-orm";
import { sourcingStats } from "./sourcing";
import { mediaKpi } from "./media";
import { appsKpi } from "./custom-apps";
import { sharingKpi } from "./sharing";
import { futureKpi } from "./future";
import { radarKpi } from "./radar";
import { lastEvals } from "./evals";
import { mcpUsage } from "./mcp";
import { networkBoard } from "./persona-network";
import { investorBoard } from "./investors";
import { marketplaceBoard } from "./marketplace";
import { searchStats } from "./search";
import { moduleBoard, personaKpi, staleSuggestions } from "./persona";
import { linkOrders30 } from "./sales-links";
import { realOrder, realOrg, realPartner } from "./demo";
import { MODULES, type ModuleDef, SYSTEMS } from "@/config/modules";
import { STEPS } from "@/config/process-map";
import type { Db } from "@/db";
import {
  buyerLeads,
  offerings,
  whiteLabelItems,
  missions,
  roomMessages,
  agentRuns, apiKeys, checkups, companyPages, complaints, contacts, contentItems, contentRevisions, contracts, customerApprovals, customerHealth, customerRequests, deliveries, events,
  experiments, invoices, orders, inviteTokens, jobRuns, jobs, leads, lessons, meetings, milestones, notifications, outcomes, partnerDocuments, partnerMessages, partners, payouts, portalMessages,
  agentOrders, webhookDeliveries, projectInputs, projects, prospects, protocols, subscriptions, supplyGaps, touches,
  roomNdas, trustChecks, trustProfiles, salesLinks } from "@/db/schema";
import { MAX_ATTEMPTS } from "@/worker/dispatch";
import { llm, llmEnabled } from "@/providers/llm";
import { type Env, KINDS, type ProviderKind, providerBoard, providerStatus } from "@/providers/registry";
import { type AgentRow, agentBoard, monthSpend } from "./agents";
import { jobBoard } from "./orchestrator";
import { lastMarketRun } from "./market-filters";
import { isStopped } from "./switches";
import { MARGIN_FLOOR, margins, periodOf } from "./service";

/*
 * Cockpit › Systems (step 10): every module of the machine in one table — status light, last activity, cost,
 * KPI and the control that belongs to it (agent switch, job switch, page). Status comes from the agent registry,
 * the orchestrator's job log, the outside services it uses (src/providers: which company, connected or not) and the event log. Nothing here is typed by hand.
 */

const DAY = 864e5;
export type Status = "live" | "key" | "off" | "paused" | "stopped" | "failing" | "manual";
export type SystemRow = ModuleDef & { status: Status; why: string; lastAt: Date | null; costEur: number | null; kpiText: string; enabled: boolean | null; providers: { kind: ProviderKind; label: string; provider: string; connected: boolean; note: string | null }[] };

const monthStart = (now: Date) => new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
const n = async (q: Promise<{ n: number }[]>) => Number((await q)[0]?.n ?? 0);
const eur = (v: number) => `€${Math.round(v).toLocaleString("en-GB")}`;
const pct = (a: number, b: number) => (b ? `${Math.round((a / b) * 100)}%` : "–");

type Ctx = { db: Db; now: Date; month: Date; agents: AgentRow[] };

const KPI: Record<string, (c: Ctx) => Promise<string>> = {
  investors: async ({ db }) => {
    const b = await investorBoard(db);
    return `${b.total} interested (${b.by.strategic} strategic · ${b.by.angel} private · ${b.by.fund} fund · ${b.by.crowd} crowd) · ${b.open} waiting for your answer`;
  },
  networkWaitlist: async ({ db }) => {
    const b = await networkBoard(db);
    return `${b.waitlist} on the waiting list (${b.by.offer} offer · ${b.by.find} find · ${b.by.both} both) · gate ${b.paying}/${b.gate.paying} paying + ${b.waitlist}/${b.gate.waitlist} list${b.gate.reached ? " · REACHED" : ""}`;
  },
  marketplace: async ({ db }) => {
    const b = await marketplaceBoard(db);
    return `${b.live} live listings · ${b.pending} waiting for you · ${b.open} open requests`;
  },
  searchDocs: async ({ db }) => {
    const s = await searchStats(db);
    return `${s.docs} documents indexed${s.provider === "local" ? " (word vectors only)" : `, ${s.semantic} with meaning vectors`}`;
  },
  mcpCalls: async ({ db, month }) => {
    const u = await mcpUsage(db, month);
    return `${u.calls} calls from ${u.callers} outside assistants this month`;
  },
  evalScore: async ({ db }) => {
    const e = await lastEvals(db);
    return e ? `${Math.round(e.score * 100)}% of golden cases pass${e.live ? " (incl. live model)" : ""}${e.low.length ? `; low: ${e.low.join(", ")}` : ""}` : "not run yet";
  },
  filters: async () => `last run ${lastMarketRun() ?? "never"}`,
  quotes: async ({ db }) => `${await n(db.select({ n: count() }).from(customerRequests).where(and(eq(customerRequests.status, "open"), inArray(customerRequests.kind, ["solution", "change"]))))} prices promised, ${await n(db.select({ n: count() }).from(customerRequests).where(and(eq(customerRequests.status, "open"), lt(customerRequests.dueAt, new Date()))))} late`,
  complaints: async ({ db, month }) => `${await n(db.select({ n: count() }).from(complaints).where(eq(complaints.status, "open")))} open, ${await n(db.select({ n: count() }).from(complaints).where(gte(complaints.createdAt, month)))} this month`,
  ratings: async ({ db, month }) => {
    const [r] = await db.select({ n: count(milestones.rating), avg: sql<number | null>`avg(${milestones.rating})::float` }).from(milestones).where(gte(milestones.acceptedAt, month));
    return r.n ? `${Math.round((r.avg ?? 0) * 10) / 10}/5 from ${r.n} this month` : "no ratings this month";
  },
  // order loop C (2026-12-26): what buying agents asked for this month, and webhooks that could not be delivered
  agentOrders: async ({ db, month }) => {
    const rows = await db.select({ status: agentOrders.status, n: count() }).from(agentOrders).where(gte(agentOrders.createdAt, month)).groupBy(agentOrders.status);
    const by = Object.fromEntries(rows.map((r) => [r.status, r.n]));
    return `${rows.reduce((a, r) => a + r.n, 0)} agent orders this month, ${by.confirmed ?? 0} confirmed by a person`;
  },
  webhooksFailed: async ({ db }) => `${await n(db.select({ n: count() }).from(webhookDeliveries).where(eq(webhookDeliveries.status, "failed")))} webhook messages failed`,
  // order loop B (2026-12-26): orders closed for no signature/payment, and money still to send back
  ordersExpired: async ({ db, month }) => `${await n(db.select({ n: count() }).from(events).where(and(eq(events.type, "order.expired"), gte(events.createdAt, month))))} orders closed this month without signature or payment`,
  refundsOpen: async ({ db }) => {
    const [r] = await db.select({ n: count(), eur: sum(invoices.refundEur) }).from(invoices).where(inArray(invoices.refundStatus, ["due", "failed"]));
    return r.n ? `${r.n} refunds to send (€${Number(r.eur ?? 0)})` : "no refunds waiting";
  },
  // order loop (2026-12-26): projects rated this month and their average (customers' 1-5 at the end)
  projectRatings: async ({ db, month }) => {
    const [r] = await db.select({ n: count(), avg: sql<number | null>`round(avg(${projects.rating})::numeric, 1)` }).from(projects).where(gte(projects.ratedAt, month));
    return `${r.n} projects rated this month${r.avg != null ? `, average ${r.avg}/5` : ""}`;
  },
  autoAccepted: async ({ db, month }) => `${await n(db.select({ n: count() }).from(milestones).where(and(eq(milestones.acceptedBy, "auto"), gte(milestones.acceptedAt, month))))} accepted by silence this month`,
  reworks: async ({ db, month }) => `${await n(db.select({ n: count() }).from(jobs).where(and(eq(jobs.role, "revision"), gte(jobs.createdAt, month))))} reworks this month`,
  monthlyService: async ({ db, now }) => {
    const [r] = await db.select({ n: count(), done: sql<number>`count(*) filter (where ${jobs.status} in ('accepted', 'paid'))::int` }).from(jobs).where(eq(jobs.period, periodOf(now)));
    return `${r.n} monthly check-ups this month, ${r.done} done`;
  },
  margin: async ({ db, now }) => {
    const m = [...(await margins(db, periodOf(now))).values()];
    const fee = m.reduce((s, x) => s + x.feeEur, 0);
    const cost = m.reduce((s, x) => s + x.costEur, 0);
    return fee ? `${Math.round(((fee - cost) / fee) * 100)}% on €${fee} MRR, ${m.filter((x) => x.marginPct !== null && x.marginPct < MARGIN_FLOOR).length} under ${MARGIN_FLOOR}%` : "no running subscriptions";
  },
  churn: async ({ db, now, month }) => `${await n(db.select({ n: count() }).from(subscriptions).where(and(eq(subscriptions.status, "active"), gt(subscriptions.endsAt, now), realOrg(subscriptions.orgId))))} on notice, ${await n(db.select({ n: count() }).from(events).where(and(eq(events.type, "loss.recorded"), gte(events.createdAt, month))))} losses with a reason this month`,
  supplyGaps: async ({ db, month }) => `${await n(db.select({ n: count() }).from(supplyGaps).where(eq(supplyGaps.status, "open")))} skills missing, ${await n(db.select({ n: count() }).from(supplyGaps).where(and(eq(supplyGaps.status, "closed"), gte(supplyGaps.closedAt, month))))} filled this month`,
  unpaidMilestones: async ({ db }) => `${await n(db.select({ n: count() }).from(milestones).where(eq(milestones.status, "unpaid")))} milestones waiting for payment`,
  hubPages: async ({ db }) => `${await n(db.select({ n: count() }).from(contentItems).where(eq(contentItems.status, "published")))} pages live`,
  mediaReach: async ({ db }) => {
    const k = await mediaKpi(db);
    return `${k.subscribers}/${k.subscribersGoal} subscribers, ${k.checkupsFromMedia}/${k.checkupsGoal} check-ups from media this month`;
  },
  mediaQueue: async ({ db }) => {
    const k = await mediaKpi(db);
    return `${k.drafts} drafts to decide, ${k.approved} scheduled, ${k.handed} waiting for you to post, ${k.publishedMonth} published this month`;
  },
  future: async ({ db }) => {
    const k = await futureKpi(db);
    return `${k.published["en-gb"] ?? 0} pieces live (EN), ${k.pending} waiting for you · 30 days: ${k.last30.subscribers} subscribers, ${k.last30.leads} leads, ${k.last30.checkups} check-ups`;
  },
  radar: async ({ db }) => {
    const k = await radarKpi(db);
    return `${k.readMonth} read, ${k.keptMonth} kept this month, ${k.waiting} waiting for you, ${k.candidates} marketplace candidates${k.lastDay ? ` · last run ${k.lastDay}` : ""}`;
  },
  personas: async ({ db }) => {
    const k = await personaKpi(db);
    return `${k.personas} company brains, ${k.claimed} claimed by the customer, ${k.facts} facts`;
  },
  packages: async ({ db }) => {
    const [o] = await db.select({ n: count() }).from(offerings).where(and(eq(offerings.status, "confirmed"), realOrg(offerings.orgId)));
    const [w] = await db.select({ live: sql<number>`count(*) filter (where ${whiteLabelItems.status} = 'live')::int`, draft: sql<number>`count(*) filter (where ${whiteLabelItems.status} = 'draft')::int` }).from(whiteLabelItems).where(realPartner(whiteLabelItems.partnerId));
    return `${o?.n ?? 0} confirmed packages · ${w?.live ?? 0} listed white-label, ${w?.draft ?? 0} waiting for our check`;
  },
  salesLinks: async ({ db, now }) => {
    const [l] = await db.select({ active: sql<number>`count(*) filter (where ${salesLinks.status} = 'active')::int`, visits: sql<number>`coalesce(sum(${salesLinks.visits}),0)::int` }).from(salesLinks).where(realPartner(salesLinks.partnerId));
    return `${l?.active ?? 0} active supplier links, ${l?.visits ?? 0} page opens · ${await linkOrders30(db, now)} orders from suppliers' own customers in 30 days`;
  },
  apps: async ({ db, now }) => {
    const k = await appsKpi(db, now);
    return `${k.live} apps live (${k.used30} opened in 30 days), ${k.waiting} being built or tested`;
  },
  trust: async ({ db }) => {
    const rows = await db.select({ level: trustProfiles.level, n: count() }).from(trustProfiles).where(and(realOrg(trustProfiles.orgId), realPartner(trustProfiles.partnerId))).groupBy(trustProfiles.level);
    const n = (l: string) => rows.find((r) => r.level === l)?.n ?? 0;
    const [nda] = await db.select({ n: count() }).from(roomNdas).where(and(eq(roomNdas.status, "active"), realOrg(roomNdas.orgId)));
    const [w] = await db.select({ n: count() }).from(trustChecks).where(eq(trustChecks.status, "pending"));
    return `${n("verified")} verified, ${n("basic")} VAT only · ${nda?.n ?? 0} room NDAs active · ${w?.n ?? 0} documents to read`;
  },
  sharing: async ({ db, now }) => {
    const k = await sharingKpi(db, now);
    return `${k.active} data accesses open (${k.companies} companies, ${k.total} given, ${k.opened} opened by the provider)`;
  },
  guests: async ({ db, now }) => {
    const { guestKpi } = await import("./guests");
    const k = await guestKpi(db, now);
    return `${k.invited} outside people invited in 30 days · ${k.joined} joined · ${k.declined} said no · ${k.accounts} made an account`;
  },
  exchange: async ({ db, now }) => {
    const { exchangeKpi } = await import("./exchange");
    const k = await exchangeKpi(db, now);
    return `${k.open} needs and offers open · ${k.connected30d} connected in 30 days`;
  },
  market: async ({ db, now }) => {
    const { marketCounts, marketKpi } = await import("./market");
    const [c, k] = await Promise.all([marketCounts(db), marketKpi(db, now)]);
    return `${c.demand} demand + ${c.tenders} tenders · ${c.supply} supply in the marketplace · ${k.activeAgents} agents on · ${k.interest30d} "interested" in 30 days`;
  },
  missions: async ({ db, month }) => {
    const [m] = await db.select({ n: count() }).from(missions).where(and(gte(missions.createdAt, month), realOrg(missions.orgId)));
    const [c] = await db.select({ n: count() }).from(missions).where(and(eq(missions.status, "completed"), gte(missions.updatedAt, month), realOrg(missions.orgId)));
    const [h] = await db.select({ n: count() }).from(roomMessages).where(eq(roomMessages.status, "held"));
    return `${m?.n ?? 0} missions this month, ${c?.n ?? 0} with a supplier chosen · ${h?.n ?? 0} messages held for us`;
  },
  sourcing: async ({ db, now }) => {
    const k = await sourcingStats(db, now);
    return `${k.found} outside suppliers found in 30 days · ${k.waiting} wait for your decision · ${k.contacted} contacted`;
  },
  personaModules: async ({ db }) => {
    const m = await moduleBoard(db);
    return `${m.filter((x) => x.state === "open").length} open, ${m.filter((x) => x.state === "waitlist").length} waiting for a first payer, ${m.reduce((t, x) => t + x.interested, 0)} asked`;
  },
  renewals: async ({ db, month }) => `${await n(db.select({ n: count() }).from(events).where(and(eq(events.type, "persona.renewal_due"), gte(events.createdAt, month))))} reminders this month`,
  suggestions: async ({ db, now }) => `${(await staleSuggestions(db, now)).length} suggestions wait > 7 days for a manager`,
  leadsMonth: async ({ db, month }) => `${await n(db.select({ n: count() }).from(leads).where(gte(leads.createdAt, month)))} leads this month`,
  reminders: async ({ db, month }) => `${await n(db.select({ n: count() }).from(events).where(and(eq(events.type, "lead.reminder_due"), gte(events.createdAt, month))))} reminders this month`,
  hubIssues: async () => "see Markets › Live hubs",
  checkups: async ({ db, month }) => {
    const [r] = await db.select({ all: count(), unlocked: count(checkups.unlockedAt) }).from(checkups).where(gte(checkups.createdAt, month));
    return `${r.all} this month, ${pct(r.unlocked, r.all)} unlocked`;
  },
  unlockRate: async ({ db, now }) => {
    const [r] = await db.select({ all: count(), unlocked: count(checkups.unlockedAt) }).from(checkups).where(gte(checkups.createdAt, new Date(now.getTime() - 30 * DAY)));
    return `${pct(r.unlocked, r.all)} unlocked (30 days)`;
  },
  buyers: async ({ db, month }) => {
    const [r] = await db.select({ found: count(), kept: sql<number>`count(${buyerLeads.keptAt})::int`, meetings: sql<number>`count(${buyerLeads.meetingAt})::int` }).from(buyerLeads).where(gte(buyerLeads.createdAt, month));
    return `${r?.found ?? 0} buyers found this month, ${r?.kept ?? 0} kept by companies, ${r?.meetings ?? 0} meetings`;
  },
  prospects: async ({ db, month }) => `${await n(db.select({ n: count() }).from(prospects).where(gte(prospects.createdAt, month)))} companies added this month`,
  contacts: async ({ db }) => `${await n(db.select({ n: count() }).from(contacts))} decision-makers`,
  pageViews: async ({ db }) => `${await n(db.select({ n: count() }).from(companyPages).where(isNotNull(companyPages.firstViewedAt)))} pages viewed`,
  drafts: async ({ db }) => `${await n(db.select({ n: count() }).from(touches).where(eq(touches.status, "draft")))} messages wait for you`,
  blockedTouches: async ({ db }) => `${await n(db.select({ n: count() }).from(touches).where(and(inArray(touches.status, ["draft", "approved"]), isNotNull(touches.blockedReason))))} touches blocked`,
  touchesSent: async ({ db, month }) => `${await n(db.select({ n: count() }).from(touches).where(gte(touches.sentAt, month)))} sent this month`,
  inbound: async ({ db, now }) => `${await n(db.select({ n: count() }).from(events).where(and(inArray(events.type, ["checkup.call_requested", "company_page.viewed", "meeting.booked", "whatsapp.received"]), gte(events.createdAt, new Date(now.getTime() - 7 * DAY)))))} inbound in 7 days`,
  autoApproved: async ({ db, month }) => `${await n(db.select({ n: count() }).from(touches).where(and(eq(touches.approvedBy, "system:auto-approve"), gte(touches.createdAt, month))))} messages approved by the rule this month`,
  backup: async ({ db }) => {
    const [r] = await db.select().from(jobRuns).where(eq(jobRuns.job, "backup.restore_test")).orderBy(desc(jobRuns.startedAt)).limit(1);
    return r ? `${r.ok ? "✓" : "✗"} last restore test ${r.startedAt.toISOString().slice(0, 10)}` : "not set up yet (repository secrets)";
  },
  meetings: async ({ db, month }) => `${await n(db.select({ n: count() }).from(meetings).where(gte(meetings.createdAt, month)))} calls booked this month`,
  replies: async ({ db, month }) => `${await n(db.select({ n: count() }).from(prospects).where(gte(prospects.repliedAt, month)))} replies this month`,
  confirmRate: async ({ db, month }) => {
    const [r] = await db.select({ all: count(), ok: count(leads.confirmedAt) }).from(leads).where(gte(leads.createdAt, month));
    return `${pct(r.ok, r.all)} confirmed this month`;
  },
  experiments: async ({ db }) => `${await n(db.select({ n: count() }).from(experiments).where(eq(experiments.status, "running")))} running`,
  orders: async ({ db, month }) => `${await n(db.select({ n: count() }).from(orders).where(and(gte(orders.createdAt, month), eq(orders.demo, false), realOrg(orders.orgId))))} orders this month`,
  contracts: async ({ db }) => `${await n(db.select({ n: count() }).from(contracts).where(and(eq(contracts.status, "sent"), realOrg(contracts.orgId), realPartner(contracts.partnerId), realOrder(contracts.orderId))))} waiting for signature`,
  portalChats: async ({ db, month }) => `${await n(db.select({ n: count() }).from(portalMessages).where(and(eq(portalMessages.role, "user"), gte(portalMessages.createdAt, month))))} customer messages this month`,
  results: async ({ db, month }) => `${eur(Number((await db.select({ v: sum(outcomes.eur) }).from(outcomes).where(and(gte(outcomes.at, month), realOrg(outcomes.orgId))))[0]?.v ?? 0))} won back for customers this month`,
  customerWaiting: async ({ db }) => `${await n(db.select({ n: count() }).from(customerApprovals).where(and(eq(customerApprovals.status, "pending"), realOrg(customerApprovals.orgId))))} waiting on customers`,
  openRequests: async ({ db }) => `${await n(db.select({ n: count() }).from(customerRequests).where(and(eq(customerRequests.status, "open"), realOrg(customerRequests.orgId))))} open requests`,
  mrr: async ({ db }) => `MRR ${eur(Number((await db.select({ v: sum(subscriptions.monthlyEur) }).from(subscriptions).where(and(eq(subscriptions.status, "active"), realOrg(subscriptions.orgId))))[0]?.v ?? 0))}`,
  atRisk: async ({ db }) => {
    const rows = await db.select({ orgId: customerHealth.orgId, band: customerHealth.band, week: customerHealth.week }).from(customerHealth).where(realOrg(customerHealth.orgId)).orderBy(desc(customerHealth.week));
    const seen = new Set<string>();
    const latest = rows.filter((r) => !seen.has(r.orgId) && seen.add(r.orgId));
    return latest.length ? `${latest.filter((r) => r.band === "red").length} red of ${latest.length}` : "first score on Monday";
  },
  stories: async ({ db }) => `${await n(db.select({ n: count() }).from(customerApprovals).where(sql`${customerApprovals.createdBy} = 'system:customer-success'`))} asked`,
  projects: async ({ db }) => `${await n(db.select({ n: count() }).from(projects).where(eq(projects.status, "running")))} running`,
  qaQueue: async ({ db }) => `${await n(db.select({ n: count() }).from(deliveries).where(eq(deliveries.status, "submitted")))} deliveries to review`,
  milestones: async ({ db }) => `${await n(db.select({ n: count() }).from(milestones).where(eq(milestones.status, "ready")))} waiting for the customer's OK`,
  lessons: async ({ db }) => `${await n(db.select({ n: count() }).from(lessons).where(eq(lessons.area, "delivery")))} delivery lessons`,
  protocols: async ({ db }) => `${await n(db.select({ n: count() }).from(protocols))} protocols`,
  inputsWaiting: async ({ db }) => `${await n(db.select({ n: count() }).from(projectInputs).where(eq(projectInputs.status, "check")))} files wait for your check`,
  applications: async ({ db }) => `${await n(db.select({ n: count() }).from(partners).where(eq(partners.status, "applied")))} to decide · ${await n(db.select({ n: count() }).from(partners).where(eq(partners.status, "active")))} active`,
  openJobs: async ({ db }) => `${await n(db.select({ n: count() }).from(jobs).where(inArray(jobs.status, ["open", "offered"])))} jobs without a partner yet`,
  flagged: async ({ db, month }) => `${await n(db.select({ n: count() }).from(partnerMessages).where(and(eq(partnerMessages.flagged, true), gte(partnerMessages.createdAt, month))))} masked this month`,
  firstPass: async ({ db, now }) => {
    const [r] = await db.select({ all: count(), ok: sql<number>`count(*) filter (where ${deliveries.status} = 'accepted' and ${deliveries.version} = 1)::int` }).from(deliveries).where(gte(deliveries.createdAt, new Date(now.getTime() - 30 * DAY)));
    return `${pct(r.ok, r.all)} accepted first time (30 days)`;
  },
  payoutsDue: async ({ db }) => `${eur(Number((await db.select({ v: sum(payouts.amountEur) }).from(payouts).where(eq(payouts.status, "due")))[0]?.v ?? 0))} due to partners`,
  docsPending: async ({ db }) => `${await n(db.select({ n: count() }).from(partnerDocuments).where(eq(partnerDocuments.status, "pending")))} documents to check`,
  agentPartners: async ({ db }) => `${await n(db.select({ n: count() }).from(partners).where(and(eq(partners.kind, "agent"), eq(partners.status, "active"))))} agent partners`,
  openInvoices: async ({ db }) => `${eur(Number((await db.select({ v: sum(invoices.totalEur) }).from(invoices).where(eq(invoices.status, "requested")))[0]?.v ?? 0))} open`,
  overdue: async ({ db, now }) => `${eur(Number((await db.select({ v: sum(invoices.totalEur) }).from(invoices).where(and(eq(invoices.status, "requested"), lt(invoices.dueAt, now))))[0]?.v ?? 0))} overdue`,
  apiKeys: async ({ db }) => `${await n(db.select({ n: count() }).from(apiKeys).where(isNull(apiKeys.revokedAt)))} active keys`,
  outbox: async ({ db }) => `${await n(db.select({ n: count() }).from(notifications).where(eq(notifications.status, "queued")))} queued · ${await n(db.select({ n: count() }).from(notifications).where(eq(notifications.status, "failed")))} failed`,
  invites: async ({ db }) => `${await n(db.select({ n: count() }).from(inviteTokens).where(isNotNull(inviteTokens.usedAt)))} of ${await n(db.select({ n: count() }).from(inviteTokens))} redeemed`,
  stuck: async ({ db }) => {
    const [e] = await db.select({ p: events.payload }).from(events).where(eq(events.type, "ops.flagged")).orderBy(desc(events.id)).limit(1);
    const c = (e?.p.counts as Record<string, number> | undefined) ?? {};
    return `${Object.values(c).reduce((s, x) => s + x, 0)} open items at last check`;
  },
  gaps: async () => {
    const gaps = STEPS.filter((s) => s.gap);
    return `${gaps.length} open gaps (${gaps.filter((s) => s.impact === 1).length} costing money now)`;
  },
  jobsFailed: async ({ db, now }) => `${(await jobBoard(db, now)).filter((j) => j.ok === false).length} jobs failing`,
  aiSpend: async ({ db, now }) => `${eur(await monthSpend(db, now))} this month`,
  lessonsActive: async ({ db }) => `${await n(db.select({ n: count() }).from(lessons).where(eq(lessons.active, true)))} lessons in use`,
  deadEvents: async ({ db }) => `${await n(db.select({ n: count() }).from(events).where(and(isNull(events.dispatchedAt), gte(events.attempts, MAX_ATTEMPTS))))} events failed every retry`,
};

async function lastActivity(db: Db, m: ModuleDef): Promise<Date | null> {
  const dates: Date[] = [];
  if (m.events?.length) {
    const [e] = await db.select({ at: events.createdAt }).from(events).where(inArray(events.type, m.events)).orderBy(desc(events.id)).limit(1);
    if (e) dates.push(e.at);
  }
  if (m.script === "market-selection") {
    const d = lastMarketRun();
    if (d) dates.push(new Date(`${d}T12:00:00Z`));
  }
  if (m.script === "hub-builder") {
    const [r] = await db.select({ at: contentRevisions.createdAt }).from(contentRevisions).where(sql`${contentRevisions.actor} like 'agent:%'`).orderBy(desc(contentRevisions.createdAt)).limit(1);
    if (r) dates.push(r.at);
  }
  if (m.script === "backup") {
    const [r] = await db.select({ at: jobRuns.startedAt }).from(jobRuns).where(eq(jobRuns.job, "backup.restore_test")).orderBy(desc(jobRuns.startedAt)).limit(1);
    if (r) dates.push(r.at);
  }
  if (m.script === "outbound") {
    const [r] = await db.select({ at: agentRuns.createdAt }).from(agentRuns).where(eq(agentRuns.action, "prospect.add")).orderBy(desc(agentRuns.createdAt)).limit(1);
    if (r) dates.push(r.at);
  }
  return dates.sort((a, b) => b.getTime() - a.getTime())[0] ?? null;
}

/** The outside services a module uses: which company serves each and what it still waits for. */
function serviceGaps(m: ModuleDef, env: Env) {
  const providers = (m.uses ?? []).map((kind) => {
    const st = providerStatus(kind, env);
    return { kind, label: KINDS.find((k) => k.kind === kind)!.label, provider: st.label, connected: st.connected, note: st.note };
  });
  const waiting = providers.filter((p) => !p.connected).map((p) => {
    const keys = providerBoard(env).find((k) => k.kind === p.kind)!.keysToConnect;
    return `${p.label} (${keys.join(", ") || "choose a provider"})`;
  });
  if (m.personalData && !waiting.length && m.uses?.includes("llm") && !llmEnabled({ personalData: true }, env)) waiting.push("an AI model allowed to see personal data (paid tier or Claude)");
  if (m.webSearch && !waiting.length && m.uses?.includes("llm") && !llm(env).webSearch) waiting.push("an AI model with web search (LLM_PROVIDER)");
  return { providers, waiting };
}

/** Every module with its status, last activity, cost and KPI (Cockpit › Systems). */
export async function systemsBoard(db: Db, now = new Date(), env = process.env) {
  const agents = await agentBoard(db, now);
  const jobsNow = await jobBoard(db, now);
  const stopped = await isStopped(db);
  const ctx: Ctx = { db, now, month: monthStart(now), agents };
  const rows: SystemRow[] = [];
  for (const m of MODULES) {
    const a = m.agent ? agents.find((x) => x.def.id === m.agent) : undefined;
    const j = m.job ? jobsNow.find((x) => x.id === m.job) : undefined;
    const svc = serviceGaps(m, env);
    let status: Status = "live";
    let why = "";
    if (a && !a.enabled) [status, why] = ["off", "agent switched off"];
    else if (j && !j.enabled) [status, why] = ["off", "job switched off"];
    else if (stopped && (a || j?.outward)) [status, why] = ["stopped", "emergency stop"];
    else if (svc.waiting.length) [status, why] = ["key", `waiting for ${svc.waiting.join("; ")}`];
    else if (a?.paused) [status, why] = ["paused", `budget reached, paused to ${a.pausedUntil?.toISOString().slice(0, 10)}`];
    else if (j?.ok === false) [status, why] = ["failing", j.error?.slice(0, 120) ?? "last run failed"];
    else if (a && a.failed30 > 0 && a.failed30 * 2 >= a.runs30) [status, why] = ["failing", `${a.failed30} of ${a.runs30} runs failed`];
    else if (m.script === "backup") {
      const [b] = await db.select({ ok: jobRuns.ok, error: jobRuns.error }).from(jobRuns).where(eq(jobRuns.job, "backup.restore_test")).orderBy(desc(jobRuns.startedAt)).limit(1);
      if (!b) [status, why] = ["key", "waiting for BACKUP_DATABASE_URL + BACKUP_PASSPHRASE (GitHub repository secrets)"];
      else if (!b.ok) [status, why] = ["failing", b.error?.slice(0, 120) ?? "last restore test failed"];
    } else if (m.script && m.script !== "market-selection" && m.script !== "hub-builder") [status, why] = ["manual", "started by hand until the server scheduler (step 11)"];
    const lastAt = [a?.lastRun ?? null, j?.lastAt ?? null, await lastActivity(db, m)].filter((d): d is Date => Boolean(d)).sort((x, y) => y.getTime() - x.getTime())[0] ?? null;
    const kpiText = a ? `${a.kpi.value === null ? "–" : a.def.kpi.unit === "€" ? `€${a.kpi.value}` : `${a.kpi.value}%`} ${a.def.kpi.label}` : m.kpi ? await KPI[m.kpi](ctx).catch((e: Error) => `error: ${e.message.slice(0, 60)}`) : "–";
    rows.push({ ...m, status, why, lastAt, costEur: a ? a.spentEur : null, kpiText, enabled: a ? a.enabled : j ? j.enabled : null, providers: svc.providers });
  }
  const bySystem = SYSTEMS.map((s) => {
    const mine = rows.filter((r) => r.system === s.id);
    const worst = mine.some((r) => r.status === "failing" || r.status === "stopped") ? "red" : mine.some((r) => r.status === "key" || r.status === "paused" || r.status === "off") ? "amber" : "green";
    return { ...s, rows: mine, light: worst as "red" | "amber" | "green" };
  });
  const counts = rows.reduce<Record<Status, number>>((c, r) => ((c[r.status] = (c[r.status] ?? 0) + 1), c), {} as Record<Status, number>);
  return { stopped, systems: bySystem, counts, total: rows.length };
}

/**
 * Outside services per kind (Cockpit › API & connections): the company serving it now, whether it is connected,
 * the keys it waits for (never their values) and the env switch to change company. From src/providers/registry.ts.
 */
export function connections(env = process.env) {
  const extra = [{ name: "n8n", why: "every event to your workflows", ok: Boolean(env.N8N_EVENTS_WEBHOOK_URL), keys: "N8N_EVENTS_WEBHOOK_URL", provider: "n8n webhook", note: null as string | null, switchEnv: "N8N_EVENTS_WEBHOOK_URL", options: [] as string[] }];
  return [
    ...providerBoard(env).map((k) => ({
      name: k.label,
      why: k.why,
      ok: k.active.connected,
      keys: k.keysToConnect.join(", "),
      provider: k.active.label,
      note: k.active.note,
      switchEnv: k.env,
      options: k.options.map((o) => `${o.id}${o.state === "planned" ? " (planned)" : ""}`),
    })),
    ...extra,
  ];
}
