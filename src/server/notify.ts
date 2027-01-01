import { createHash, createHmac, randomBytes } from "node:crypto";
import { requestTick } from "./tick-soon";
import { hashPassword } from "better-auth/crypto";
import { and, asc, eq, isNotNull, isNull, lt, sql } from "drizzle-orm";
import { buySellWhat } from "@/config/buy-sell-copy";
import { networkCopy } from "@/config/network-copy";
import { NETWORK_HOOK } from "./persona-network";
import { CUSTOM_HOOK } from "@/lib/custom-fit";
import { CODE_WHAT, EXPIRED_WHAT, MONTHLY_NEXT, NEEDS_COPY, NEXT_NONE, ORDER_NEXT, PER_MONTH, REFUND_LINE, REPLY_HINT, render, type Template } from "@/config/notify-copy";
import type { Db, DbOrTx } from "@/db";
import { rooms, trustProfiles, accessGrants, platforms, exchangePosts } from "@/db/schema";
import { trustCopy } from "@/config/trust-copy";
import { emailCopyFor } from "@/config/email-copy";
import { shouldNotify } from "./rooms";
import { isGuest, roomLink as guestRoomLink } from "./guests";
import { replyAddress } from "./inbound-email";
import { inputText, ROOM_PACKAGE } from "@/config/delivery-seeds";
import { satisfactionToken } from "./aftercare";
import { projectNeeds } from "./projects";
import { account, companyProfile, contacts, contracts, orders, projects, servicePackages, customRequests, deliveries, investorInterests, events, inviteTokens, invoices, jobs, leads, meetings, memberships, notifications, organizations, partners, payouts, prospects, user } from "@/db/schema";
import type { Actor } from "./actor";
import { bookingUrl, slotLabel } from "./booking";
import { listText, type PreviewBuyer } from "./buyer-preview";
import { heroCopy } from "@/config/hero-copy";
import { BUYER_PREVIEW } from "@/config/buyer-preview";
import { AppError } from "./errors";
import { audit, emit } from "./events";
import type { Mailer } from "./mailer";
import { hasSavedCard, offerFor, onlineState, payLink } from "./payments";

/*
 * One notification layer for everyone outside (step 8, doc 15; process map "notify.layer"):
 * event → recipient → template in their language → queued message → sent by the worker through the mailer.
 * Without a mailer key the messages stay queued and Javad sees them in Cockpit › Outbox (nothing is lost).
 * Transactional messages always go; marketing only with confirmed consent and a one-click unsubscribe.
 */

type Event = typeof events.$inferSelect;
const appUrl = () => (process.env.APP_URL ?? process.env.BETTER_AUTH_URL ?? "http://localhost:3000").replace(/\/$/, "");
const secret = () => process.env.BETTER_AUTH_SECRET ?? "dev-secret";

export const money = (n: number, lang = "en") => new Intl.NumberFormat({ it: "it-IT", de: "de-DE", fa: "fa-IR" }[lang.slice(0, 2)] ?? "en-GB", { style: "currency", currency: "EUR" }).format(n);
const day = (d: Date, lang = "en") => new Intl.DateTimeFormat({ it: "it-IT", de: "de-DE", fa: "fa-IR" }[lang.slice(0, 2)] ?? "en-GB", { dateStyle: "medium" }).format(d);

export async function ourName(db: DbOrTx) {
  const [c] = await db.select({ name: companyProfile.legalName }).from(companyProfile).where(eq(companyProfile.id, "main"));
  return c?.name || process.env.SITE_NAME || "Legend Partner";
}

type Recipient = { audience: "customer" | "partner" | "lead"; email: string; locale: string; name: string; orgId?: string | null; partnerId?: string | null };

/** Queues one message (in the caller's transaction when given one). One per event, template and address. */
export async function queue(db: DbOrTx, to: Recipient, template: Template, vars: Record<string, string | number | null | undefined>, eventId?: number, kind: "transactional" | "marketing" = "transactional", unsubscribeUrl?: string, replyTo?: string | null) {
  const { subject, body } = render(template, to.locale, { company: await ourName(db), name: to.name, ...vars });
  await db
    .insert(notifications)
    .values({ audience: to.audience, orgId: to.orgId ?? null, partnerId: to.partnerId ?? null, email: to.email, locale: to.locale.slice(0, 2), template, subject, body, kind, eventId: eventId ?? null, unsubscribeUrl: unsubscribeUrl ?? null, replyTo: replyTo ?? null })
    .onConflictDoNothing();
  // hosts without an always-on worker send it right after this request (src/server/tick-soon.ts)
  requestTick();
}

/** The people of a customer who get its messages (owners first). */
export async function customerPeople(db: DbOrTx, orgId: string) {
  const [org] = await db.select().from(organizations).where(eq(organizations.id, orgId));
  if (!org) return [];
  const people = await db.select({ id: user.id, name: user.name, email: user.email, role: memberships.role }).from(memberships).innerJoin(user, eq(user.id, memberships.userId)).where(eq(memberships.orgId, orgId));
  return people
    .filter((p) => !p.email.endsWith("@invalid"))
    .sort((a, b) => (a.role === "owner" ? -1 : 0) - (b.role === "owner" ? -1 : 0))
    .slice(0, 3)
    .map((p) => ({ audience: "customer" as const, email: p.email, locale: org.locale ?? "en", name: p.name, orgId, userId: p.id }));
}

async function partnerPerson(db: DbOrTx, partnerId: string) {
  const [p] = await db.select().from(partners).where(eq(partners.id, partnerId));
  return p ? { audience: "partner" as const, email: p.email, locale: p.locale, name: p.name.split(" ")[0], partnerId, userId: p.userId } : null;
}

/** Who hears about a two-door post: the customer company's people, else the supplier. */
async function postPeople(db: DbOrTx, postId: string) {
  const [post] = await db.select({ orgId: exchangePosts.orgId, partnerId: exchangePosts.partnerId }).from(exchangePosts).where(eq(exchangePosts.id, postId));
  if (!post) return [];
  if (post.orgId) return customerPeople(db, post.orgId);
  const r = post.partnerId ? await partnerPerson(db, post.partnerId) : null;
  return r ? [r] : [];
}

/* ───────────── Invite links (set your password) ───────────── */

const sha = (s: string) => createHash("sha256").update(s).digest("hex");

export async function createInvite(db: DbOrTx, userId: string, now = new Date()) {
  const token = randomBytes(24).toString("base64url");
  await db.insert(inviteTokens).values({ userId, tokenHash: sha(token), expiresAt: new Date(now.getTime() + 7 * 864e5) });
  return `${appUrl()}/welcome?token=${token}`;
}

/** Sets the password of an invited person; returns where they go next. */
export async function redeemInvite(db: Db, token: string, password: string, now = new Date()) {
  if (password.length < 12) throw new AppError(400, "weak_password", "at least 12 characters");
  return db.transaction(async (tx) => {
    const [t] = await tx.select().from(inviteTokens).where(eq(inviteTokens.tokenHash, sha(token))).for("update");
    if (!t || t.usedAt || t.expiresAt < now) throw new AppError(400, "invalid_link", "this link has expired; ask us for a new one");
    const hash = await hashPassword(password);
    const [acc] = await tx.select().from(account).where(and(eq(account.userId, t.userId), eq(account.providerId, "credential")));
    if (acc) await tx.update(account).set({ password: hash }).where(eq(account.id, acc.id));
    else await tx.insert(account).values({ id: randomBytes(16).toString("hex"), accountId: t.userId, providerId: "credential", userId: t.userId, password: hash });
    await tx.update(inviteTokens).set({ usedAt: now }).where(eq(inviteTokens.id, t.id));
    const [u] = await tx.select().from(user).where(eq(user.id, t.userId));
    await audit(tx, { type: "user", id: t.userId }, "user.password_set", { type: "user", id: t.userId }, null, null);
    return { email: u.email, next: u.role === "partner" ? "/partner/login" : "/portal/login" };
  });
}

/* ───────────── Lead confirmation (double opt-in) ───────────── */

export const leadToken = (id: string) => createHmac("sha256", secret()).update(`lead:${id}`).digest("base64url").slice(0, 32);
export const leadConfirmUrl = (id: string) => `${appUrl()}/api/v1/leads/confirm?id=${id}&t=${leadToken(id)}`;
const unsubToken = (id: string) => createHmac("sha256", secret()).update(`unsub:${id}`).digest("base64url").slice(0, 32);
export const leadUnsubscribeUrl = (id: string) => `${appUrl()}/api/v1/leads/unsubscribe?id=${id}&t=${unsubToken(id)}`;

/* ───────────── Event → message ───────────── */

/** Called by the worker for every event: who outside must hear about it, and with which message. */
export async function notifyEvent(db: Db, e: Event) {
  const p = e.payload as Record<string, unknown>;
  const id = e.subjectId;
  switch (e.type) {
    case "customer.created": {
      // an order confirmation already carries the set-your-password link (order.created below)
      if (p.invite === false) return;
      for (const r of await customerPeople(db, id!)) await queue(db, r, "invite", { link: await createInvite(db, r.userId) }, e.id);
      return;
    }
    case "persona.started": {
      // someone signed up with an email that already has an account: the page answers the same as always (no account
      // discovery); only the owner of the address learns it, with the way to sign in (Javad 2027-01-01)
      if (p.outcome !== "existing_account" || !id) return;
      const [u] = await db.select({ email: user.email, name: user.name, role: user.role }).from(user).where(eq(user.id, id));
      if (!u) return;
      const partner = u.role === "partner";
      const locale = typeof p.locale === "string" ? p.locale : "en-gb";
      await queue(db, { audience: partner ? "partner" : "customer", email: u.email, locale, name: u.name }, "accountExists",
        { name: u.name, login: `${appUrl()}${partner ? "/partner/login" : "/portal/login"}`, reset: `${appUrl()}/login/forgot` }, e.id);
      return;
    }
    case "order.created": {
      // the buyer hears at once that the order arrived and what happens next; orders Javad types in himself do not
      if (!p.orgId || p.source === "crm" || p.source === "cockpit") return;
      const [o] = await db.select({ slug: orders.packageSlug, terms: orders.terms }).from(orders).where(eq(orders.id, id!));
      const [pkg] = o ? await db.select({ title: servicePackages.title, titles: servicePackages.titles, mode: servicePackages.contractMode }).from(servicePackages).where(eq(servicePackages.slug, o.slug)) : [];
      for (const r of await customerPeople(db, String(p.orgId))) {
        // a supplier's package or a room offer keeps the name on the order; a catalogue package in the reader's language
        const title = p.whiteLabel || o?.slug === ROOM_PACKAGE ? String(p.package ?? "") : (pkg?.titles?.[r.locale.slice(0, 2)] ?? pkg?.title ?? String(p.package ?? ""));
        const link = p.newAccount ? await createInvite(db, r.userId) : `${appUrl()}/portal/services`;
        // a direct-purchase package with terms accepted at checkout starts without a contract (contracts.ts#autoContract)
        const lang = r.locale.slice(0, 2);
        const direct = pkg?.mode === "direct" && o?.slug !== ROOM_PACKAGE && !!o?.terms;
        const next = (ORDER_NEXT[lang] ?? ORDER_NEXT.en)[direct ? "direct" : "contract"];
        await queue(db, r, p.newAccount ? "orderReceivedNew" : "orderReceived", { title, link, next }, e.id);
      }
      return;
    }
    case "project.created":
    case "project.inputs_waiting": {
      // paid order → project (whatever the payment way): start email with the due date and what we need; then reminders
      if (!p.orgId) return;
      const [pr] = await db.select().from(projects).where(eq(projects.id, id!));
      if (!pr || pr.status !== "running") return;
      const needs = await projectNeeds(db, pr.id);
      if (e.type === "project.inputs_waiting" && !needs.length) return;
      for (const r of await customerPeople(db, String(p.orgId))) {
        const lang = r.locale.slice(0, 2);
        const nc = NEEDS_COPY[lang] ?? NEEDS_COPY.en;
        const list = needs.map((l) => `• ${inputText(l, lang)}`).join("\n");
        const vars = { title: pr.title, code: pr.code, due: day(pr.dueAt, r.locale), link: `${appUrl()}/portal` };
        if (e.type === "project.created") await queue(db, r, "projectStarted", { ...vars, needs: needs.length ? `${nc.head}\n${list}` : nc.none }, e.id);
        else await queue(db, r, "inputsReminder", { ...vars, needs: list }, e.id);
      }
      return;
    }
    case "vault.access_revoked": {
      // the project ended: the access is wiped; the customer changes that password (removed by the customer: no email)
      if (p.reason === "customer") return;
      const [pr] = await db.select({ title: projects.title }).from(projects).where(eq(projects.id, String(p.projectId)));
      for (const r of await customerPeople(db, String(p.orgId))) await queue(db, r, "accessRevoked", { title: pr?.title ?? "", system: String(p.system ?? "") }, e.id);
      return;
    }
    case "satisfaction.asked": {
      const [sp] = await db.select({ title: servicePackages.title, titles: servicePackages.titles }).from(servicePackages).where(eq(servicePackages.slug, String(p.product ?? "")));
      const base = `${appUrl()}/feedback/${id}?t=${satisfactionToken(id!)}`;
      for (const r of await customerPeople(db, String(p.orgId))) {
        const product = sp?.titles?.[r.locale.slice(0, 2)] ?? sp?.title ?? String(p.product ?? "");
        await queue(db, r, "satisfaction", { product, good: `${base}&s=good`, ok: `${base}&s=ok`, bad: `${base}&s=bad` }, e.id);
      }
      return;
    }
    case "contract.sent": {
      const [c] = await db.select().from(contracts).where(eq(contracts.id, id!));
      if (!c) return;
      if (c.kind === "customer" && c.orgId) {
        for (const r of await customerPeople(db, c.orgId)) await queue(db, r, "contract", { title: c.title, deposit: money(c.depositEur, r.locale), link: `${appUrl()}/portal/contract/${c.id}` }, e.id);
      } else if (c.partnerId) {
        const r = await partnerPerson(db, c.partnerId);
        if (r) await queue(db, r, "partnerContract", { link: `${appUrl()}/partner/contract/${c.id}`, invite: r.userId ? await createInvite(db, r.userId) : `${appUrl()}/partner/login` }, e.id);
      }
      return;
    }
    case "invoice.requested":
    case "invoice.reminded":
    case "invoice.issued": {
      const [inv] = await db.select().from(invoices).where(eq(invoices.id, id!));
      if (!inv) return;
      const [co] = await db.select().from(companyProfile).where(eq(companyProfile.id, "main"));
      // online payment on and within the limit: the request email leads with the pay link (bank details stay below it).
      // Requests and reminders always link to the signed pay page of THIS request (no sign-in needed; bank details + QR
      // when online payment is off), never to the portal, which asks a customer who is not signed in to log in first.
      const offer = offerFor(await onlineState(db), inv);
      const template: Template = e.type === "invoice.requested" ? (offer.link ? "invoiceOnline" : "invoice") : e.type === "invoice.issued" ? "issued" : (`reminder${Math.min(4, Math.max(1, Number(p.level ?? 1)))}` as Template);
      // a request that a saved card is about to pay needs no email; a failed charge sends its own
      if (e.type === "invoice.requested" && offer.link && (inv.kind === "subscription" || inv.kind === "milestone") && (await hasSavedCard(db, inv.orgId))) return;
      for (const r of await customerPeople(db, inv.orgId))
        await queue(db, r, template, { title: inv.title, amount: money(inv.totalEur, r.locale), due: day(inv.dueAt, r.locale), reference: inv.reference, number: inv.number, holder: co?.legalName ?? (await ourName(db)), iban: co?.iban ?? "—", link: e.type === "invoice.issued" ? `${appUrl()}/portal/billing` : payLink(inv.id), pay: offer.link }, e.id);
      return;
    }
    case "invoice.charge_failed":
    case "invoice.paid": {
      const [inv] = await db.select().from(invoices).where(eq(invoices.id, id!));
      if (!inv) return;
      const [co] = await db.select().from(companyProfile).where(eq(companyProfile.id, "main"));
      // a bank transfer or a registered business (legal invoice email follows) needs no extra receipt
      // a paid deposit starts the project: its "project started" email already says payment received
      if (e.type === "invoice.paid" && (inv.paidVia === "bank_transfer" || !inv.paidVia || co?.registered || inv.kind === "deposit")) return;
      for (const r of await customerPeople(db, inv.orgId))
        await queue(db, r, e.type === "invoice.paid" ? "paymentReceived" : "chargeFailed", { title: inv.title, amount: money(inv.totalEur, r.locale), reference: inv.reference, holder: co?.legalName ?? (await ourName(db)), iban: co?.iban ?? "—", pay: payLink(inv.id), link: `${appUrl()}/portal/billing` }, e.id);
      return;
    }
    case "customer_approval.requested":
    case "milestone.reminded": {
      const orgId = (p.orgId as string | undefined) ?? null;
      const target = orgId ?? (e.type === "milestone.reminded" ? ((await db.execute(sql`select org_id from milestones where id = ${id}`)) as unknown as { org_id: string | null }[])[0]?.org_id : null);
      if (!target) return;
      for (const r of await customerPeople(db, target)) await queue(db, r, e.type === "milestone.reminded" ? "approvalReminder" : "approval", { title: String(p.title ?? ""), hours: Number(p.waitingHours ?? 24), auto: p.autoOn ? day(new Date(String(p.autoOn)), r.locale) : "", link: `${appUrl()}/portal` }, e.id);
      return;
    }
    case "milestone.late": {
      if (!p.orgId) return;
      for (const r of await customerPeople(db, String(p.orgId))) await queue(db, r, "milestoneLate", { title: String(p.title ?? ""), was: day(new Date(String(p.was)), r.locale), due: day(new Date(String(p.due)), r.locale), link: `${appUrl()}/portal` }, e.id);
      return;
    }
    case "milestone.auto_accepted": {
      if (!p.orgId) return;
      for (const r of await customerPeople(db, String(p.orgId))) await queue(db, r, "autoAccepted", { title: String(p.title ?? ""), link: `${appUrl()}/portal` }, e.id);
      return;
    }
    /* order loop (2026-12-26): progress, the team asked for an update, more time to check, project complete, rating */
    case "project.progress": {
      if (!p.orgId) return;
      for (const r of await customerPeople(db, String(p.orgId))) {
        const next = (NEXT_NONE[r.locale.slice(0, 2)] ?? NEXT_NONE.en);
        await queue(db, r, "progressUpdate", { title: String(p.title ?? ""), done: Number(p.done ?? 0), total: Number(p.total ?? 0), next: p.next ? String(p.next) : next, due: day(new Date(String(p.due)), r.locale), link: `${appUrl()}/portal/services` }, e.id);
      }
      return;
    }
    case "project.update_asked": {
      const roomIds = (p.rooms as string[] | undefined) ?? [];
      const partnerIds = (p.partners as (string | null)[] | undefined) ?? [];
      for (const [i, pid] of partnerIds.entries()) {
        if (!pid) continue;
        const r = await partnerPerson(db, pid);
        if (r) await queue(db, r, "updateAsked", { title: String(p.title ?? ""), link: `${appUrl()}/partner/rooms/${roomIds[i]}` }, e.id);
      }
      return;
    }
    // order loop C (2026-12-26): a buying agent asked for an order; a person of the company confirms it
    case "agent.order_requested": {
      if (!p.orgId) return;
      for (const r of await customerPeople(db, String(p.orgId))) {
        const monthly = Number(p.monthlyEur ?? 0) > 0 ? (PER_MONTH[r.locale.slice(0, 2)] ?? PER_MONTH.en).replace("{amount}", money(Number(p.monthlyEur), r.locale)) : "";
        await queue(db, r, "agentOrderConfirm", { title: String(p.package ?? ""), key: String(p.key ?? "").replace(/^buy:/, ""), setup: money(Number(p.setupEur ?? 0), r.locale), monthly, note: p.note ? `\n\n“${String(p.note).slice(0, 300)}”` : "", link: `${appUrl()}/portal/services#agent-orders` }, e.id);
      }
      return;
    }
    // order loop B (2026-12-26): unsigned contract, orders that closed, cancellations and the answer to a cancel request
    case "order.contract_reminded": {
      if (!p.orgId) return;
      const [c] = await db.select({ title: contracts.title }).from(contracts).where(eq(contracts.id, String(p.contractId)));
      for (const r of await customerPeople(db, String(p.orgId))) await queue(db, r, "contractReminder", { title: c?.title ?? "", date: day(new Date(String(p.closesOn)), r.locale), link: `${appUrl()}/portal/contract/${p.contractId}` }, e.id);
      return;
    }
    case "order.expired":
    case "order.cancelled": {
      if (!p.orgId) return;
      for (const r of await customerPeople(db, String(p.orgId))) {
        const l = r.locale.slice(0, 2);
        if (e.type === "order.expired") await queue(db, r, "orderExpired", { title: String(p.title ?? ""), what: (EXPIRED_WHAT[l] ?? EXPIRED_WHAT.en)[p.why === "contract" ? "contract" : "payment"], link: `${appUrl()}/market` }, e.id);
        else await queue(db, r, "orderCancelled", { title: String(p.title ?? ""), refund: "" }, e.id);
      }
      return;
    }
    case "project.cancelled": {
      const refund = Number(p.refundEur ?? 0);
      if (p.orgId) {
        for (const r of await customerPeople(db, String(p.orgId))) {
          const lines = REFUND_LINE[r.locale.slice(0, 2)] ?? REFUND_LINE.en;
          const line = refund <= 0 ? lines.none : (Number(p.bankEur ?? 0) > 0 ? lines.bank : lines.online).replace("{amount}", money(refund, r.locale));
          await queue(db, r, "orderCancelled", { title: String(p.title ?? ""), refund: line }, e.id);
        }
      }
      for (const pid of (p.partners as string[] | undefined) ?? []) {
        const r = await partnerPerson(db, pid);
        if (r) await queue(db, r, "jobCancelled", { title: String(p.code ?? ""), link: `${appUrl()}/partner/work` }, e.id);
      }
      return;
    }
    case "order.cancel_requested":
    case "order.cancel_declined": {
      if (!p.orgId) return;
      for (const r of await customerPeople(db, String(p.orgId))) {
        if (e.type === "order.cancel_requested") await queue(db, r, "cancelRequested", { title: String(p.title ?? ""), link: `${appUrl()}/portal/services` }, e.id);
        else await queue(db, r, "cancelDeclined", { title: String(p.title ?? ""), note: p.note ? `\n\n${String(p.note)}` : "", link: `${appUrl()}/portal/services` }, e.id);
      }
      return;
    }
    case "milestone.review_extended": {
      if (!p.orgId) return;
      for (const r of await customerPeople(db, String(p.orgId))) await queue(db, r, "reviewExtended", { title: String(p.title ?? ""), auto: day(new Date(String(p.autoOn)), r.locale), link: `${appUrl()}/portal/services` }, e.id);
      return;
    }
    case "project.closed": {
      const [pr] = await db.select({ orgId: projects.orgId, title: projects.title, monthlyEur: projects.monthlyEur }).from(projects).where(eq(projects.id, id!));
      if (!pr?.orgId) return;
      for (const r of await customerPeople(db, pr.orgId)) {
        const next = pr.monthlyEur > 0 ? (MONTHLY_NEXT[r.locale.slice(0, 2)] ?? MONTHLY_NEXT.en) : "";
        await queue(db, r, "projectDone", { title: pr.title, link: `${appUrl()}/portal/services#rate-${id}`, next }, e.id);
      }
      return;
    }
    case "project.rating_reminded": {
      if (!p.orgId) return;
      for (const r of await customerPeople(db, String(p.orgId))) await queue(db, r, "ratingReminder", { title: String(p.title ?? ""), link: `${appUrl()}/portal/services#rate-${id}` }, e.id);
      return;
    }
    case "service.checked": {
      const [y, m] = String(p.period).split("-").map(Number);
      for (const r of await customerPeople(db, String(p.orgId))) {
        const month = new Intl.DateTimeFormat({ it: "it-IT", de: "de-DE", fa: "fa-IR" }[r.locale.slice(0, 2)] ?? "en-GB", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(Date.UTC(y, m - 1, 15)));
        await queue(db, r, "serviceChecked", { product: String(p.product ?? ""), title: String(p.title ?? ""), month, link: `${appUrl()}/portal` }, e.id);
      }
      return;
    }
    case "subscription.cancelled": {
      for (const r of await customerPeople(db, String(p.orgId))) await queue(db, r, "cancelConfirm", { product: String(p.product ?? ""), ends: day(new Date(String(p.endsAt)), r.locale), link: `${appUrl()}/portal` }, e.id);
      return;
    }
    case "persona.renewal_due": {
      // a contract in the customer's company brain reaches its notice date (persona.ts#renewalAlerts)
      for (const r of await customerPeople(db, String(p.orgId))) {
        const amount = p.amountEur ? ` (${money(Number(p.amountEur), r.locale)})` : "";
        await queue(db, r, "renewalDue", { title: String(p.title ?? ""), date: day(new Date(String(p.dueAt)), r.locale), amount, link: `${appUrl()}/portal/company` }, e.id);
      }
      return;
    }
    case "job.rework": {
      // the partner who made it fixes it (included in the job): same message as changes asked on a delivery
      const r = await partnerPerson(db, String(p.partnerId));
      if (r) await queue(db, r, "changes", { title: String(p.title ?? ""), note: String(p.note ?? ""), link: `${appUrl()}/partner/work` }, e.id);
      return;
    }
    case "job.offered": {
      const r = await partnerPerson(db, String(p.partnerId));
      const [j] = await db.select({ pay: jobs.payEur }).from(jobs).where(eq(jobs.id, String(p.jobId)));
      if (r) await queue(db, r, "offer", { title: String(p.title ?? ""), pay: money(j?.pay ?? 0, r.locale), link: `${appUrl()}/partner/offers` }, e.id);
      return;
    }
    case "delivery.reviewed": {
      const r = await partnerPerson(db, String(p.partnerId));
      const [d] = await db.select({ review: deliveries.review, title: jobs.title }).from(deliveries).innerJoin(jobs, eq(jobs.id, deliveries.jobId)).where(eq(deliveries.id, id!));
      const [po] = await db.select({ dueAt: payouts.dueAt }).from(payouts).where(eq(payouts.jobId, String(p.jobId)));
      if (r && d) await queue(db, r, p.accepted ? "accepted" : "changes", { title: d.title, note: d.review ?? "", due: po ? day(po.dueAt, r.locale) : "", link: `${appUrl()}/partner/work` }, e.id);
      return;
    }
    case "payout.paid": {
      const r = await partnerPerson(db, String(p.partnerId));
      const [po] = await db.select({ title: jobs.title }).from(payouts).innerJoin(jobs, eq(jobs.id, payouts.jobId)).where(eq(payouts.id, id!));
      if (r) await queue(db, r, "payout", { amount: money(Number(p.amountEur ?? 0), r.locale), title: po?.title ?? "", link: `${appUrl()}/partner/earnings` }, e.id);
      return;
    }
    case "results.reported": {
      const [y, m] = String(p.month).split("-").map(Number);
      for (const r of await customerPeople(db, id!)) {
        const month = new Intl.DateTimeFormat({ it: "it-IT", de: "de-DE", fa: "fa-IR" }[r.locale.slice(0, 2)] ?? "en-GB", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(Date.UTC(y, m - 1, 15)));
        await queue(db, r, "monthlyReport", { month, eur: money(Number(p.eur ?? 0), r.locale), fee: money(Number(p.feeEur ?? 0), r.locale), total: money(Number(p.sinceStartEur ?? 0), r.locale), link: `${appUrl()}/portal` }, e.id);
      }
      return;
    }
    case "lead.reminder_due": {
      // marketing: only while consent stands (confirmed, not unsubscribed), always with a one-click unsubscribe
      const [l] = await db.select().from(leads).where(eq(leads.id, id!));
      if (!l?.confirmedAt || l.unsubscribedAt) return;
      const lang = l.locale.slice(0, 2);
      const t = (v: unknown) => (v && typeof v === "object" ? ((v as Record<string, string>)[lang] ?? (v as Record<string, string>).en ?? "") : String(v ?? ""));
      const unsub = leadUnsubscribeUrl(l.id);
      await queue(db, { audience: "lead", email: l.email, locale: l.locale, name: "" }, "deadlineReminder", { title: t(p.title), date: day(new Date(`${p.date}T12:00:00Z`), lang), days: Number(p.days ?? 30), what: t(p.what), offer: t(p.offer), link: `${appUrl()}/${lang}/hub/${l.industry}/${l.country.toLowerCase()}`, unsubscribe: unsub }, e.id, "marketing", unsub);
      return;
    }
    // "A dedicated solution for your company": receipt with our one-working-day promise, then our answer
    case "custom_request.created":
    case "custom_request.answered": {
      const [r] = await db.select().from(customRequests).where(eq(customRequests.id, id!));
      if (!r?.email) return;
      const to = { audience: "lead" as const, email: r.email, locale: r.locale, name: "" };
      const problem = r.problem.length > 600 ? `${r.problem.slice(0, 600)}…` : r.problem;
      if (e.type === "custom_request.created") await queue(db, to, "customReceived", { problem, due: day(r.dueAt, r.locale) }, e.id);
      else if (r.reply) await queue(db, to, "customReply", { problem, reply: r.reply }, e.id);
      return;
    }
    // Investors page: receipt with our two-working-day promise and the "no offer, no money" line (phase A)
    case "investor.interest": {
      const [r] = await db.select().from(investorInterests).where(eq(investorInterests.id, id!));
      if (!r?.email || r.demo) return;
      await queue(db, { audience: "lead", email: r.email, locale: r.locale, name: r.name ?? "" }, "investorReceived", { name: r.name ?? "", due: day(r.dueAt, r.locale) }, e.id);
      return;
    }
    // chat workspace: the team sent a file; the customer's people or the partner get the link to their chat
    // Missions and rooms: one email per quiet spell (not per message), and a supplier's invitation to a request.
    case "room.message": {
      const [room] = await db.select({ title: rooms.title, orgId: rooms.orgId }).from(rooms).where(eq(rooms.id, String(p.roomId)));
      if (!room) return;
      // a reply to the email lands in the room as that member (replies by email, src/server/inbound-email.ts)
      const hint = (to: { locale: string }, replyTo: string | null) => (replyTo ? (REPLY_HINT[to.locale.slice(0, 2)] ?? REPLY_HINT.en) : "");
      for (const m of await shouldNotify(db, String(id))) {
        const replyTo = replyAddress(m.id);
        if (m.side === "customer") for (const r of await customerPeople(db, room.orgId)) await queue(db, r, "roomMessage", { room: room.title, link: `${appUrl()}/portal/rooms/${p.roomId}`, reply: hint(r, replyTo) }, e.id, "transactional", undefined, replyTo);
        if (m.side === "partner" && m.partnerId) {
          const r = await partnerPerson(db, m.partnerId);
          // a guest has no login: the link opens the guest door of the room (email code when the browser is new)
          const link = (await isGuest(db, m.partnerId)) ? guestRoomLink(String(p.roomId)) : `${appUrl()}/partner/rooms/${p.roomId}`;
          if (r) await queue(db, r, "roomMessage", { room: room.title, link, reply: hint(r, replyTo) }, e.id, "transactional", undefined, replyTo);
        }
      }
      return;
    }
    // Trust hub: the other side signed the room NDA → one email to sign it too; a document check or a level change → the company
    case "room.nda_signed": {
      const [room] = await db.select({ title: rooms.title, orgId: rooms.orgId }).from(rooms).where(eq(rooms.id, String(p.roomId)));
      if (!room) return;
      if (p.side === "customer" && p.partnerId) {
        const r = await partnerPerson(db, String(p.partnerId));
        if (r) await queue(db, r, "roomNda", { room: room.title, link: `${appUrl()}/partner/rooms/${p.roomId}` }, e.id);
      } else if (p.side === "partner") for (const r of await customerPeople(db, room.orgId)) await queue(db, r, "roomNda", { room: room.title, link: `${appUrl()}/portal/rooms/${p.roomId}` }, e.id);
      return;
    }
    case "trust.document_reviewed":
    case "trust.level_changed": {
      // a level change is emailed only when the nightly job made it (a check ran out); after the company's own check it sees
      // the result on screen, after our review it gets the review's email
      if (e.type === "trust.level_changed" && e.actor !== "system:trust") return;
      const lang = (to: { locale: string }) => to.locale.slice(0, 2);
      const tc = trustCopy;
      const targets = p.orgId ? (await customerPeople(db, String(p.orgId))).map((r) => ({ r, link: `${appUrl()}/portal/trust` })) : p.partnerId ? [await partnerPerson(db, String(p.partnerId))].flatMap((r) => (r ? [{ r, link: `${appUrl()}/partner/trust` }] : [])) : [];
      const [prof] = await db.select({ level: trustProfiles.level }).from(trustProfiles).where(p.orgId ? eq(trustProfiles.orgId, String(p.orgId)) : eq(trustProfiles.partnerId, String(p.partnerId)));
      for (const { r, link } of targets) {
        const t = tc(lang(r));
        const result = e.type === "trust.level_changed" ? `${t.title}: ${t.levels[String(p.to)] ?? p.to}` : `${t.kinds[String(p.kind)] ?? p.kind}: ${t.states[p.ok ? "ok" : "failed"]}`;
        await queue(db, r, "trustResult", { result, note: p.note ? `\n\n${String(p.note).slice(0, 500)}` : "", level: t.levels[prof?.level ?? "none"], link }, e.id);
      }
      return;
    }
    // Two doors (2026-12-25): a match for each side, the connection, "still needed?", and the claim link
    case "exchange.intro_proposed": {
      for (const [postId, other] of [[String(p.needId), String(p.needTitle ?? "")], [String(p.offerId), String(p.offerTitle ?? "")]] as const) {
        for (const r of await postPeople(db, postId)) await queue(db, r, "exchangeMatch", { title: other, link: `${appUrl()}/${r.audience === "partner" ? "partner" : "portal"}/matches` }, e.id);
      }
      return;
    }
    case "exchange.connected": {
      for (const postId of [String(p.needId), String(p.offerId)]) {
        for (const r of await postPeople(db, postId)) {
          const base = r.audience === "partner" ? "partner" : "portal";
          await queue(db, r, "exchangeConnected", { title: String(postId === p.needId ? p.needTitle : p.offerTitle), link: p.roomId ? `${appUrl()}/${base}/rooms/${p.roomId}` : `${appUrl()}/${base}/matches` }, e.id);
        }
      }
      return;
    }
    // Marketplace (2026-12-25): the company's agent found listings or tenders that fit its mission
    case "market.agent_found": {
      if (p.demo) return;
      const people = p.orgId ? await customerPeople(db, String(p.orgId)) : p.partnerId ? [await partnerPerson(db, String(p.partnerId))].filter((r) => r !== null) : [];
      for (const r of people) await queue(db, r, "marketAgentFound", { n: Number(p.found ?? 0), agent: String(p.name ?? ""), link: `${appUrl()}/${r.audience === "partner" ? "partner" : "portal"}/agent` }, e.id);
      return;
    }
    case "exchange.post_expiring": {
      for (const r of await postPeople(db, id!)) await queue(db, r, "exchangeExpiring", { title: String(p.title ?? ""), link: `${appUrl()}/${r.audience === "partner" ? "partner" : "portal"}/matches` }, e.id);
      return;
    }
    case "exchange.posted": {
      if (p.outcome !== "existing_account" || !p.userId) return;
      const [u] = await db.select({ email: user.email, name: user.name }).from(user).where(eq(user.id, String(p.userId)));
      const [post] = await db.select({ lang: exchangePosts.lang }).from(exchangePosts).where(eq(exchangePosts.id, id!));
      if (u) await queue(db, { audience: "customer", email: u.email, locale: post?.lang ?? "en", name: u.name.split(" ")[0] }, "exchangeClaim", { title: String(p.title ?? ""), link: String(p.claim ?? `${appUrl()}/portal/matches`) }, e.id);
      return;
    }
    case "buyer.approved": {
      // buyer finder: our team approved a first message; the company sends it itself (customer people, or the supplier)
      const orgId = String(p.org ?? "");
      const [sup] = await db.select({ id: partners.id }).from(partners).where(eq(partners.orgId, orgId)).limit(1);
      const targets = sup ? [await partnerPerson(db, sup.id)].flatMap((r) => (r ? [{ r, link: `${appUrl()}/partner/buyers` }] : [])) : (await customerPeople(db, orgId)).map((r) => ({ r, link: `${appUrl()}/portal/buyers` }));
      for (const { r, link } of targets) await queue(db, r, "buyersReady", { buyer: String(p.buyer ?? ""), link }, e.id);
      return;
    }
    case "room.invited": {
      const r = await partnerPerson(db, String(p.partnerId));
      if (r) await queue(db, r, "roomInvite", { room: String(p.title ?? ""), link: `${appUrl()}/partner/rooms/${id}` }, e.id);
      return;
    }
    case "workspace.file_sent": {
      const note = p.note ? `\n\n${String(p.note).slice(0, 500)}` : "";
      if (p.partnerId) {
        const r = await partnerPerson(db, String(p.partnerId));
        if (r) await queue(db, r, "fileShared", { file: String(p.name ?? ""), note, link: `${appUrl()}/partner?ask=files` }, e.id);
      } else for (const r of await customerPeople(db, String(p.orgId))) await queue(db, r, "fileShared", { file: String(p.name ?? ""), note, link: `${appUrl()}/portal?ask=files` }, e.id);
      return;
    }
    case "access.first_view": {
      // a provider opened what the company shared with it for the first time: the company knows at once
      const [g] = await db.select({ name: platforms.name, expiresAt: accessGrants.expiresAt }).from(accessGrants).innerJoin(platforms, eq(platforms.id, accessGrants.platformId)).where(eq(accessGrants.id, id!));
      if (!g) return;
      for (const r of await customerPeople(db, String(p.orgId))) await queue(db, r, "accessOpened", { provider: g.name, date: day(g.expiresAt, r.locale), link: `${appUrl()}/portal/share` }, e.id);
      return;
    }
    case "app.live": {
      // only the first time an app goes live (a pause and back is not news); the email opens it in the portal
      if (!p.first) return;
      if (p.audience === "partner" && p.partnerId) {
        const r = await partnerPerson(db, String(p.partnerId));
        if (r) await queue(db, r, "appLive", { app: String(p.name ?? ""), link: `${appUrl()}/partner/apps/${id}` }, e.id);
      } else if (p.orgId) for (const r of await customerPeople(db, String(p.orgId))) await queue(db, r, "appLive", { app: String(p.name ?? ""), link: `${appUrl()}/portal/apps/${id}` }, e.id);
      return;
    }
    case "lead.captured": {
      const [l] = await db.select().from(leads).where(eq(leads.id, id!));
      // a dedicated-solution request gets its own transactional email (custom_request.created), no newsletter opt-in
      if (!l || l.confirmedAt || l.unsubscribedAt || l.hook === CUSTOM_HOOK) return;
      await queue(db, { audience: "lead", email: l.email, locale: l.locale, name: "" }, "leadConfirm", { what: buySellWhat(l.hook, l.locale) ?? (l.hook === NETWORK_HOOK ? networkCopy(l.locale).what : l.hook === BUYER_PREVIEW.hook ? heroCopy(l.locale).listWhat : l.hook), link: leadConfirmUrl(l.id) }, e.id);
      return;
    }
    // Hero buyer preview (process map buyer_preview.list): the list and a private booking link go out at once.
    case "buyer_preview.saved": {
      const [l] = await db.select().from(leads).where(eq(leads.id, String(p.leadId ?? id)));
      const [pr] = p.prospectId ? await db.select().from(prospects).where(eq(prospects.id, String(p.prospectId))) : [];
      if (!l || !pr || l.unsubscribedAt) return;
      const buyers = ((pr.signals as { buyerPreview?: { buyers?: PreviewBuyer[] } }).buyerPreview?.buyers ?? []);
      const list = buyers.length ? listText(buyers, l.locale) : heroCopy(l.locale).box.handList;
      await queue(db, { audience: "lead", email: l.email, locale: l.locale, name: "" }, "buyerList", { site: pr.website ?? pr.name, list, link: bookingUrl(l.locale, pr.id, "call-request") }, e.id);
      return;
    }
    // Speed to lead without waiting for Javad (process map checkup.call): the person gets a booking link at once.
    case "checkup.call_requested": {
      const [l] = p.leadId ? await db.select().from(leads).where(eq(leads.id, String(p.leadId))) : [];
      const [pr] = l ? await db.select({ id: prospects.id }).from(prospects).where(eq(prospects.key, `lead:${l.id}`)) : [];
      if (!l || !pr) return;
      await queue(db, { audience: "lead", email: l.email, locale: l.locale, name: "" }, "callBooking", { link: bookingUrl(l.locale, pr.id, "call-request") }, e.id);
      return;
    }
    case "meeting.booked": {
      const [m] = await db.select().from(meetings).where(eq(meetings.id, id!));
      const [c] = m ? await db.select({ email: contacts.email }).from(contacts).where(and(eq(contacts.prospectId, m.prospectId), isNotNull(contacts.email))).limit(1) : [];
      if (!m || !c?.email) return;
      await queue(db, { audience: "lead", email: c.email, locale: m.locale, name: "" }, "meetingBooked", { when: slotLabel(m.startsAt, m.locale.slice(0, 2)), minutes: m.minutes }, e.id);
      return;
    }
  }
}

/** The signing code goes only by email (never in an event, which n8n also receives). */
export async function queueCode(db: DbOrTx, to: { email: string; locale: string; name: string; orgId?: string | null; partnerId?: string | null; audience: "customer" | "partner" }, code: string, step: "sign" | "clauses") {
  const what = (CODE_WHAT[to.locale.slice(0, 2)] ?? CODE_WHAT.en)[step];
  const { subject, body } = render("code", to.locale, { company: await ourName(db), code, what, name: to.name });
  await db.insert(notifications).values({ audience: to.audience, orgId: to.orgId ?? null, partnerId: to.partnerId ?? null, email: to.email, locale: to.locale.slice(0, 2), template: "code", subject, body });
}

/* ───────────── Sending (worker) ───────────── */

export async function sendQueued(db: Db, mailer: Mailer, limit = 20, now = new Date()) {
  const due = await db.select().from(notifications).where(and(eq(notifications.status, "queued"), lt(notifications.attempts, 5))).orderBy(asc(notifications.createdAt)).limit(limit);
  // our legal details + contact address for the footer of the branded frame (src/server/email-layout.ts)
  const [co] = due.length ? await db.select().from(companyProfile).where(eq(companyProfile.id, "main")) : [];
  const legal = (lang: string) => (co?.legalName ? [co.legalName, co.address, co.vatId ? `${emailCopyFor(lang).vat} ${co.vatId}` : null].filter(Boolean).join(" · ") : undefined);
  for (const n of due) {
    try {
      await mailer.send({ to: n.email, subject: n.subject, text: n.body, unsubscribeUrl: n.unsubscribeUrl ?? undefined, replyTo: n.replyTo ?? undefined, locale: n.locale, audience: n.audience, legal: legal(n.locale), helpEmail: co?.email ?? undefined });
      await db.update(notifications).set({ status: "sent", sentAt: now, attempts: n.attempts + 1, error: null }).where(eq(notifications.id, n.id));
    } catch (err) {
      const failed = n.attempts + 1 >= 5;
      await db.update(notifications).set({ attempts: n.attempts + 1, error: err instanceof Error ? err.message.slice(0, 500) : "failed", status: failed ? "failed" : "queued" }).where(eq(notifications.id, n.id));
    }
  }
  return due.length;
}

export async function outbox(db: Db, limit = 100) {
  return db.select().from(notifications).orderBy(sql`${notifications.createdAt} desc`).limit(limit);
}

/** The unsubscribe link in every marketing email (and the mail client's one-click button). */
export async function unsubscribeLeadLink(db: Db, id: string, token: string, now = new Date()) {
  if (token !== unsubToken(id)) throw new AppError(400, "invalid_link", "invalid link");
  return db.transaction(async (tx) => {
    const [l] = await tx.update(leads).set({ unsubscribedAt: now }).where(and(eq(leads.id, id), isNull(leads.unsubscribedAt))).returning();
    if (l) await audit(tx, { type: "system", id: "unsubscribe" }, "lead.unsubscribed", { type: "lead", id }, null, { at: now.toISOString() });
    return l ?? (await tx.select().from(leads).where(eq(leads.id, id)))[0];
  });
}

/** Lead clicked the confirmation link: consent confirmed (double opt-in), and the lead joins the CRM. */
export async function confirmLead(db: Db, id: string, token: string, now = new Date()) {
  if (token !== leadToken(id)) throw new AppError(400, "invalid_link", "invalid link");
  return db.transaction(async (tx) => {
    const [l] = await tx.update(leads).set({ confirmedAt: now }).where(and(eq(leads.id, id), isNull(leads.confirmedAt))).returning();
    const actor: Actor = { type: "system", id: "double-opt-in" };
    const row = l ?? (await tx.select().from(leads).where(eq(leads.id, id)))[0];
    if (l) {
      await emit(tx, actor, "lead.confirmed", { type: "lead", id }, { industry: l.industry, country: l.country, hook: l.hook });
      await audit(tx, actor, "lead.confirmed", { type: "lead", id }, null, { at: now.toISOString() });
    }
    return row;
  });
}
