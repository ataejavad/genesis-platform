import { cancelRequests, refundsDue } from "./order-cancel";
import { choicesWithoutOrder, quietMissions, staleHeld } from "./rooms";
import { sourcingStuck } from "./sourcing";
import { unseenInbound } from "./workspace";
import { longKeptAccess } from "./vault";
import { and, asc, eq, gte, inArray, isNotNull, isNull, lt, sql } from "drizzle-orm";
import type { Db } from "@/db";
import { changeRequests, contracts, organizations, customerApprovals, customerRequests, deliveries, events, jobOffers, jobs, leads, mediaPosts, orders, socialStats, radarItems, partnerDocuments, partners, payouts, projectInputs } from "@/db/schema";
import { MAX_ATTEMPTS } from "@/worker/dispatch";
import { BUYER_PREVIEW } from "@/config/buyer-preview";
import { MEDIA } from "@/config/media";
import { RADAR } from "@/config/radar";
import type { Actor } from "./actor";
import { emit } from "./events";
import { backupProblem } from "./backup";
import { overdueComplaints } from "./complaints";
import { realJob, realOrder, realOrg, realPartner, realProject } from "./demo";
import { offerJob } from "./partners";
import { lowMargins, notices } from "./service";
import { recruitFor } from "./supply";
import { usageWatch } from "./usage-watch";
import { EVAL_MIN, lastEvals } from "./evals";
import { networkBoard } from "./persona-network";
import { MARKETPLACE_WATCH, marketplaceStuck } from "./marketplace";
import { whiteLabelStuck } from "./offerings";
import { realPeopleOnFreeModel } from "./chat-model";
import { brokenConnections } from "./brain";
import { overdueCustomRequests, productizeCandidates } from "./custom-requests";
import { overdueInvestorInterests } from "./investors";
import { APPS_WATCH, stuckApps } from "./custom-apps";
import { expiringDocuments, staleReviews } from "./trust";
import { buyersAwaitingApproval, buyersStalled } from "./buyer-finder";

/*
 * Ops watchdog (process auditor at run time). Every hour it looks for work that stopped moving: jobs nobody
 * took, offers nobody answered, money due, people waiting on us. What it can fix itself it fixes (re-offers);
 * the rest goes to Javad as one Telegram digest, each item at most once a day. Limits live in WATCH.
 * Demo/test records (./demo) are never flagged. Every item says in plain words what to do next.
 */

const HOUR = 36e5;
export const WATCH = {
  offerStaleHours: 48, // an offer nobody answered is withdrawn and the next best partners get it
  requestHours: 24, // customer request answered within a working day
  chatHumanHours: 24, // a site-chat visitor who asked for a person gets an email within a working day
  applicationHours: 72, // partner application decided within 3 days
  qaHours: 24, // delivery reviewed within a day (partner waits for money)
  approvalHours: 48, // change requests and other customer approvals (milestones have their own reminder)
  orderHours: 24, // a new order becomes a project within a day
  inputHours: 24, // a customer file waiting for our check blocks the partners
  workspaceFileHours: 24, // a file sent into the chat workspace is opened and answered within a working day
  contractHours: 72, // a contract sent and not signed: nothing starts until it is (call them)
  cancelRequestHours: 24, // a customer asked to cancel: Javad answers within a working day
  refundHours: 72, // a bank refund promised within 5 working days
  payoutLeadHours: 24, // payout due tomorrow or overdue
  documentDays: 14, // partner document expires soon
  repeatHours: 24, // the same item is flagged at most once a day
};

export type OpsItem = { key: string; kind: string; text: string; link: string };

const age = (now: Date, d: Date) => Math.round((now.getTime() - d.getTime()) / HOUR);

/** Re-offers stalled jobs and collects every item that waits too long. Pure reads except re-offers and the digest event. */
export async function opsWatch(db: Db, now = new Date()) {
  const actor: Actor = { type: "system", id: "ops-watch" };
  const items: OpsItem[] = [];
  const before = (h: number) => new Date(now.getTime() - h * HOUR);
  let reoffered = 0;

  // 1. Jobs: offers nobody answered expire; declined or expired jobs go to the next matches; no match = supply gap.
  const stuck = await db.select().from(jobs).where(and(inArray(jobs.status, ["open", "offered"]), realJob(jobs.id)));
  for (const j of stuck) {
    if (j.status === "open" && !j.projectId && !j.subscriptionId) continue; // ad-hoc jobs wait for Javad's "offer" button
    const offers = await db.select().from(jobOffers).where(eq(jobOffers.jobId, j.id));
    const pending = offers.filter((o) => o.status === "offered");
    const stale = pending.filter((o) => o.createdAt < before(WATCH.offerStaleHours));
    const needsOffer = j.status === "open" || pending.length === 0 || stale.length === pending.length;
    if (!needsOffer) continue;
    if (stale.length) await db.update(jobOffers).set({ status: "expired", respondedAt: now }).where(inArray(jobOffers.id, stale.map((o) => o.id)));
    const picks = await offerJob(db, actor, j.id).catch(() => []);
    if (picks.length) reoffered++;
    else {
      if (j.status === "offered") await db.update(jobs).set({ status: "open" }).where(and(eq(jobs.id, j.id), eq(jobs.status, "offered")));
      // the recruiting action starts by itself: a post to publish and earlier applicants to decide or invite back
      const gaps = await recruitFor(db, j);
      items.push({ key: `no_match:${j.id}`, kind: "no_match", text: `No partner for "${j.title}" (${j.skills.join(", ") || "no skills"}${j.language ? `, ${j.language}` : ""}). To do: ${gaps.length ? "publish the ready recruiting post" : "invite a partner"} in Cockpit › Partners, or do it ourselves`, link: "/cockpit/partners#gaps" });
    }
  }

  // 2. Late tasks (due date passed, not delivered).
  const late = await db.select({ id: jobs.id, title: jobs.title, dueAt: jobs.dueAt }).from(jobs).where(and(inArray(jobs.status, ["open", "offered", "assigned"]), lt(jobs.dueAt, now), realJob(jobs.id)));
  for (const t of late) items.push({ key: `late:${t.id}`, kind: "late", text: `Task "${t.title}" is ${age(now, t.dueAt)}h late. To do: ask the partner for a date or give it to another partner`, link: "/cockpit/projects" });

  // 3. Money we owe partners (fast payouts are our promise to them).
  const due = await db.select({ p: payouts, name: partners.name }).from(payouts).innerJoin(partners, eq(partners.id, payouts.partnerId)).where(and(eq(payouts.status, "due"), lt(payouts.dueAt, new Date(now.getTime() + WATCH.payoutLeadHours * HOUR)), eq(partners.demo, false)));
  for (const d of due) items.push({ key: `payout:${d.p.id}`, kind: "payout", text: `${d.p.dueAt < now ? "OVERDUE payout" : "Payout due tomorrow"}: €${d.p.amountEur} to ${d.name}. To do: pay it by bank transfer, then mark it paid in Cockpit › Finance`, link: "/cockpit/partners" });

  // 4. People waiting on us.
  const reqs = await db.select({ id: customerRequests.id, kind: customerRequests.kind, at: customerRequests.createdAt }).from(customerRequests).where(and(eq(customerRequests.status, "open"), lt(customerRequests.createdAt, before(WATCH.requestHours)), realOrg(customerRequests.orgId)));
  for (const r of reqs) items.push({ key: `request:${r.id}`, kind: "request", text: r.kind === "solution" || r.kind === "change" ? `We promised a price in 24h, now ${age(now, r.at)}h: ${r.kind === "change" ? "extra change" : "new problem"} not quoted. To do: send the price in Cockpit › Customers` : `Customer request (${r.kind}) unanswered for ${age(now, r.at)}h. To do: answer it in Cockpit › Customers`, link: "/cockpit/customers" });

  // Missions and rooms: the filter's held messages (promise: 4 working hours) and missions with no supplier or no offer.
  for (const m of await staleHeld(db, 4, now)) items.push({ key: `room_held:${m.id}`, kind: "request", text: `A message in "${m.title}" waits for our check for ${age(now, m.at)}h (customer and supplier wait). To do: release or stop it in Cockpit › Missions & rooms`, link: "/cockpit/rooms" });
  for (const l of await sourcingStuck(db, now)) items.push({ key: `sourcing_${l.status}:${l.id}`, kind: "supply", text: l.status === "proposed" ? `Outside supplier "${l.name}" for a mission waits for your decision for over a working day. To do: approve or dismiss its first message in Cockpit › Missions & rooms` : `Outside supplier "${l.name}" was approved two days ago but not contacted. To do: call with the script (or dismiss) and mark it contacted`, link: "/cockpit/rooms" });
  for (const m of await quietMissions(db, now)) items.push({ key: `mission_quiet:${m.id}`, kind: "supply", text: `Mission "${m.title}" has ${m.roomId ? "no offer two days after the invitations" : "no supplier yet"}. To do: invite other suppliers (or recruit one) in Cockpit › Missions & rooms`, link: "/cockpit/rooms" });
  // Two doors (2026-12-25): a post nobody matched in 48 h, a yes waiting 72 h for the other side, two yeses without a room.
  // loaded here, not at the top: exchange → portal → … → ops-watch is a module cycle
  const ex = await import("./exchange");
  for (const p of await ex.unmatchedPosts(db, now)) items.push({ key: `exchange_unmatched:${p.id}`, kind: "supply", text: `A ${p.kind} posted through the two doors ("${p.title}", ${p.area}) has no match after ${age(now, p.at)}h. To do: find the other side (suppliers, buyers, Persona Marketplace) in Cockpit › Supply & demand`, link: "/cockpit/exchange" });
  for (const i of await ex.waitingYes(db, now)) items.push({ key: `exchange_waiting:${i.id}`, kind: "request", text: `A company said yes to a match ${age(now, i.at)}h ago and the other side has not answered. To do: remind the other side (or offer another match) in Cockpit › Supply & demand`, link: "/cockpit/exchange" });
  for (const i of await ex.connectByHand(db, now)) items.push({ key: `exchange_by_hand:${i.id}`, kind: "request", text: "Both sides said yes to a match, but no room could open (the need came from a supplier). To do: introduce them and mark it done in Cockpit › Supply & demand", link: "/cockpit/exchange" });
  // Guest entry: the company chose an outside person's offer, but they still have no account two days later
  const gs = await import("./guests");
  for (const c of await gs.chosenGuests(db, now)) items.push({ key: `guest_chosen:${c.offerId}`, kind: "request", text: `A company chose the offer of an outside supplier (guest, "${c.name}") two days ago, and they have not made their account yet, so no order can follow. To do: write to them in the room (or call) and help them press "Create my account"`, link: `/cockpit/rooms/${c.roomId}` });
  for (const r of await choicesWithoutOrder(db, now)) items.push({ key: `room_order:${r.id}`, kind: "request", text: `A customer chose a supplier in "${r.title}" ${age(now, r.at)}h ago and has not placed the order. To do: ask in the room what is still missing (scope, price, date)`, link: `/cockpit/rooms/${r.id}` });
  // Chat workspace: a file a customer or partner sent us that nobody opened within a working day.
  for (const c of await brokenConnections(db)) items.push({ key: `brain_conn:${c.id}`, kind: "request", text: `${c.name}'s ${c.connector === "mailbox" ? "mailbox" : c.connector === "team_chat" ? "Slack" : c.connector} connection to its Persona stopped working (${c.lastError ?? "error"}). To do: ask them in their chat to connect it again`, link: "/cockpit/personas" });
  // a login kept over a year for a monthly service: ask the customer to change the password and hand over the new one
  for (const a of await longKeptAccess(db, now)) items.push({ key: `vault_renew:${a.id}:${a.years}`, kind: "request", text: `${a.company}'s ${a.system} login ("${a.label}") has been in the vault for over ${a.years} year(s). To do: ask them in their chat to change that password and give the new one through the secure vault (then remove the old one)`, link: "/cockpit/customers" });
  // the chat runs on a free model (prompts may train it): real customers/partners get no AI until a paid one is set
  const free = await realPeopleOnFreeModel(db);
  if (free && free.customers + free.partners > 0) items.push({ key: `chat_model_free:${free.customers}:${free.partners}`, kind: "supply", text: `${free.customers} real customer(s) and ${free.partners} active partner(s) chat without AI: the chat model is a free tier (${free.model.label}). To do: set a paid model (GEMINI_PAID_TIER=1 or Claude key) and pick it in Cockpit › API & connections`, link: "/cockpit/api#chat-model" });
  for (const f of await unseenInbound(db, now, WATCH.workspaceFileHours)) items.push({ key: `workspace_file:${f.id}`, kind: "request", text: `A ${f.partnerId ? "partner" : "customer"} sent "${f.name}" ${age(now, f.createdAt)}h ago and nobody opened it. To do: open it in Cockpit › Workspace files and answer`, link: "/cockpit/files" });
  // complaint steps past their deadline (free fix 3 days, new partner 7 days, Javad 1 working day)
  // Site chat "talk to a person": flagged after a working day, for two days (no "answered" mark on leads yet).
  const asked = await db.select({ id: leads.id, industry: leads.industry, country: leads.country, at: leads.createdAt }).from(leads).where(and(eq(leads.hook, "chat-human"), lt(leads.createdAt, before(WATCH.chatHumanHours)), gte(leads.createdAt, before(WATCH.chatHumanHours * 3)), isNull(leads.unsubscribedAt)));
  for (const l of asked) items.push({ key: `chat_human:${l.id}`, kind: "request", text: `A site-chat visitor (${l.industry}, ${l.country}) asked to talk to a person ${age(now, l.at)}h ago. To do: email them from Cockpit › Leads`, link: "/cockpit/leads" });
  // Hero buyer preview with no automatic list: our team emails the list by hand within a working day (flagged for two days).
  const hand = await db.select({ id: leads.id, country: leads.country, answers: leads.answers, at: leads.createdAt }).from(leads).where(and(eq(leads.hook, BUYER_PREVIEW.hook), sql`(${leads.answers}->>'found')::int = 0`, lt(leads.createdAt, before(BUYER_PREVIEW.handHours)), gte(leads.createdAt, before(BUYER_PREVIEW.handHours * 3)), isNull(leads.unsubscribedAt)));
  for (const l of hand) items.push({ key: `buyer_preview_hand:${l.id}`, kind: "request", text: `${String((l.answers as Record<string, unknown>).site ?? "A visitor")} (${l.country}) asked for a buyer list on the home page ${age(now, l.at)}h ago and none was made automatically. To do: run Buyer finder for them and email the list (Cockpit › Leads)`, link: "/cockpit/leads" });
  // Dedicated solution requests: our promise is an answer within one working day; repeated patterns become products.
  for (const r of await overdueCustomRequests(db, now)) items.push({ key: `custom:${r.id}`, kind: "request", text: `A dedicated solution request (${r.industry}, ${r.country}, ${r.area}) is waiting ${age(now, r.createdAt)}h for our answer. To do: offer a diagnosis, point to a listed solution or decline in Cockpit › Dedicated requests`, link: "/cockpit/custom" });
  for (const c of await productizeCandidates(db)) items.push({ key: `custom_pattern:${c.pattern}:${now.toISOString().slice(0, 7)}`, kind: "supply", text: `${c.n} similar dedicated requests (${c.industry}, ${c.area} → ${c.outcome}) and no catalogue product yet. To do: make it a product (service package) or mark it done`, link: "/cockpit/custom#patterns" });
  // Investors page: our promise is a personal answer within two working days.
  for (const r of await overdueInvestorInterests(db, now)) items.push({ key: `investor:${r.id}`, kind: "request", text: `Someone interested in investing (${r.kind}, ${r.country}) is waiting ${age(now, r.createdAt)}h for our answer (promise: 2 working days). To do: email or call them, then mark it answered in Cockpit › Investors`, link: "/cockpit/investors" });
  // My apps: an app left in testing keeps the customer waiting; a live app nobody opens is paid and unused (churn risk).
  const myApps = await stuckApps(db, now);
  for (const a of myApps.testing) items.push({ key: `app_testing:${a.id}`, kind: "request", text: `"${a.name}" for ${a.who} is in testing for ${a.days} days (limit ${APPS_WATCH.testingDays}). To do: finish the test with them and set it live, or tell them the new date, in Cockpit › My apps`, link: "/cockpit/apps" });
  for (const a of myApps.unused) items.push({ key: `app_unused:${a.id}:${now.toISOString().slice(0, 7)}`, kind: "churn", text: `${a.who} ${a.never ? "never opened" : `has not opened for ${a.days} days`} "${a.name}" (live, paid). To do: call them: show it again, change it, or stop it before they cancel`, link: "/cockpit/apps" });
  for (const c of await overdueComplaints(db, now)) if (!c.demo) items.push({ key: `complaint:${c.c.id}:${c.c.step}`, kind: "complaint", text: `Complaint of ${c.company} past its ${c.c.step} deadline. To do: ${c.c.step === "founder" ? "call them today" : "move it to the next step or close it"}`, link: "/cockpit/customers" });

  // media: a week of drafts nobody decided loses its slots; a post handed over and never confirmed may not be live
  const mediaDrafts = await db.select({ id: mediaPosts.id }).from(mediaPosts).where(and(eq(mediaPosts.status, "draft"), lt(mediaPosts.createdAt, before(MEDIA.draftHours))));
  if (mediaDrafts.length) items.push({ key: `media_drafts:${now.toISOString().slice(0, 10)}`, kind: "media", text: `${mediaDrafts.length} media drafts wait for your OK for over ${MEDIA.draftHours / 24} days (this week's posts and newsletter)`, link: "/cockpit/media" });
  const handed = await db.select({ id: mediaPosts.id, title: mediaPosts.title, channel: mediaPosts.channel }).from(mediaPosts).where(and(eq(mediaPosts.status, "handed"), lt(mediaPosts.updatedAt, before(MEDIA.handedHours))));
  // weekly LinkedIn reach (no free API): from Tuesday, last week's company-page numbers should be in Cockpit › Media
  const romeToday = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Rome" }).format(now);
  const dow = new Date(`${romeToday}T12:00:00Z`).getUTCDay() || 7;
  const reachWeek = new Date(Date.parse(`${romeToday}T12:00:00Z`) - (dow - 1 + 7) * 864e5).toISOString().slice(0, 10);
  if (dow !== 1) {
    const [have] = await db.select({ id: socialStats.id }).from(socialStats).where(and(eq(socialStats.week, reachWeek), eq(socialStats.account, "linkedin-page"))).limit(1);
    // weeks before the first recorded week (before the page existed) are never asked for
    const [first] = await db.select({ week: socialStats.week }).from(socialStats).where(eq(socialStats.account, "linkedin-page")).orderBy(asc(socialStats.week)).limit(1);
    if (!have && first && reachWeek >= first.week) items.push({ key: `media_reach:${reachWeek}`, kind: "media", text: `LinkedIn numbers for the week of ${reachWeek} are missing (impressions, followers): record them in Cockpit › Media`, link: "/cockpit/media#reach" });
  }
  for (const h of handed) items.push({ key: `media_handed:${h.id}`, kind: "media", text: `${h.channel === "linkedin" ? "LinkedIn post" : "Video"} "${h.title}" not confirmed as posted for ${MEDIA.handedHours / 24} days: post it or skip it`, link: `/cockpit/media#${h.id}` });

  // radar: proposals are news; undecided after RADAR.decideHours they lose their value
  const radarWaiting = await db.select({ id: radarItems.id }).from(radarItems).where(and(eq(radarItems.status, "proposed"), lt(radarItems.createdAt, before(RADAR.decideHours))));
  if (radarWaiting.length) items.push({ key: `radar:${now.toISOString().slice(0, 10)}`, kind: "radar", text: `${radarWaiting.length} new solutions from the radar wait for keep / dismiss for over ${RADAR.decideHours / 24} days`, link: "/cockpit/radar" });

  const apps = await db.select({ id: partners.id, name: partners.name, at: partners.createdAt }).from(partners).where(and(eq(partners.status, "applied"), lt(partners.createdAt, before(WATCH.applicationHours)), eq(partners.demo, false)));
  for (const a of apps) items.push({ key: `application:${a.id}`, kind: "application", text: `Partner application from ${a.name} waits ${Math.round(age(now, a.at) / 24)} days. To do: accept or reject it in Cockpit › Partners`, link: "/cockpit/partners" });

  const qa = await db.select({ id: deliveries.id, at: deliveries.createdAt, title: jobs.title }).from(deliveries).innerJoin(jobs, eq(jobs.id, deliveries.jobId)).where(and(eq(deliveries.status, "submitted"), lt(deliveries.createdAt, before(WATCH.qaHours)), realPartner(deliveries.partnerId), realJob(deliveries.jobId)));
  for (const d of qa) items.push({ key: `qa:${d.id}`, kind: "qa", text: `A partner delivered "${d.title}" ${age(now, d.at)}h ago and waits for your review. To do: accept it or ask for changes in Cockpit › QA`, link: "/cockpit/qa" });

  const newOrders = await db.select({ id: orders.id, company: orders.company, at: orders.createdAt }).from(orders).where(and(eq(orders.status, "new"), lt(orders.createdAt, before(WATCH.orderHours)), eq(orders.demo, false), realOrg(orders.orgId)));
  for (const o of newOrders) items.push({ key: `order:${o.id}`, kind: "order", text: `New order${o.company ? ` from ${o.company}` : ""} waits ${age(now, o.at)}h. To do: press "Send contract" in Cockpit › Projects (or reject it)`, link: "/cockpit/projects" });

  // who to call: the customer's company or the partner's name (sim test 2026-12-26: the alert named only the contract)
  const unsigned = await db.select({ id: contracts.id, title: contracts.title, kind: contracts.kind, at: contracts.createdAt, org: organizations.name, partner: partners.name }).from(contracts).leftJoin(organizations, eq(organizations.id, contracts.orgId)).leftJoin(partners, eq(partners.id, contracts.partnerId)).where(and(eq(contracts.status, "sent"), lt(contracts.createdAt, before(WATCH.contractHours)), realOrg(contracts.orgId), realPartner(contracts.partnerId), realOrder(contracts.orderId)));
  for (const c of unsigned) items.push({ key: `contract:${c.id}`, kind: "contract", text: `${c.kind === "customer" ? "Customer" : "Partner"} contract "${c.title}"${(c.kind === "customer" ? c.org : c.partner) ? ` (${c.kind === "customer" ? c.org : c.partner})` : ""} not signed for ${Math.round(age(now, c.at) / 24)} days. To do: call them and ask them to sign`, link: `/cockpit/contracts/${c.id}` });

  const files = await db.select({ id: projectInputs.id, label: projectInputs.label, at: projectInputs.createdAt }).from(projectInputs).where(and(eq(projectInputs.status, "check"), lt(projectInputs.createdAt, before(WATCH.inputHours)), realOrg(projectInputs.orgId), realProject(projectInputs.projectId)));
  for (const f of files) items.push({ key: `input:${f.id}`, kind: "input", text: `Customer file "${f.label}" waits for your check ${age(now, f.at)}h and partners are blocked. To do: check it in Cockpit › Projects`, link: "/cockpit/projects" });

  // order loop B (2026-12-26): cancel requests to answer and money to send back
  for (const p of await cancelRequests(db)) {
    if (!p.cancelRequestedAt || p.cancelRequestedAt > before(WATCH.cancelRequestHours)) continue;
    items.push({ key: `cancel:${p.id}`, kind: "approval", text: `The customer asked to cancel ${p.code} "${p.title}" ${age(now, p.cancelRequestedAt)}h ago. To do: stop it with a refund, or answer and keep going, in Cockpit › Projects`, link: `/cockpit/projects/${p.id}` });
  }
  for (const r of await refundsDue(db)) {
    if (r.cancelledAt && r.cancelledAt > before(WATCH.refundHours)) continue;
    items.push({ key: `refund:${r.id}`, kind: "money", text: `Refund of €${r.refundEur} for "${r.title}" (${r.reference}) is not sent yet${r.status === "failed" ? " (the online refund failed)" : ""}. To do: send the bank transfer, then press "Refund sent" in Cockpit › Finance`, link: "/cockpit/finance" });
  }

  // 5. Customers we wait on (milestones have their own daily reminder in deliveryWatch).
  const waiting = await db.select({ id: customerApprovals.id, title: customerApprovals.title, at: customerApprovals.createdAt }).from(customerApprovals).where(and(eq(customerApprovals.status, "pending"), isNull(customerApprovals.milestoneId), lt(customerApprovals.createdAt, before(WATCH.approvalHours)), realOrg(customerApprovals.orgId)));
  for (const w of waiting) items.push({ key: `approval:${w.id}`, kind: "approval", text: `The customer has not answered our question "${w.title}" for ${age(now, w.at)}h. To do: send them a short reminder or call them`, link: "/cockpit/customers" });
  const quoted = await db.select({ id: changeRequests.id }).from(changeRequests).where(and(eq(changeRequests.status, "quoted"), lt(changeRequests.createdAt, before(WATCH.approvalHours * 2)), realOrg(changeRequests.orgId)));
  for (const q of quoted) items.push({ key: `change:${q.id}`, kind: "approval", text: "We sent a price for an extra change 4 days ago, no answer. To do: call the customer", link: "/cockpit/projects" });

  // Monthly service: customers who cost more than the margin floor allows; notices to answer with a call.
  const demoOrgs = new Set((await db.select({ id: organizations.id }).from(organizations).where(eq(organizations.demo, true))).map((o) => o.id));
  for (const m of await lowMargins(db, now)) if (!demoOrgs.has(m.orgId)) items.push({ key: `margin:${m.orgId}:${now.toISOString().slice(0, 7)}`, kind: "margin", text: `Margin ${m.marginPct}% on a €${m.feeEur}/month customer (cost €${Math.round(m.costEur)}${m.estimated ? ", partly estimated" : ""}). To do: raise the price or cut the cost`, link: "/cockpit/customers" });
  for (const n of await notices(db, now)) if (!n.demo) items.push({ key: `notice:${n.s.id}`, kind: "churn", text: `${n.company} gave notice (${n.s.cancelReason ?? "no reason"}), ends ${n.s.endsAt!.toISOString().slice(0, 10)}. To do: call them to win them back`, link: "/cockpit/customers#notices" });

  // 6. Partner documents about to expire (a lapsed DPA blocks personal-data jobs).
  const docs = await db.select({ id: partnerDocuments.id, kind: partnerDocuments.kind, name: partners.name, exp: partnerDocuments.expiresAt }).from(partnerDocuments).innerJoin(partners, eq(partners.id, partnerDocuments.partnerId)).where(and(isNotNull(partnerDocuments.expiresAt), lt(partnerDocuments.expiresAt, new Date(now.getTime() + WATCH.documentDays * 24 * HOUR)), eq(partners.status, "active"), eq(partners.demo, false)));
  for (const d of docs) items.push({ key: `doc:${d.id}`, kind: "document", text: `${d.name}: ${d.kind} ${d.exp! < now ? "expired" : "expires"} ${d.exp!.toISOString().slice(0, 10)}. To do: ask the partner for a new one`, link: "/cockpit/partners" });

  // 7. The system itself: events that failed every retry never reached Telegram or n8n.
  const dead = await db.select({ id: events.id, type: events.type, err: events.lastError }).from(events).where(and(isNull(events.dispatchedAt), gte(events.attempts, MAX_ATTEMPTS)));
  for (const e of dead) items.push({ key: `dead:${e.id}`, kind: "system", text: `A system message (${e.type} #${e.id}) failed ${MAX_ATTEMPTS}×: ${String(e.err ?? "").slice(0, 80)}. To do: forward this to Claude to fix`, link: "/cockpit" });

  // 8. Free limits: database size, AI quota failures, sites waiting for research (usage-watch.ts).
  items.push(...(await usageWatch(db, now)));

  // 9. AI quality: the last golden-case run scored low (a model or prompt change broke answers).
  const ev = await lastEvals(db);
  if (ev && ev.low.length) items.push({ key: `evals:${ev.at.toISOString().slice(0, 10)}`, kind: "system", text: `Agent quality check under ${Math.round(EVAL_MIN * 100)}% in ${ev.low.join(", ")} (overall ${Math.round(ev.score * 100)}%). To do: forward this to Claude to fix the prompt or the rules`, link: "/cockpit/systems" });
  if (ev && now.getTime() - ev.at.getTime() > 9 * 24 * HOUR) items.push({ key: `evals_stale:${now.toISOString().slice(0, 10)}`, kind: "system", text: "The weekly agent quality check has not run for over 9 days. To do: press Run now on agents.evals in Cockpit › Agents", link: "/cockpit/agents#jobs" });

  // 10. Persona Marketplace: the gate to make it a main menu item and start building the exchange is reached.
  const net = await networkBoard(db);
  if (net.gate.reached) items.push({ key: `network_gate:${now.toISOString().slice(0, 7)}`, kind: "decision", text: `Persona Marketplace gate reached: ${net.paying} paying customers and ${net.waitlist} companies on the waiting list. To do: decide whether it becomes a main menu item and the exchange is built`, link: "/cockpit/systems" });

  // 11. Persona Marketplace: listings waiting for your OK, requests nobody passed on.
  const mk = await marketplaceStuck(db, now);
  for (const l of mk.listings) items.push({ key: `mk_listing:${l.id}`, kind: "approval", text: `${l.name} waits over ${MARKETPLACE_WATCH.listingHours}h to be listed in the Persona Marketplace. To do: publish or hide it`, link: "/cockpit/marketplace" });
  for (const r of mk.requests) items.push({ key: `mk_request:${r.id}`, kind: "request", text: `A Persona Marketplace request is ${age(now, r.at)}h old and not passed on (promise: 1 working day). To do: email it to the company`, link: "/cockpit/marketplace" });

  // Trust hub: uploads read within a working day; documents about to run out (the badge drops without a new one)
  for (const r of await staleReviews(db, now)) items.push({ key: `trust_review:${r.id}`, kind: "request", text: `${r.org ?? r.partner} sent a ${r.kind} document ${age(now, r.at)}h ago for the verified badge (promise: 1 working day). To do: read it and accept or reject in Cockpit › Trust hub`, link: "/cockpit/trust" });
  for (const d of await expiringDocuments(db, now)) items.push({ key: `trust_expiring:${d.id}`, kind: "supply", text: `${d.who}'s ${d.kind} document runs out on ${d.expiresAt.toISOString().slice(0, 10)} and no new one was sent; their badge drops then. To do: ask them to upload the new one (their trust page shows the warning too)`, link: "/cockpit/trust" });
  // 12. Supplier packages: a white-label draft waits for our check longer than the promise (1 working day).
  for (const w of await whiteLabelStuck(db, now)) items.push({ key: `wl_review:${w.id}`, kind: "approval", text: `The supplier package "${w.title}" waits ${age(now, w.at)}h for our check (promise: 1 working day). To do: publish or reject it`, link: "/cockpit/supplier-packages" });
  // 12b. Buyer finder: a kept buyer waits for our OK; a company sits on approved messages or new suggestions.
  for (const b of await buyersAwaitingApproval(db, now)) items.push({ key: `buyer_approve:${b.id}`, kind: "approval", text: `${b.org} kept the buyer "${b.name}" ${b.at ? age(now, b.at) : "?"}h ago and waits for our OK of the first message (promise: 1 working day). To do: approve or return it in Cockpit › Buyer finder`, link: "/cockpit/buyers" });
  const stalled = await buyersStalled(db, now);
  for (const u of stalled.unsent) items.push({ key: `buyer_unsent:${u.orgId}:${now.toISOString().slice(0, 10)}`, kind: "request", text: `${u.org} has ${u.n} approved first message(s) to buyers not sent for over 5 days. To do: write to them in their chat (or offer that our team sends them)`, link: "/cockpit/buyers" });
  for (const u of stalled.unreviewed) items.push({ key: `buyer_unreviewed:${u.orgId}:${now.toISOString().slice(0, 10)}`, kind: "churn", text: `${u.org} has not looked at ${u.n} buyers we found for over a week. To do: ask them in their chat which ones fit, or tune their buyer profile`, link: "/cockpit/buyers" });
  // 13. Backups: once the nightly backup reports, a failed restore test or a missing night is flagged.
  const backup = await backupProblem(db, now);
  if (backup) items.push({ key: `backup:${now.toISOString().slice(0, 10)}`, kind: "backup", text: `${backup}. To do: open the "Backup + restore test" run in GitHub Actions and forward the error to Claude`, link: "/cockpit/systems" });

  // One digest of new items; an item already flagged in the last day is not repeated.
  const recent = await db.select({ payload: events.payload }).from(events).where(and(eq(events.type, "ops.flagged"), gte(events.createdAt, before(WATCH.repeatHours))));
  const seen = new Set(recent.flatMap((r) => ((r.payload.items as OpsItem[] | undefined) ?? []).map((i) => i.key)));
  const fresh = items.filter((i) => !seen.has(i.key));
  if (fresh.length) {
    await db.transaction((tx) => emit(tx, actor, "ops.flagged", { type: "ops", id: now.toISOString() }, { items: fresh, counts: countBy(items) }));
  }
  return { reoffered, open: items.length, flagged: fresh.length, counts: countBy(items), items };
}

const countBy = (items: OpsItem[]) => items.reduce<Record<string, number>>((m, i) => ((m[i.kind] = (m[i.kind] ?? 0) + 1), m), {});

