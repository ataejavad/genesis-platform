import { waitingOnCustomer } from "./aftercare";
import { unseenInbound } from "./workspace";
import { and, count, eq, gt, inArray, isNull, lt, notInArray, or, sql } from "drizzle-orm";
import type { Db } from "@/db";
import { realJob, realOrg, realOrder, realPartner, realProject } from "./demo";
import { buyerLeads, missions, roomMessages, rooms, sourcingLeads, trustChecks, whiteLabelItems } from "@/db/schema";
import { approvals, complaints, contracts, customerRequests, deliveries, experiments, mediaPosts, orders, radarItems, partnerDocuments, partnerMessages, partners, payouts, projectInputs, subscriptions, supplyGaps, touches } from "@/db/schema";

/*
 * One "Needs you" inbox (step 10): everything that waits for Javad, from every module, with where to act.
 * Order = what costs money or customers first. The same counts feed the menu badges.
 */

export type Need = { id: string; label: string; n: number; link: string; why: string };

export async function needsYou(db: Db, now = new Date()): Promise<Need[]> {
  const c = async (q: Promise<{ n: number }[]>) => Number((await q)[0]?.n ?? 0);
  const all: Need[] = [
    { id: "payouts", label: "Partner payouts due", n: await c(db.select({ n: count() }).from(payouts).where(and(eq(payouts.status, "due"), lt(payouts.dueAt, new Date(now.getTime() + 864e5)), realPartner(payouts.partnerId)))), link: "/cockpit/finance", why: "fast pay is our promise to partners" },
    { id: "orders", label: "New orders to start (Send contract)", n: await c(db.select({ n: count() }).from(orders).where(and(eq(orders.status, "new"), eq(orders.demo, false), realOrg(orders.orgId)))), link: "/cockpit/projects", why: "a customer waits; target within a day" },
    { id: "complaints", label: "Complaints on your desk (founder step or overdue)", n: await c(db.select({ n: count() }).from(complaints).where(and(eq(complaints.status, "open"), or(eq(complaints.step, "founder"), lt(complaints.dueAt, now)), realOrg(complaints.orgId)))), link: "/cockpit/customers#complaints", why: "an unhappy customer is the fastest churn" },
    { id: "notices", label: "Customers who gave notice (call before it ends)", n: await c(db.select({ n: count() }).from(subscriptions).where(and(eq(subscriptions.status, "active"), gt(subscriptions.endsAt, now), realOrg(subscriptions.orgId)))), link: "/cockpit/customers#notices", why: "30 days to win them back" },
    { id: "quotes", label: "Prices promised within 24 hours", n: await c(db.select({ n: count() }).from(customerRequests).where(and(eq(customerRequests.status, "open"), inArray(customerRequests.kind, ["solution", "change"]), realOrg(customerRequests.orgId)))), link: "/cockpit/customers", why: "we promised a price within 24 hours" },
    { id: "requests", label: "Customer requests to answer", n: await c(db.select({ n: count() }).from(customerRequests).where(and(eq(customerRequests.status, "open"), notInArray(customerRequests.kind, ["solution", "change"]), realOrg(customerRequests.orgId)))), link: "/cockpit/customers", why: "answer within a working day" },
    { id: "waiting_customer", label: "Projects waiting 3+ days on the customer's material (reminders sent: call them)", n: (await waitingOnCustomer(db, now)).filter((w) => w.days >= 3 && !w.demo).length, link: "/cockpit/projects", why: "the work is on hold until the material arrives" },
    { id: "qa", label: "Deliveries to review", n: await c(db.select({ n: count() }).from(deliveries).where(and(eq(deliveries.status, "submitted"), realPartner(deliveries.partnerId), realJob(deliveries.jobId)))), link: "/cockpit/qa", why: "the partner waits for money, the customer for the result" },
    { id: "packages", label: "Supplier packages to check before they are listed (white-label)", n: await c(db.select({ n: count() }).from(whiteLabelItems).where(and(eq(whiteLabelItems.status, "draft"), realPartner(whiteLabelItems.partnerId)))), link: "/cockpit/supplier-packages", why: "the supplier waits; promise: 1 working day" },
    { id: "buyers", label: "First messages to buyers a company kept (approve before they send)", n: await c(db.select({ n: count() }).from(buyerLeads).where(and(eq(buyerLeads.status, "kept"), realOrg(buyerLeads.orgId)))), link: "/cockpit/buyers", why: "the company waits; promise: 1 working day" },
    { id: "files", label: "Files customers and partners sent in the chat", n: (await unseenInbound(db, now)).length, link: "/cockpit/files", why: "they wait for an answer within a working day" },
    { id: "inputs", label: "Customer files to check before partners see them", n: await c(db.select({ n: count() }).from(projectInputs).where(and(eq(projectInputs.status, "check"), realOrg(projectInputs.orgId), realProject(projectInputs.projectId)))), link: "/cockpit/projects", why: "partners are blocked until then" },
    { id: "content", label: "Website drafts to approve", n: await c(db.select({ n: count() }).from(approvals).where(eq(approvals.status, "pending"))), link: "/cockpit/approvals#content", why: "new pages and changed facts need you; news and translations publish by themselves" },
    { id: "spot", label: "Spot checks: pages that published by themselves (look, or undo)", n: await c(db.select({ n: count() }).from(approvals).where(and(eq(approvals.spotCheck, true), isNull(approvals.checkedAt), eq(approvals.status, "approved")))), link: "/cockpit/approvals#auto", why: "a sample of the low-risk pages, so the rules stay right" },
    { id: "outreach", label: "Outreach messages to approve", n: await c(db.select({ n: count() }).from(touches).where(eq(touches.status, "draft"))), link: "/cockpit/outreach", why: "first message per company needs your OK" },
    { id: "radar", label: "New solutions from the radar to keep or dismiss", n: await c(db.select({ n: count() }).from(radarItems).where(eq(radarItems.status, "proposed"))), link: "/cockpit/radar", why: "kept solutions become LinkedIn posts, hub news and marketplace candidates" },
    { id: "media", label: "Media drafts to approve, posts to put on LinkedIn", n: await c(db.select({ n: count() }).from(mediaPosts).where(inArray(mediaPosts.status, ["draft", "handed"]))), link: "/cockpit/media", why: "the newsletter and LinkedIn bring subscribers and check-ups" },
    { id: "experiments", label: "Finished tests to decide", n: await c(db.select({ n: count() }).from(experiments).where(eq(experiments.status, "ready"))), link: "/cockpit/experiments", why: "adopt the winner or keep the control" },
    { id: "applications", label: "Partner applications", n: await c(db.select({ n: count() }).from(partners).where(and(eq(partners.status, "applied"), eq(partners.demo, false)))), link: "/cockpit/partners", why: "decide within 3 days" },
    { id: "gaps", label: "Skills we lack (post the recruiting text, invite)", n: await c(db.select({ n: count() }).from(supplyGaps).where(and(eq(supplyGaps.status, "open"), isNull(supplyGaps.invitedAt)))), link: "/cockpit/partners#gaps", why: "work waits with nobody to do it" },
    { id: "trust", label: "Trust documents to read (register, insurance, DURC)", n: await c(db.select({ n: count() }).from(trustChecks).where(and(eq(trustChecks.status, "pending"), realOrg(trustChecks.orgId), realPartner(trustChecks.partnerId)))), link: "/cockpit/trust", why: "the verified badge waits for it; promised within a working day" },
    { id: "documents", label: "Partner documents to check", n: await c(db.select({ n: count() }).from(partnerDocuments).where(and(eq(partnerDocuments.status, "pending"), realPartner(partnerDocuments.partnerId)))), link: "/cockpit/partners", why: "a missing DPA blocks personal-data jobs" },
    { id: "rooms", label: "Room messages and files held by the filter, missions without suppliers", n: (await c(db.select({ n: count() }).from(roomMessages).innerJoin(rooms, eq(rooms.id, roomMessages.roomId)).where(and(eq(roomMessages.status, "held"), realOrg(rooms.orgId))))) + (await c(db.select({ n: count() }).from(missions).where(and(eq(missions.status, "submitted"), realOrg(missions.orgId))))), link: "/cockpit/rooms", why: "held messages and files: decide within 4 working hours; orders placed in a room wait in Orders for the contract" },
    { id: "sourcing", label: "Outside suppliers found for missions: approve or dismiss the first message, make the approved calls", n: await c(db.select({ n: count() }).from(sourcingLeads).where(and(inArray(sourcingLeads.status, ["proposed", "approved"]), realOrg(sourcingLeads.orgId)))), link: "/cockpit/rooms", why: "a customer's mission waits for a supplier; decide within a working day" },
    { id: "moderation", label: "Masked or review-request messages", n: await c(db.select({ n: count() }).from(partnerMessages).where(and(eq(partnerMessages.author, "partner"), or(eq(partnerMessages.flagged, true), eq(partnerMessages.reviewRequest, true)), isNull(partnerMessages.readAt)))), link: "/cockpit/moderation", why: "bypass risk or a person asked for a human" },
    { id: "contracts", label: "Contracts unsigned > 3 days", n: await c(db.select({ n: count() }).from(contracts).where(and(eq(contracts.status, "sent"), lt(contracts.createdAt, new Date(now.getTime() - 3 * 864e5)), realOrg(contracts.orgId), realPartner(contracts.partnerId), realOrder(contracts.orderId)))), link: "/cockpit/contracts", why: "nothing starts until it is signed: call them" },
  ];
  return all.filter((x) => x.n > 0);
}
