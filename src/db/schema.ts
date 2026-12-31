import { sql } from "drizzle-orm";
import {
  bigint,
  bigserial,
  boolean,
  customType,
  index,
  integer,
  jsonb,
  numeric,
  pgEnum,
  pgTable,
  primaryKey,
  real,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

const createdAt = () => timestamp("created_at", { withTimezone: true }).notNull().defaultNow();
const updatedAt = () =>
  timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date());

/* ───────────── Auth (Better Auth tables) ───────────── */

export const user = pgTable("user", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  emailVerified: boolean("email_verified").notNull().default(false),
  image: text("image"),
  // "admin" can use the cockpit; "member" is a customer user (portal, slice D)
  role: text("role").notNull().default("member"),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

export const session = pgTable("session", {
  id: text("id").primaryKey(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  token: text("token").notNull().unique(),
  ipAddress: text("ip_address"),
  userAgent: text("user_agent"),
  userId: text("user_id")
    .notNull()
    .references(() => user.id, { onDelete: "cascade" }),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

export const account = pgTable("account", {
  id: text("id").primaryKey(),
  accountId: text("account_id").notNull(),
  providerId: text("provider_id").notNull(),
  userId: text("user_id")
    .notNull()
    .references(() => user.id, { onDelete: "cascade" }),
  accessToken: text("access_token"),
  refreshToken: text("refresh_token"),
  idToken: text("id_token"),
  accessTokenExpiresAt: timestamp("access_token_expires_at", { withTimezone: true }),
  refreshTokenExpiresAt: timestamp("refresh_token_expires_at", { withTimezone: true }),
  scope: text("scope"),
  password: text("password"),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

export const verification = pgTable("verification", {
  id: text("id").primaryKey(),
  identifier: text("identifier").notNull(),
  value: text("value").notNull(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

/* ───────────── Tenants ───────────── */

export const orgKind = pgEnum("org_kind", ["internal", "customer", "partner"]);

// A tenant. Every private row in later modules carries org_id (+ RLS, doc 15 §4).
export const organizations = pgTable("organizations", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull(),
  slug: text("slug").notNull().unique(),
  kind: orgKind("kind").notNull().default("customer"),
  country: text("country"),
  // customer orgs (step 5): trade slug as in the check-ups, dashboard language, where the customer came from
  industry: text("industry"),
  locale: text("locale"),
  prospectId: uuid("prospect_id"),
  // monthly loss in € from the first check-up: the starting point every result is compared with
  baselineEur: integer("baseline_eur"),
  // the supplier who brought this customer with its own sales link (Javad 2026-12-25): its later orders of that
  // supplier's packages keep the sales-link share; the customer is never offered to other suppliers for them
  broughtByPartnerId: uuid("brought_by_partner_id"),
  // demo/test data (seed scripts, QA runs): kept for the demo logins, left out of alerts, reports and KPIs
  demo: boolean("demo").notNull().default(false),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

export const memberships = pgTable(
  "memberships",
  {
    orgId: uuid("org_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    role: text("role").notNull().default("member"),
    createdAt: createdAt(),
  },
  (t) => [primaryKey({ columns: [t.orgId, t.userId] })],
);

/* ───────────── Markets (the Genesis "filter": industry × country × language) ───────────── */

export const marketStatus = pgEnum("market_status", ["candidate", "active", "paused", "retired"]);

export const markets = pgTable("markets", {
  id: uuid("id").primaryKey().defaultRandom(),
  // URL segment, e.g. "glass" — combined with locale: /de-de/glass
  slug: text("slug").notNull(),
  locale: text("locale").notNull(),
  industry: text("industry").notNull(),
  country: text("country").notNull(),
  name: text("name").notNull(),
  status: marketStatus("status").notNull().default("candidate"),
  // Market config file from Genesis stage 1: language, law, channels, pains, competitors
  config: jsonb("config").$type<Record<string, unknown>>().notNull().default({}),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
}, (t) => [uniqueIndex("markets_locale_slug_idx").on(t.locale, t.slug)]);

/* ───────────── Content (single source of truth for every public page) ───────────── */

export const contentStatus = pgEnum("content_status", ["draft", "pending", "published", "rejected", "archived"]);

export const contentItems = pgTable(
  "content_items",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    marketId: uuid("market_id").references(() => markets.id),
    locale: text("locale").notNull(),
    // path below the locale, e.g. "glass/ai-quoting" (no leading slash)
    slug: text("slug").notNull(),
    type: text("type").notNull().default("page"),
    title: text("title").notNull(),
    summary: text("summary"),
    body: text("body").notNull(),
    status: contentStatus("status").notNull().default("draft"),
    version: integer("version").notNull().default(1),
    publishedAt: timestamp("published_at", { withTimezone: true }),
    createdBy: text("created_by").notNull(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [uniqueIndex("content_locale_slug_idx").on(t.locale, t.slug), index("content_status_idx").on(t.status)],
);

// Nothing is overwritten: every change to a content item is a new revision (doc 15 §4 rule 3).
export const contentRevisions = pgTable(
  "content_revisions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    contentId: uuid("content_id")
      .notNull()
      .references(() => contentItems.id, { onDelete: "cascade" }),
    version: integer("version").notNull(),
    title: text("title").notNull(),
    summary: text("summary"),
    body: text("body").notNull(),
    actor: text("actor").notNull(),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex("content_revision_version_idx").on(t.contentId, t.version)],
);

/* ───────────── Machine tables (shared by all modules) ───────────── */

export const approvalStatus = pgEnum("approval_status", ["pending", "approved", "rejected"]);

export const approvals = pgTable(
  "approvals",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    subjectType: text("subject_type").notNull(),
    subjectId: uuid("subject_id").notNull(),
    // revision the decision applies to, so a stale approval can't publish newer text
    subjectVersion: integer("subject_version").notNull(),
    title: text("title").notNull(),
    summary: text("summary"),
    status: approvalStatus("status").notNull().default("pending"),
    requestedBy: text("requested_by").notNull(),
    decidedBy: text("decided_by"),
    decidedAt: timestamp("decided_at", { withTimezone: true }),
    note: text("note"),
    telegramMessageId: text("telegram_message_id"),
    // risk tier (Javad 2026-12-11): low = published by itself (news refresh, translation of an approved page), high = a person decides
    risk: text("risk"),
    riskReason: text("risk_reason"),
    // auto-published items picked for Javad's spot check; checkedAt when he looked
    spotCheck: boolean("spot_check").notNull().default(false),
    checkedAt: timestamp("checked_at", { withTimezone: true }),
    createdAt: createdAt(),
  },
  (t) => [index("approvals_status_idx").on(t.status)],
);

// Approve/reject asks sent to the founder's phone (Telegram today) for items outside the content flow: outbound
// first messages, partner applications, finished tests. One row per item and text version, so each version is asked
// once, a button pressed on an older text can't approve newer text, and who decided when stays on record.
export const phoneAsks = pgTable(
  "phone_asks",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    // outreach (subject = prospect), partner (partner application), experiment
    kind: text("kind").notNull(),
    subjectId: text("subject_id").notNull(),
    // hash of what Javad saw; a different text gets a new ask
    fingerprint: text("fingerprint").notNull(),
    messageId: text("message_id"),
    // sent → deciding → approved | rejected; stale (text changed), elsewhere (decided in the cockpit first)
    status: text("status").notNull().default("sent"),
    decidedBy: text("decided_by"),
    decidedAt: timestamp("decided_at", { withTimezone: true }),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex("phone_asks_subject_idx").on(t.kind, t.subjectId, t.fingerprint), index("phone_asks_status_idx").on(t.status)],
);

// Transactional outbox: written in the same transaction as the change, dispatched by the worker.
export const events = pgTable(
  "events",
  {
    id: bigserial("id", { mode: "number" }).primaryKey(),
    type: text("type").notNull(),
    subjectType: text("subject_type"),
    subjectId: text("subject_id"),
    payload: jsonb("payload").$type<Record<string, unknown>>().notNull().default({}),
    actor: text("actor").notNull(),
    createdAt: createdAt(),
    dispatchedAt: timestamp("dispatched_at", { withTimezone: true }),
    attempts: integer("attempts").notNull().default(0),
    lastError: text("last_error"),
  },
  (t) => [index("events_undispatched_idx").on(t.id).where(sql`${t.dispatchedAt} is null`)],
);

export const apiKeys = pgTable("api_keys", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull(),
  // first characters of the key, shown in the cockpit to recognise it
  prefix: text("prefix").notNull(),
  hash: text("hash").notNull().unique(),
  // e.g. ["content:draft", "content:read"]
  scopes: text("scopes").array().notNull(),
  // agent keys can be limited to one market
  marketId: uuid("market_id").references(() => markets.id),
  // a customer's or partner's own key (Persona › Operations › Connections): works only on that company's Persona
  orgId: uuid("org_id").references(() => organizations.id, { onDelete: "cascade" }),
  // a supplier's own key (its outside agent in the marketplace)
  partnerId: uuid("partner_id"),
  // a buying key (scope orders:buy, order loop C 2026-12-26): spend caps set by the company, and where order news is pushed
  perOrderEur: integer("per_order_eur"),
  perMonthEur: integer("per_month_eur"),
  webhookUrl: text("webhook_url"),
  webhookSecret: text("webhook_secret"),
  lastUsedAt: timestamp("last_used_at", { withTimezone: true }),
  revokedAt: timestamp("revoked_at", { withTimezone: true }),
  createdAt: createdAt(),
});

export const agentRuns = pgTable("agent_runs", {
  id: uuid("id").primaryKey().defaultRandom(),
  agent: text("agent").notNull(),
  apiKeyId: uuid("api_key_id").references(() => apiKeys.id),
  action: text("action").notNull(),
  inputTokens: integer("input_tokens"),
  outputTokens: integer("output_tokens"),
  costEur: numeric("cost_eur", { precision: 10, scale: 4 }),
  // false when the call failed (counts against the agent's success rate)
  ok: boolean("ok").notNull().default(true),
  meta: jsonb("meta").$type<Record<string, unknown>>().notNull().default({}),
  createdAt: createdAt(),
}, (t) => [index("agent_runs_agent_idx").on(t.agent, t.createdAt)]);

export const auditLog = pgTable(
  "audit_log",
  {
    id: bigserial("id", { mode: "number" }).primaryKey(),
    actor: text("actor").notNull(),
    action: text("action").notNull(),
    subjectType: text("subject_type").notNull(),
    subjectId: text("subject_id").notNull(),
    before: jsonb("before"),
    after: jsonb("after"),
    createdAt: createdAt(),
  },
  (t) => [index("audit_subject_idx").on(t.subjectType, t.subjectId)],
);

/* ───────────── Leads (consent-based inbound from the public site) ───────────── */

// A visitor who asked for something on a hub (deadline list, reminders, check-up) and gave explicit consent.
// Prospects belong to no customer yet; org_id is set when the lead becomes a customer (slice D).
export const leads = pgTable(
  "leads",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    orgId: uuid("org_id").references(() => organizations.id),
    email: text("email").notNull(),
    // where the lead came from, e.g. hub "installers" in "IT" through hook "scadenzario"
    industry: text("industry").notNull(),
    country: text("country").notNull(),
    locale: text("locale").notNull(),
    hook: text("hook").notNull(),
    answers: jsonb("answers").$type<Record<string, unknown>>().notNull().default({}),
    tags: text("tags").array().notNull().default(sql`'{}'::text[]`),
    // Italy (Codice privacy art. 130) needs prior consent even for B2B email: keep the exact text agreed to.
    consentText: text("consent_text").notNull(),
    consentAt: timestamp("consent_at", { withTimezone: true }).notNull(),
    reminders: boolean("reminders").notNull().default(false),
    // double opt-in: set when the visitor clicks the confirmation email (email sending arrives with step 4)
    confirmedAt: timestamp("confirmed_at", { withTimezone: true }),
    unsubscribedAt: timestamp("unsubscribed_at", { withTimezone: true }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [uniqueIndex("leads_email_hub_idx").on(t.email, t.industry, t.country), index("leads_hub_idx").on(t.industry, t.country, t.createdAt)],
);

/* ───────────── Free check-up (doc 15 §6ه.6) ───────────── */

// One completed check-up. The id doubles as the private link to the report, so it is a random uuid.
export const checkups = pgTable(
  "checkups",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    orgId: uuid("org_id").references(() => organizations.id),
    industry: text("industry").notNull(),
    country: text("country").notNull(),
    locale: text("locale").notNull(),
    // which door the visitor came through: the form page or the concierge chat (KPI per entrance)
    entrance: text("entrance").notNull(),
    // page the visitor started from, e.g. "hub" or "home"
    source: text("source"),
    answers: jsonb("answers").$type<Record<string, unknown>>().notNull(),
    // what the visitor wrote in their own words (pains, context): the most valuable input for sales and product
    transcript: jsonb("transcript").$type<{ role: "user" | "assistant"; text: string }[]>().notNull().default([]),
    report: jsonb("report").$type<Record<string, unknown>>().notNull(),
    totalEur: integer("total_eur").notNull(),
    // set when the visitor unlocks the full plan with email + consent
    leadId: uuid("lead_id").references(() => leads.id),
    unlockedAt: timestamp("unlocked_at", { withTimezone: true }),
    callRequestedAt: timestamp("call_requested_at", { withTimezone: true }),
    createdAt: createdAt(),
  },
  (t) => [index("checkups_created_idx").on(t.createdAt)],
);

/* ───────────── Outbound sales + CRM (step 4, doc 15 §6ب گام ۴) ───────────── */

// A company we sell to: found by the company agent (outbound) or created from a hub lead or a check-up (inbound).
// Our own sales data, not a customer's: org_id is set when the company signs (slice D).
export const prospects = pgTable(
  "prospects",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    orgId: uuid("org_id").references(() => organizations.id),
    name: text("name").notNull(),
    // normalised website host (or Maps place id) so the same firm found twice stays one row
    key: text("key").notNull(),
    website: text("website"),
    phone: text("phone"),
    industry: text("industry").notNull(),
    country: text("country").notNull(),
    region: text("region"),
    city: text("city"),
    nace: text("nace"),
    staff: integer("staff"),
    // "maps", "import", "hub", "checkup"
    source: text("source").notNull(),
    // need signals with the evidence URL for each (company agent, §2.6 ج)
    signals: jsonb("signals").$type<Record<string, unknown>>().notNull().default({}),
    score: numeric("score", { precision: 5, scale: 1 }),
    criterionScores: jsonb("criterion_scores").$type<Record<string, number>>(),
    // new → contacted → replied → interested → meeting → won | lost; do_not_contact stops everything
    stage: text("stage").notNull().default("new"),
    // which outreach sequence it is in: cold (LinkedIn + phone), warm (consented email), callback
    sequence: text("sequence"),
    leadId: uuid("lead_id").references(() => leads.id),
    checkupId: uuid("checkup_id").references(() => checkups.id),
    // Italy: phone numbers must be checked against the Registro Pubblico delle Opposizioni (valid 15 days)
    rpoCheckedAt: timestamp("rpo_checked_at", { withTimezone: true }),
    rpoListed: boolean("rpo_listed"),
    doNotContactReason: text("do_not_contact_reason"),
    note: text("note"),
    // funnel timestamps: counts per step come from these, so a later stage never hides an earlier one
    contactedAt: timestamp("contacted_at", { withTimezone: true }),
    repliedAt: timestamp("replied_at", { withTimezone: true }),
    interestedAt: timestamp("interested_at", { withTimezone: true }),
    meetingAt: timestamp("meeting_at", { withTimezone: true }),
    wonAt: timestamp("won_at", { withTimezone: true }),
    lostAt: timestamp("lost_at", { withTimezone: true }),
    // one of LOSS_REASONS (price, timing, fit, competitor, no_answer, quality, other)
    lostReason: text("lost_reason"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [uniqueIndex("prospects_key_idx").on(t.country, t.key), index("prospects_stage_idx").on(t.stage, t.industry)],
);

// Decision-makers at a prospect. Email is only used where the country's rules allow it (see outreach-rules).
export const contacts = pgTable(
  "contacts",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    prospectId: uuid("prospect_id").notNull().references(() => prospects.id, { onDelete: "cascade" }),
    name: text("name"),
    role: text("role"),
    email: text("email"),
    phone: text("phone"),
    linkedinUrl: text("linkedin_url"),
    // "website", "apollo", "lead", "manual"
    source: text("source").notNull(),
    // true when the person gave consent on our site (lead) or in a list Javad imports with its consent record
    emailConsent: boolean("email_consent").notNull().default(false),
    // legal basis Javad records for contacting this person: consent, legitimate_interest, existing_customer;
    // cold email and AI voice calls check it right before sending
    legalBasis: text("legal_basis"),
    // where the basis comes from, e.g. "site form 2026-10-23" or "fiera Milano 2026 list"
    basisSource: text("basis_source"),
    createdAt: createdAt(),
  },
  (t) => [index("contacts_prospect_idx").on(t.prospectId)],
);

// Channel switches per country (Javad turns them on in the cockpit). Off by default: cold email, AI voice calls.
export const channelSwitches = pgTable(
  "channel_switches",
  {
    country: text("country").notNull(),
    // "email-cold", "voice-ai", "letter"
    channel: text("channel").notNull(),
    enabled: boolean("enabled").notNull().default(false),
    updatedBy: text("updated_by"),
    updatedAt: updatedAt(),
  },
  (t) => [primaryKey({ columns: [t.country, t.channel] })],
);

// One planned contact attempt in a sequence: an email, a LinkedIn note or a phone call.
export const touches = pgTable(
  "touches",
  {
    // random: doubles as the unsubscribe token in emails
    id: uuid("id").primaryKey().defaultRandom(),
    prospectId: uuid("prospect_id").notNull().references(() => prospects.id, { onDelete: "cascade" }),
    contactId: uuid("contact_id").references(() => contacts.id, { onDelete: "set null" }),
    step: text("step").notNull(),
    position: integer("position").notNull(),
    channel: text("channel").notNull(),
    locale: text("locale").notNull(),
    subject: text("subject"),
    body: text("body").notNull(),
    // Persian version for Javad's review; never sent
    bodyFa: text("body_fa"),
    // the personal line was written by an agent (research), not taken from the template: never auto-approved
    agentLine: boolean("agent_line").notNull().default(false),
    // draft (waits for approval) → approved → sent | done; skipped, blocked (rule), cancelled (reply or opt-out)
    status: text("status").notNull().default("draft"),
    blockedReason: text("blocked_reason"),
    dueAt: timestamp("due_at", { withTimezone: true }).notNull(),
    approvedBy: text("approved_by"),
    sentAt: timestamp("sent_at", { withTimezone: true }),
    // what happened: e.g. "no_answer", "callback", "accepted", provider message id
    outcome: text("outcome"),
    createdAt: createdAt(),
  },
  (t) => [index("touches_due_idx").on(t.status, t.channel, t.dueAt), index("touches_prospect_idx").on(t.prospectId)],
);

// A page made for one company before we contact it (research 2026-10-23, Javad): public facts with sources, an
// estimated check-up, and a free starter persona it can talk to. Private link, not indexed; live once Javad
// approves the company's sequence.
export const companyPages = pgTable(
  "company_pages",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    prospectId: uuid("prospect_id").notNull().references(() => prospects.id, { onDelete: "cascade" }),
    // short random code in the link /<locale>/for/<code>
    code: text("code").notNull().unique(),
    locale: text("locale").notNull(),
    doc: jsonb("doc").$type<Record<string, unknown>>().notNull(),
    // draft → live (with the sequence approval) → archived (opt-out)
    status: text("status").notNull().default("draft"),
    views: integer("views").notNull().default(0),
    firstViewedAt: timestamp("first_viewed_at", { withTimezone: true }),
    lastViewedAt: timestamp("last_viewed_at", { withTimezone: true }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [uniqueIndex("company_pages_prospect_idx").on(t.prospectId)],
);

// A 20-minute call a company booked on our booking page (process map checkup.call / meeting.booked). Our sales data,
// like prospects: org_id is set once the company signs. One booking per slot.
export const meetings = pgTable(
  "meetings",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    orgId: uuid("org_id").references(() => organizations.id),
    prospectId: uuid("prospect_id").notNull().references(() => prospects.id, { onDelete: "cascade" }),
    startsAt: timestamp("starts_at", { withTimezone: true }).notNull(),
    minutes: integer("minutes").notNull(),
    locale: text("locale").notNull(),
    // where the link came from: "call-request" (check-up), "page" (company page), "email"
    source: text("source").notNull(),
    // booked → done | no_show | cancelled
    status: text("status").notNull().default("booked"),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex("meetings_slot_idx").on(t.startsAt).where(sql`status = 'booked'`), index("meetings_prospect_idx").on(t.prospectId)],
);

// Unified inbox: every message a company sends us or we send it outside sequences (WhatsApp first).
export const inbox = pgTable(
  "inbox",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    prospectId: uuid("prospect_id").references(() => prospects.id, { onDelete: "set null" }),
    channel: text("channel").notNull(),
    // "in" from the company, "out" from us (agent or person)
    direction: text("direction").notNull(),
    // phone number or address on the other side
    party: text("party").notNull(),
    body: text("body").notNull(),
    // who answered: "agent:whatsapp", "user:<id>"
    author: text("author"),
    providerId: text("provider_id"),
    createdAt: createdAt(),
  },
  (t) => [index("inbox_party_idx").on(t.channel, t.party, t.createdAt), uniqueIndex("inbox_provider_idx").on(t.channel, t.providerId)],
);

/* ───────────── Customer dashboard (step 5, doc 15 §6و) ───────────── */
// Every table here is private to one customer: org_id on each row (RLS with slice D hardening).

// A service the customer pays for, described by its result; the monthly fee is fixed (we sell results, not usage).
// "Are you happy with it?" 30 days after a monthly service starts (aftercare, 2026-12-26): one click in the email
// (good / ok / bad), then an optional line on what to improve. A score below good reaches Javad at once.
export const satisfactionChecks = pgTable(
  "satisfaction_checks",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    orgId: uuid("org_id").notNull().references(() => organizations.id, { onDelete: "cascade" }),
    subscriptionId: uuid("subscription_id").notNull(),
    askedAt: timestamp("asked_at", { withTimezone: true }).notNull().defaultNow(),
    // good | ok | bad (null = not answered yet)
    score: text("score"),
    note: text("note"),
    answeredAt: timestamp("answered_at", { withTimezone: true }),
  },
  (t) => [uniqueIndex("satisfaction_checks_sub_idx").on(t.subscriptionId)],
);

export const subscriptions = pgTable(
  "subscriptions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    orgId: uuid("org_id").notNull().references(() => organizations.id, { onDelete: "cascade" }),
    // product slug in the catalogue
    product: text("product").notNull(),
    plan: text("plan").notNull(),
    monthlyEur: integer("monthly_eur").notNull(),
    // active, paused, cancelled
    status: text("status").notNull().default("active"),
    startedAt: timestamp("started_at", { withTimezone: true }).notNull().defaultNow(),
    // notice given: billed until it ends (30 days), with the reason so we learn why customers leave
    endsAt: timestamp("ends_at", { withTimezone: true }),
    cancelReason: text("cancel_reason"),
    cancelNote: text("cancel_note"),
    // who delivers it behind our name (an outside tool or a partner company); swapped without the customer
    // noticing: the product, fee and results the customer sees stay the same (Javad 2026-11-20)
    supplier: text("supplier"),
    supplierSince: timestamp("supplier_since", { withTimezone: true }),
    createdAt: createdAt(),
  },
  (t) => [index("subscriptions_org_idx").on(t.orgId)],
);

// One measured result, written by the agent or person that delivered it (calls answered, quotes sent, € won).
export const outcomes = pgTable(
  "outcomes",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    orgId: uuid("org_id").notNull().references(() => organizations.id, { onDelete: "cascade" }),
    subscriptionId: uuid("subscription_id").references(() => subscriptions.id, { onDelete: "set null" }),
    // metric id from src/server/portal-metrics.ts
    metric: text("metric").notNull(),
    value: numeric("value", { precision: 12, scale: 2, mode: "number" }).notNull(),
    // money this result is worth to the customer, by the rule of the metric (shown with the rule)
    eur: integer("eur").notNull().default(0),
    at: timestamp("at", { withTimezone: true }).notNull().defaultNow(),
    source: text("source").notNull(),
    createdAt: createdAt(),
  },
  (t) => [index("outcomes_org_idx").on(t.orgId, t.at)],
);

// Goals agreed with the customer (shared success plan): from where to where, by when.
export const goals = pgTable(
  "goals",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    orgId: uuid("org_id").notNull().references(() => organizations.id, { onDelete: "cascade" }),
    metric: text("metric").notNull(),
    // per-language title, e.g. {"it": "Nessuna chiamata persa", "fa": "..."}
    title: jsonb("title").$type<Record<string, string>>().notNull(),
    baseline: numeric("baseline", { precision: 12, scale: 2, mode: "number" }).notNull(),
    target: numeric("target", { precision: 12, scale: 2, mode: "number" }).notNull(),
    // current value as last measured
    current: numeric("current", { precision: 12, scale: 2, mode: "number" }),
    unit: text("unit").notNull(),
    due: timestamp("due", { withTimezone: true }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("goals_org_idx").on(t.orgId)],
);

// Something waiting for the customer's yes: a delivery, a message we send in their name, a change.
export const customerApprovals = pgTable(
  "customer_approvals",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    orgId: uuid("org_id").notNull().references(() => organizations.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    detail: text("detail"),
    link: text("link"),
    // pending, approved, changes
    status: text("status").notNull().default("pending"),
    note: text("note"),
    // step 7: approving a milestone or a change request of a project
    milestoneId: uuid("milestone_id"),
    changeRequestId: uuid("change_request_id"),
    createdBy: text("created_by").notNull(),
    decidedBy: text("decided_by"),
    decidedAt: timestamp("decided_at", { withTimezone: true }),
    createdAt: createdAt(),
  },
  (t) => [index("customer_approvals_org_idx").on(t.orgId, t.status)],
);

// What the customer asks for: a new problem to solve, a change, help, a data request.
export const customerRequests = pgTable(
  "customer_requests",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    orgId: uuid("org_id").notNull().references(() => organizations.id, { onDelete: "cascade" }),
    userId: text("user_id").references(() => user.id, { onDelete: "set null" }),
    // solution, change, support, upgrade, data_delete
    kind: text("kind").notNull(),
    text: text("text").notNull(),
    // open, in_progress, done
    status: text("status").notNull().default("open"),
    // answer from our team, shown to the customer
    reply: text("reply"),
    // a new problem: the brief the customer confirmed in the chat, and our promise to send a price by then
    brief: jsonb("brief").$type<Record<string, unknown>>(),
    dueAt: timestamp("due_at", { withTimezone: true }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("customer_requests_org_idx").on(t.orgId, t.status)],
);

// The dashboard conversation (home = chat). Messages keep the cards they showed, so history reads the same later.
export const portalThreads = pgTable(
  "portal_threads",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    orgId: uuid("org_id").notNull().references(() => organizations.id, { onDelete: "cascade" }),
    userId: text("user_id").notNull().references(() => user.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("portal_threads_user_idx").on(t.orgId, t.userId, t.updatedAt)],
);

export const portalMessages = pgTable(
  "portal_messages",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    threadId: uuid("thread_id").notNull().references(() => portalThreads.id, { onDelete: "cascade" }),
    role: text("role").notNull(),
    text: text("text").notNull(),
    cards: jsonb("cards").$type<unknown[]>().notNull().default([]),
    createdAt: createdAt(),
  },
  (t) => [index("portal_messages_thread_idx").on(t.threadId, t.createdAt)],
);

/* ───────────── Partner portal (step 6, doc 15 §6ب) ───────────── */
// Everyone who works for us or through us: a person, a company or an agent. Each partner has its own
// organization (kind partner); every row below is scoped by partner id.

export const partners = pgTable(
  "partners",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    orgId: uuid("org_id").references(() => organizations.id, { onDelete: "set null" }),
    userId: text("user_id").references(() => user.id, { onDelete: "set null" }),
    // agent partners work through the API with their own key
    apiKeyId: uuid("api_key_id").references(() => apiKeys.id),
    // person, company, agent
    kind: text("kind").notNull(),
    // applied → active (or rejected); paused stops new offers; guest = an outside person in a room without an
    // account (src/server/guests.ts) → applied at "create my account"; removed = a guest whose personal data was wiped
    status: text("status").notNull().default("applied"),
    name: text("name").notNull(),
    email: text("email").notNull(),
    country: text("country").notNull(),
    languages: text("languages").array().notNull().default(sql`'{}'::text[]`),
    skills: text("skills").array().notNull().default(sql`'{}'::text[]`),
    // public links the partner gave (CV, portfolio, LinkedIn)
    links: text("links").array().notNull().default(sql`'{}'::text[]`),
    pitch: text("pitch"),
    // jobs at the same time the partner says they can take (their own tool; we never track hours)
    capacity: integer("capacity").notNull().default(2),
    // where we pay them (SEPA batch); given by the partner in their profile
    iban: text("iban"),
    billingName: text("billing_name"),
    // portal language
    locale: text("locale").notNull().default("en"),
    // screening result: score 0–100 and reasons, by rules or Claude
    screening: jsonb("screening").$type<{ score: number; why: string[]; by: string }>(),
    consentAt: timestamp("consent_at", { withTimezone: true }).notNull(),
    decidedAt: timestamp("decided_at", { withTimezone: true }),
    // demo/test partner (partner@local.test): left out of alerts, reports and KPIs
    demo: boolean("demo").notNull().default(false),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [uniqueIndex("partners_email_idx").on(t.email), index("partners_status_idx").on(t.status)],
);

export const partnerDocuments = pgTable(
  "partner_documents",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    partnerId: uuid("partner_id").notNull().references(() => partners.id, { onDelete: "cascade" }),
    // cv, portfolio, vat, insurance, contract, nda, dpa, id
    kind: text("kind").notNull(),
    link: text("link").notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }),
    // pending, ok, rejected
    status: text("status").notNull().default("pending"),
    note: text("note"),
    createdAt: createdAt(),
  },
  (t) => [index("partner_documents_partner_idx").on(t.partnerId)],
);

// What a partner sells us, at their price (our sale price lives in the catalogue).
export const partnerServices = pgTable(
  "partner_services",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    partnerId: uuid("partner_id").notNull().references(() => partners.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    skills: text("skills").array().notNull().default(sql`'{}'::text[]`),
    // fixed, hourly, monthly
    priceModel: text("price_model").notNull(),
    priceEur: integer("price_eur").notNull(),
    deliveryDays: integer("delivery_days").notNull(),
    active: boolean("active").notNull().default(true),
    createdAt: createdAt(),
  },
  (t) => [index("partner_services_partner_idx").on(t.partnerId)],
);

// A piece of work for a partner: internal (for us) or for a customer (white-label, customer shown by code).
export const jobs = pgTable(
  "jobs",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    title: text("title").notNull(),
    brief: text("brief").notNull(),
    kind: text("kind").notNull().default("internal"),
    customerOrgId: uuid("customer_org_id").references(() => organizations.id, { onDelete: "set null" }),
    // what the partner sees instead of the customer's name, e.g. "C-1042 · installers · IT"
    customerCode: text("customer_code"),
    skills: text("skills").array().notNull().default(sql`'{}'::text[]`),
    language: text("language"),
    country: text("country"),
    // the job touches personal data: only partners with a signed DPA in the EU/adequate countries
    personalData: boolean("personal_data").notNull().default(false),
    // what we pay the partner; our sale price stays in the cockpit
    payEur: integer("pay_eur").notNull(),
    priceEur: integer("price_eur"),
    dueAt: timestamp("due_at", { withTimezone: true }).notNull(),
    // acceptance criteria the partner self-checks before delivering
    checklist: jsonb("checklist").$type<string[]>().notNull().default([]),
    // open → offered → assigned → delivered → accepted (→ paid) | cancelled
    status: text("status").notNull().default("open"),
    partnerId: uuid("partner_id").references(() => partners.id),
    // step 7: a task of a project, checked against a fixed protocol version
    projectId: uuid("project_id"),
    milestoneId: uuid("milestone_id"),
    protocolVersionId: uuid("protocol_version_id"),
    // work; assemble (puts the parts of a milestone together); qa (checks another partner's delivery)
    role: text("role").notNull().default("work"),
    reviewsDeliveryId: uuid("reviews_delivery_id"),
    // monthly service: the subscription this check-up belongs to and its month ("2026-11")
    subscriptionId: uuid("subscription_id"),
    period: text("period"),
    createdBy: text("created_by").notNull(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("jobs_status_idx").on(t.status), index("jobs_partner_idx").on(t.partnerId), index("jobs_project_idx").on(t.projectId)],
);

export const jobOffers = pgTable(
  "job_offers",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    jobId: uuid("job_id").notNull().references(() => jobs.id, { onDelete: "cascade" }),
    partnerId: uuid("partner_id").notNull().references(() => partners.id, { onDelete: "cascade" }),
    // match score 0–100 and the reasons shown to the partner (algorithmic transparency)
    fit: integer("fit").notNull(),
    why: jsonb("why").$type<{ factor: string; points: number; max: number }[]>().notNull(),
    // offered, accepted, declined, withdrawn
    status: text("status").notNull().default("offered"),
    respondedAt: timestamp("responded_at", { withTimezone: true }),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex("job_offers_job_partner_idx").on(t.jobId, t.partnerId), index("job_offers_partner_idx").on(t.partnerId, t.status)],
);

export const deliveries = pgTable(
  "deliveries",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    jobId: uuid("job_id").notNull().references(() => jobs.id, { onDelete: "cascade" }),
    partnerId: uuid("partner_id").notNull().references(() => partners.id),
    version: integer("version").notNull(),
    link: text("link").notNull(),
    note: text("note"),
    // the partner's self-check against the checklist: index → done
    selfCheck: jsonb("self_check").$type<boolean[]>().notNull().default([]),
    // results the partner or delivering agent measured (metric id → value); become outcomes when accepted
    results: jsonb("results").$type<Record<string, number>>(),
    // submitted, accepted, changes
    status: text("status").notNull().default("submitted"),
    review: text("review"),
    quality: integer("quality"),
    onTime: boolean("on_time"),
    reviewedBy: text("reviewed_by"),
    reviewedAt: timestamp("reviewed_at", { withTimezone: true }),
    createdAt: createdAt(),
  },
  (t) => [index("deliveries_job_idx").on(t.jobId)],
);

export const payouts = pgTable(
  "payouts",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    partnerId: uuid("partner_id").notNull().references(() => partners.id),
    jobId: uuid("job_id").references(() => jobs.id),
    amountEur: integer("amount_eur").notNull(),
    // due, paid
    status: text("status").notNull().default("due"),
    dueAt: timestamp("due_at", { withTimezone: true }).notNull(),
    paidAt: timestamp("paid_at", { withTimezone: true }),
    createdAt: createdAt(),
  },
  (t) => [index("payouts_partner_idx").on(t.partnerId), uniqueIndex("payouts_job_idx").on(t.jobId)],
);

// Messages between a partner and us. Contact details are masked in what the other side reads.
export const partnerMessages = pgTable(
  "partner_messages",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    partnerId: uuid("partner_id").notNull().references(() => partners.id, { onDelete: "cascade" }),
    jobId: uuid("job_id").references(() => jobs.id, { onDelete: "set null" }),
    // partner or us
    author: text("author").notNull(),
    body: text("body").notNull(),
    // what the other side sees (contact details masked)
    shown: text("shown").notNull(),
    flagged: boolean("flagged").notNull().default(false),
    // a partner asking a person to review an automated decision (offer, rank, screening)
    reviewRequest: boolean("review_request").notNull().default(false),
    readAt: timestamp("read_at", { withTimezone: true }),
    createdAt: createdAt(),
  },
  (t) => [index("partner_messages_partner_idx").on(t.partnerId, t.createdAt)],
);

// Files exchanged in the chat workspace (Javad 2026-12-15: every give-and-take of files goes through the chat).
// One row per file, in either direction, for a customer company or a partner (org_id = the partner's own org).
export const workspaceFiles = pgTable(
  "workspace_files",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    orgId: uuid("org_id").notNull().references(() => organizations.id, { onDelete: "cascade" }),
    partnerId: uuid("partner_id").references(() => partners.id, { onDelete: "cascade" }),
    // in = they sent it to us, out = we sent it to them
    direction: text("direction").notNull(),
    name: text("name").notNull(),
    type: text("type").notNull(),
    size: integer("size").notNull(),
    fileKey: text("file_key").notNull(),
    note: text("note"),
    threadId: uuid("thread_id"),
    createdBy: text("created_by").notNull(),
    // in: when someone of the team opened it; out: when they opened it
    seenAt: timestamp("seen_at", { withTimezone: true }),
    demo: boolean("demo").notNull().default(false),
    createdAt: createdAt(),
  },
  (t) => [index("workspace_files_org_idx").on(t.orgId, t.createdAt)],
);

/* ───────────── Delivery: protocols, packages, orders, projects (step 7, doc 15 §6د, §6د2) ───────────── */

// One acceptance criterion: outcome, not method (freelancers decide how). Checked by a rule, the QA judge or a person.
export type Criterion = { text: string; texts?: Record<string, string>; mandatory: boolean; weight: number; method: "auto" | "judge" | "human" };

// A kind of work we deliver, with versions; every project task is checked against one approved version.
export const protocols = pgTable("protocols", {
  id: uuid("id").primaryKey().defaultRandom(),
  // PR-02
  code: text("code").notNull().unique(),
  title: text("title").notNull(),
  // service and classification (doc 13): NACE industry, APQC process
  nace: text("nace"),
  apqc: text("apqc"),
  createdAt: createdAt(),
});

export const protocolVersions = pgTable(
  "protocol_versions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    protocolId: uuid("protocol_id").notNull().references(() => protocols.id, { onDelete: "cascade" }),
    version: integer("version").notNull(),
    // draft → approved (by Javad; the previous approved one is retired) | retired
    status: text("status").notNull().default("draft"),
    goal: text("goal").notNull(),
    inputs: jsonb("inputs").$type<string[]>().notNull().default([]),
    deliverables: jsonb("deliverables").$type<string[]>().notNull().default([]),
    // fixed rules in every job: white-label, GDPR, AI disclosure (AI Act art. 50), brand tone
    rules: jsonb("rules").$type<string[]>().notNull().default([]),
    criteria: jsonb("criteria").$type<Criterion[]>().notNull(),
    // how we would do it: advice for freelancers, instruction only for staff (bogus self-employment)
    guidance: text("guidance"),
    standardDays: integer("standard_days").notNull(),
    changeNote: text("change_note"),
    createdBy: text("created_by").notNull(),
    approvedBy: text("approved_by"),
    approvedAt: timestamp("approved_at", { withTimezone: true }),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex("protocol_versions_idx").on(t.protocolId, t.version)],
);

export type TaskTemplate = { title: string; brief: string; protocol: string; skills: string[]; payEur: number; days: number; milestone: number };
export type MilestoneTemplate = { title: string; titles?: Record<string, string>; sharePct: number };
// What the monthly fee delivers after go-live: the check-up tasks each month and the running costs we expect.
export type MonthlyPlan = {
  tasks: { title: string; brief: string; protocol: string; skills: string[]; payEur: number; day: number; titles?: Record<string, string> }[];
  costs: { label: string; kind: "tool" | "usage" | "other"; eur: number }[];
  // what the monthly check reports back as results (process map outcome.record): metric id + € per unit (0 = count only)
  results?: { metric: string; eurEach: number }[];
};

// The catalogue: a product we sell = protocols + task template + milestones + price. No package, no sale.
export const servicePackages = pgTable("service_packages", {
  id: uuid("id").primaryKey().defaultRandom(),
  // product slug, as in the marketplace and subscriptions
  slug: text("slug").notNull().unique(),
  title: text("title").notNull(),
  titles: jsonb("titles").$type<Record<string, string>>().notNull().default({}),
  // one-off setup price and the monthly fee after go-live (every service has a monthly fee)
  setupEur: integer("setup_eur").notNull(),
  monthlyEur: integer("monthly_eur").notNull(),
  plan: text("plan").notNull().default("Standard"),
  tasks: jsonb("tasks").$type<TaskTemplate[]>().notNull(),
  milestones: jsonb("milestones").$type<MilestoneTemplate[]>().notNull(),
  personalData: boolean("personal_data").notNull().default(true),
  // rounds of changes included per milestone (Fiverr-style cap); more is a priced change request
  revisions: integer("revisions").notNull().default(2),
  monthly: jsonb("monthly").$type<MonthlyPlan>().notNull().default({ tasks: [], costs: [] }),
  // "contract": a contract is sent and signed first; "direct": bought like an ordinary service, the terms accepted at
  // checkout are the agreement and the payment request follows at once (Javad 2026-12-26)
  contractMode: text("contract_mode").notNull().default("contract"),
  active: boolean("active").notNull().default(true),
  createdAt: createdAt(),
});

// Every way in (marketplace, dashboard, CRM won, customer request) ends here; one click turns it into a project.
export const orders = pgTable(
  "orders",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    // the customer when known (dashboard); otherwise the contact below
    orgId: uuid("org_id").references(() => organizations.id, { onDelete: "set null" }),
    packageSlug: text("package_slug").notNull(),
    // market, portal, crm, request, cockpit
    source: text("source").notNull(),
    company: text("company"),
    email: text("email"),
    vat: text("vat"),
    // EU VIES check of the VAT number: true/false, null = not checked or VIES unavailable (reverse charge only when not false)
    vatValid: boolean("vat_valid"),
    vatName: text("vat_name"),
    vatCheckedAt: timestamp("vat_checked_at", { withTimezone: true }),
    country: text("country"),
    industry: text("industry"),
    locale: text("locale").notNull().default("en"),
    note: text("note"),
    // new → contract (sent, waiting for signature) → signed (deposit requested) → converted (paid, project running) | rejected
    status: text("status").notNull().default("new"),
    projectId: uuid("project_id"),
    // step 8: no partner work before a signed contract and the deposit
    contractId: uuid("contract_id"),
    depositEur: integer("deposit_eur"),
    // why it was rejected (LOSS_REASONS)
    lostReason: text("lost_reason"),
    // an order from a room offer (one click, Javad 2026-12-15): its own price, days and scope instead of the package's,
    // and the supplier the customer chose (their job goes to them only)
    priceEur: integer("price_eur"),
    days: integer("days"),
    scope: text("scope"),
    partnerId: uuid("partner_id"),
    roomId: uuid("room_id"),
    // a white-label package (supplier packages, 2026-12-17): its monthly fee instead of the package's
    monthlyEur: integer("monthly_eur"),
    // the white-label item ordered (wl-… slug), when it came from one
    itemSlug: text("item_slug"),
    // the supplier's own sales link it came through (Javad 2026-12-25) and our share of its price in %
    // (SALES_LINK_FEE_PCT for a customer the supplier brought itself; null = the normal share)
    salesLinkId: uuid("sales_link_id"),
    feePct: integer("fee_pct"),
    // what the buyer accepted at checkout (terms + data processing terms): version, the exact sentence, when, from where.
    // For a direct purchase this is the agreement (no separate contract)
    terms: jsonb("terms").$type<{ version: string; text: string; at: string; ip?: string | null; ua?: string | null }>(),
    // started without a contract: "package" (direct purchase package) or "person" (Javad chose it for this order)
    noContract: text("no_contract"),
    // demo/test order: left out of alerts, reports and KPIs
    demo: boolean("demo").notNull().default(false),
    createdAt: createdAt(),
  },
  (t) => [index("orders_status_idx").on(t.status)],
);

export const projects = pgTable(
  "projects",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    // P-1001
    code: text("code").notNull().unique(),
    // the customer (null for internal projects)
    orgId: uuid("org_id").references(() => organizations.id, { onDelete: "set null" }),
    title: text("title").notNull(),
    packageSlug: text("package_slug"),
    // customer or internal
    kind: text("kind").notNull().default("customer"),
    // running → delivered (all milestones accepted) → closed | cancelled
    status: text("status").notNull().default("running"),
    // low, medium, high, with the reasons (who approves what)
    risk: text("risk").notNull(),
    riskWhy: jsonb("risk_why").$type<string[]>().notNull().default([]),
    priceEur: integer("price_eur").notNull(),
    monthlyEur: integer("monthly_eur").notNull().default(0),
    // planned cost (sum of partner pay); actual cost is in project_costs
    budgetEur: integer("budget_eur").notNull(),
    language: text("language").notNull().default("en"),
    country: text("country"),
    orderId: uuid("order_id"),
    startedAt: timestamp("started_at", { withTimezone: true }).notNull().defaultNow(),
    dueAt: timestamp("due_at", { withTimezone: true }).notNull(),
    closedAt: timestamp("closed_at", { withTimezone: true }),
    // what we learned at closing (failed criteria, delays): input for better protocols and estimates
    lessons: jsonb("lessons").$type<string[]>().notNull().default([]),
    // who checks deliveries: judge (our AI, a person when unsure), partner (a QA company or agent), us (always a person)
    qaBy: text("qa_by").notNull().default("judge"),
    // order loop (2026-12-26): the customer's 1-5 for the whole project at its end, a line, and whether we may show
    // it on our site (company name only with this yes; the supplier is never named)
    rating: integer("rating"),
    ratingNote: text("rating_note"),
    reviewPublic: boolean("review_public").notNull().default(false),
    ratedAt: timestamp("rated_at", { withTimezone: true }),
    // cancelled by the customer (24 hours after paying, nothing delivered) or by Javad on a late-delivery request
    cancelledAt: timestamp("cancelled_at", { withTimezone: true }),
    cancelReason: text("cancel_reason"),
    // the customer asked to cancel after work started or because we are late: Javad answers within a working day
    cancelRequestedAt: timestamp("cancel_requested_at", { withTimezone: true }),
    createdBy: text("created_by").notNull(),
    createdAt: createdAt(),
  },
  (t) => [index("projects_org_idx").on(t.orgId), index("projects_status_idx").on(t.status)],
);

// The supplier's private 1-5 for working with a customer (clear brief, quick answers), one per project and supplier.
// Only our team sees it; it feeds the customer's health notes, never anything the customer reads.
export const customerRatings = pgTable(
  "customer_ratings",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    orgId: uuid("org_id").notNull().references(() => organizations.id, { onDelete: "cascade" }),
    projectId: uuid("project_id").notNull().references(() => projects.id, { onDelete: "cascade" }),
    partnerId: uuid("partner_id").notNull().references(() => partners.id, { onDelete: "cascade" }),
    stars: integer("stars").notNull(),
    note: text("note"),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex("customer_ratings_project_partner_idx").on(t.projectId, t.partnerId), index("customer_ratings_org_idx").on(t.orgId)],
);

// What the customer (or we, from a meeting) gave for a project. Partners only ever see the cleaned version.
// Access a customer hands over for a project (secure access, 2026-12-26): logins and API keys sealed (AES-256-GCM,
// secret-box.ts), seen only by the supplier working on the project now and by our team, every look logged; wiped when
// the project ends or the customer removes it. The project input row points here and never holds the secret.
export const projectSecrets = pgTable(
  "project_secrets",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    orgId: uuid("org_id").notNull().references(() => organizations.id, { onDelete: "cascade" }),
    projectId: uuid("project_id").notNull().references(() => projects.id, { onDelete: "cascade" }),
    // the protocol input it answers ("CRM access")
    label: text("label").notNull(),
    // which system, in the customer's words ("Gmail", "HubSpot"); not secret
    system: text("system").notNull(),
    // sealed JSON { username, secret }; "" once wiped
    sealed: text("sealed").notNull(),
    note: text("note"),
    inputId: uuid("input_id"),
    createdBy: text("created_by").notNull(),
    createdAt: createdAt(),
    revokedAt: timestamp("revoked_at", { withTimezone: true }),
    // customer | project_closed | project_cancelled
    revokedReason: text("revoked_reason"),
  },
  (t) => [index("project_secrets_project_idx").on(t.projectId)],
);

export const projectSecretViews = pgTable(
  "project_secret_views",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    secretId: uuid("secret_id").notNull().references(() => projectSecrets.id, { onDelete: "cascade" }),
    orgId: uuid("org_id").notNull().references(() => organizations.id, { onDelete: "cascade" }),
    // supplier (delivery team) or team (us)
    viewer: text("viewer").notNull(),
    viewerId: text("viewer_id").notNull(),
    ip: text("ip"),
    at: createdAt(),
  },
  (t) => [index("project_secret_views_secret_idx").on(t.secretId)],
);

export const projectInputs = pgTable(
  "project_inputs",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    projectId: uuid("project_id").notNull().references(() => projects.id, { onDelete: "cascade" }),
    orgId: uuid("org_id").references(() => organizations.id, { onDelete: "cascade" }),
    // which protocol input this answers ("Opening hours and holidays"), or "Other"
    label: text("label").notNull(),
    // chat, meeting, file
    source: text("source").notNull(),
    text: text("text"),
    // the text with the customer's identity replaced by placeholders, and what was replaced (kinds only)
    cleanText: text("clean_text"),
    removed: jsonb("removed").$type<string[]>().notNull().default([]),
    fileName: text("file_name"),
    fileType: text("file_type"),
    fileSize: integer("file_size"),
    fileKey: text("file_key"),
    // shared (partners see it), check (a person looks first: files we cannot clean), withheld
    status: text("status").notNull(),
    createdBy: text("created_by").notNull(),
    decidedBy: text("decided_by"),
    createdAt: createdAt(),
  },
  (t) => [index("project_inputs_project_idx").on(t.projectId)],
);

export const milestones = pgTable(
  "milestones",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    projectId: uuid("project_id").notNull().references(() => projects.id, { onDelete: "cascade" }),
    orgId: uuid("org_id").references(() => organizations.id, { onDelete: "set null" }),
    seq: integer("seq").notNull(),
    title: text("title").notNull(),
    amountEur: integer("amount_eur").notNull(),
    // planned → unpaid (payment requested before it starts) → open (paid, work running) → ready (customer asked)
    // → accepted (by the customer, or on its own after 7 silent days) | changes
    status: text("status").notNull().default("open"),
    approvalId: uuid("approval_id"),
    // when it should be ready (the customer's countdown)
    dueAt: timestamp("due_at", { withTimezone: true }),
    readyAt: timestamp("ready_at", { withTimezone: true }),
    acceptedAt: timestamp("accepted_at", { withTimezone: true }),
    // customer, auto (silence after the reminders), internal
    acceptedBy: text("accepted_by"),
    remindedAt: timestamp("reminded_at", { withTimezone: true }),
    // reminders sent for the current approval (day 1, 3, 6), and rounds of changes used
    reminders: integer("reminders").notNull().default(0),
    revisions: integer("revisions").notNull().default(0),
    // times the customer was told this milestone runs late (each notice moves dueAt to the new date)
    lateNotices: integer("late_notices").notNull().default(0),
    // the customer's 1-5 after the hand-over (feeds partner level and customer health; partners stay hidden)
    rating: integer("rating"),
    ratingNote: text("rating_note"),
    // the customer asked for more time to check it (once): the silent-acceptance clock runs 7 days longer
    reviewExtendedAt: timestamp("review_extended_at", { withTimezone: true }),
    createdAt: createdAt(),
  },
  (t) => [index("milestones_project_idx").on(t.projectId)],
);

// Every QA look at a delivery: the judge's or a person's, per criterion. Person vs judge on the same delivery = calibration.
export const qaReviews = pgTable(
  "qa_reviews",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    deliveryId: uuid("delivery_id").notNull().references(() => deliveries.id, { onDelete: "cascade" }),
    // judge, rules, user:<id>
    by: text("by").notNull(),
    results: jsonb("results").$type<{ idx: number; result: "pass" | "fail" | "unsure"; note?: string }[]>().notNull(),
    // accept, changes, review (a person must look)
    verdict: text("verdict").notNull(),
    createdAt: createdAt(),
  },
  (t) => [index("qa_reviews_delivery_idx").on(t.deliveryId)],
);

// A scope change: priced and timed, then approved by the customer before any work.
export const changeRequests = pgTable(
  "change_requests",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    projectId: uuid("project_id").notNull().references(() => projects.id, { onDelete: "cascade" }),
    orgId: uuid("org_id").references(() => organizations.id, { onDelete: "set null" }),
    text: text("text").notNull(),
    priceEur: integer("price_eur").notNull(),
    days: integer("days").notNull(),
    // quoted → approved | rejected
    status: text("status").notNull().default("quoted"),
    approvalId: uuid("approval_id"),
    createdBy: text("created_by").notNull(),
    createdAt: createdAt(),
  },
  (t) => [index("change_requests_project_idx").on(t.projectId)],
);

// Actual cost per project: partner pay, model use, people, tools. Price − cost = real margin.
export const projectCosts = pgTable(
  "project_costs",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    projectId: uuid("project_id").notNull().references(() => projects.id, { onDelete: "cascade" }),
    // partner, model, human, tool
    kind: text("kind").notNull(),
    amountEur: integer("amount_eur").notNull(),
    note: text("note"),
    jobId: uuid("job_id"),
    createdAt: createdAt(),
  },
  (t) => [index("project_costs_project_idx").on(t.projectId), uniqueIndex("project_costs_job_idx").on(t.jobId)],
);

/* ───────────── Contracts, money and messages (step 8, doc 15 §6ج) ───────────── */

// Our own company data on contracts and invoices. One row ("main"); filled in the cockpit once the business is registered.
export const companyProfile = pgTable("company_profile", {
  id: text("id").primaryKey().default("main"),
  legalName: text("legal_name"),
  vatId: text("vat_id"),
  taxCode: text("tax_code"),
  address: text("address"),
  country: text("country").notNull().default("IT"),
  iban: text("iban"),
  bic: text("bic"),
  email: text("email"),
  // invoices get legal numbers only when the business is registered; before that only payment requests exist
  registered: boolean("registered").notNull().default(false),
  // online payment (card, Apple/Google Pay) up to this total per request; above it the customer pays by bank transfer
  onlinePayMaxEur: integer("online_pay_max_eur").notNull().default(1000),
  updatedAt: updatedAt(),
});

// A contract built from the clause library of a country pack. The text is frozen at creation (what was signed).
export const contracts = pgTable(
  "contracts",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    // customer (service + DPA), partner (framework: NDA, sub-processing, non-circumvention, white-label)
    kind: text("kind").notNull(),
    orgId: uuid("org_id").references(() => organizations.id, { onDelete: "cascade" }),
    partnerId: uuid("partner_id").references(() => partners.id, { onDelete: "cascade" }),
    orderId: uuid("order_id"),
    jurisdiction: text("jurisdiction").notNull(),
    language: text("language").notNull(),
    templateVersion: text("template_version").notNull(),
    // false until a lawyer of that country reviewed the template (shown in the cockpit)
    reviewed: boolean("reviewed").notNull().default(false),
    title: text("title").notNull(),
    body: text("body").notNull(),
    // clauses that need their own approval (Italy: art. 1341-1342 c.c.; Cassazione 20945/2026 says a tick is not enough)
    onerous: jsonb("onerous").$type<{ id: string; title: string }[]>().notNull().default([]),
    // the one-page summary Javad approves: what we give, what we get, money, dates, risks
    summary: jsonb("summary").$type<{ give: string[]; get: string[]; money: string[]; risks: string[] }>().notNull(),
    amountEur: integer("amount_eur").notNull().default(0),
    monthlyEur: integer("monthly_eur").notNull().default(0),
    depositEur: integer("deposit_eur").notNull().default(0),
    // sent → signed (both OTP steps done) | cancelled
    status: text("status").notNull().default("sent"),
    approvedBy: text("approved_by"),
    signerName: text("signer_name"),
    signerEmail: text("signer_email"),
    // evidence of the simple electronic signature (eIDAS art. 3(10)): text hash, times of both codes, ip, browser
    evidence: jsonb("evidence").$type<{ hash: string; signedAt?: string; clausesAt?: string; ip?: string | null; ua?: string | null; answers?: Record<string, boolean> }>(),
    signedAt: timestamp("signed_at", { withTimezone: true }),
    createdBy: text("created_by").notNull(),
    createdAt: createdAt(),
  },
  (t) => [index("contracts_org_idx").on(t.orgId), index("contracts_partner_idx").on(t.partnerId)],
);

// One-time codes for signing (hash only; 15 minutes; 5 tries).
export const signatureCodes = pgTable("signature_codes", {
  id: uuid("id").primaryKey().defaultRandom(),
  contractId: uuid("contract_id").notNull().references(() => contracts.id, { onDelete: "cascade" }),
  // sign (the contract) or clauses (the specific approval)
  step: text("step").notNull(),
  codeHash: text("code_hash").notNull(),
  email: text("email").notNull(),
  attempts: integer("attempts").notNull().default(0),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  usedAt: timestamp("used_at", { withTimezone: true }),
  createdAt: createdAt(),
});

// Payment request first, legal invoice when paid (Italy: services are invoiced at payment). One row for both.
export const invoices = pgTable(
  "invoices",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    orgId: uuid("org_id").notNull().references(() => organizations.id, { onDelete: "cascade" }),
    // deposit, milestone, subscription
    kind: text("kind").notNull(),
    contractId: uuid("contract_id"),
    orderId: uuid("order_id"),
    projectId: uuid("project_id"),
    milestoneId: uuid("milestone_id"),
    subscriptionId: uuid("subscription_id"),
    // "2026-11" for a subscription month (one request per month)
    period: text("period"),
    title: text("title").notNull(),
    netEur: numeric("net_eur", { precision: 12, scale: 2, mode: "number" }).notNull(),
    vatRate: numeric("vat_rate", { precision: 5, scale: 2, mode: "number" }).notNull(),
    vatEur: numeric("vat_eur", { precision: 12, scale: 2, mode: "number" }).notNull(),
    totalEur: numeric("total_eur", { precision: 12, scale: 2, mode: "number" }).notNull(),
    currency: text("currency").notNull().default("EUR"),
    // reverse charge or other legal wording from the country pack
    vatNote: text("vat_note"),
    // what the customer writes in the transfer, so we can match it
    reference: text("reference").notNull().unique(),
    // requested → paid → issued (legal invoice number, e-invoice sent) | cancelled
    status: text("status").notNull().default("requested"),
    number: text("number").unique(),
    dueAt: timestamp("due_at", { withTimezone: true }).notNull(),
    paidAt: timestamp("paid_at", { withTimezone: true }),
    issuedAt: timestamp("issued_at", { withTimezone: true }),
    // 0 none, 1 before due, 2 one day late, 3 a week late (interest), 4 two weeks late (pause warning)
    reminderLevel: integer("reminder_level").notNull().default(0),
    // e-invoice adapter that issued it (manual, sdi provider later) and its id there
    provider: text("provider"),
    providerId: text("provider_id"),
    // how the money came: bank_transfer (marked by hand), online (customer paid on the payment page), saved (card on file charged)
    paidVia: text("paid_via"),
    // payment adapter (stripe …) and its payment id, so a refund or dispute can be found
    payProvider: text("pay_provider"),
    payRef: text("pay_ref"),
    // last automatic charge of a saved card that failed (the customer gets a pay link; dunning continues)
    chargeFailedAt: timestamp("charge_failed_at", { withTimezone: true }),
    // money back after a cancellation (order loop B, 2026-12-26): due (Javad sends a bank transfer) → pending → succeeded | failed
    refundStatus: text("refund_status"),
    refundEur: numeric("refund_eur", { precision: 12, scale: 2, mode: "number" }),
    refundRef: text("refund_ref"),
    refundedAt: timestamp("refunded_at", { withTimezone: true }),
    createdAt: createdAt(),
  },
  (t) => [index("invoices_org_idx").on(t.orgId, t.status), uniqueIndex("invoices_sub_period_idx").on(t.subscriptionId, t.period), uniqueIndex("invoices_milestone_idx").on(t.milestoneId)],
);

// A customer's card or account saved at the payment page (with their consent) for the next milestones and monthly fees.
// Only the payment company's ids are stored here, never card numbers.
export const paymentMethods = pgTable(
  "payment_methods",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    orgId: uuid("org_id").notNull().references(() => organizations.id, { onDelete: "cascade" }),
    provider: text("provider").notNull(),
    customerRef: text("customer_ref").notNull(),
    methodRef: text("method_ref").notNull(),
    // "Visa •••• 4242", "SEPA •••• 3000"
    label: text("label"),
    // active | removed
    status: text("status").notNull().default("active"),
    // the box the customer ticked on our pay page: exact sentence, version, when, from where (card network rules)
    consent: jsonb("consent").$type<{ text: string; at: string; ip?: string | null }>(),
    createdAt: createdAt(),
    removedAt: timestamp("removed_at", { withTimezone: true }),
  },
  (t) => [index("payment_methods_org_idx").on(t.orgId, t.status), uniqueIndex("payment_methods_ref_idx").on(t.provider, t.methodRef)],
);

// Every message from a payment company (webhook), once: duplicates are ignored, unmatched ones reach Javad.
export const paymentEvents = pgTable(
  "payment_events",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    provider: text("provider").notNull(),
    eventId: text("event_id").notNull(),
    kind: text("kind").notNull(),
    invoiceId: uuid("invoice_id"),
    // done | unmatched | amount_mismatch | ignored
    outcome: text("outcome").notNull(),
    detail: jsonb("detail").$type<Record<string, unknown>>(),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex("payment_events_ref_idx").on(t.provider, t.eventId)],
);

// Every message to someone outside: customer, partner, lead. Sent by the worker when a mailer is set; otherwise visible in the cockpit outbox.
export const notifications = pgTable(
  "notifications",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    // customer, partner, lead
    audience: text("audience").notNull(),
    orgId: uuid("org_id").references(() => organizations.id, { onDelete: "cascade" }),
    partnerId: uuid("partner_id").references(() => partners.id, { onDelete: "cascade" }),
    email: text("email").notNull(),
    locale: text("locale").notNull(),
    template: text("template").notNull(),
    subject: text("subject").notNull(),
    body: text("body").notNull(),
    // transactional (always) or marketing (only with confirmed consent, with unsubscribe)
    kind: text("kind").notNull().default("transactional"),
    unsubscribeUrl: text("unsubscribe_url"),
    // a room email: "reply to this email" lands in the room (src/server/inbound-email.ts)
    replyTo: text("reply_to"),
    // the event that caused it: one message per event and template
    eventId: integer("event_id"),
    // queued → sent | failed
    status: text("status").notNull().default("queued"),
    attempts: integer("attempts").notNull().default(0),
    error: text("error"),
    sentAt: timestamp("sent_at", { withTimezone: true }),
    createdAt: createdAt(),
  },
  (t) => [index("notifications_status_idx").on(t.status, t.createdAt), uniqueIndex("notifications_event_idx").on(t.eventId, t.template, t.email)],
);

// "Set your password" links for new customers and partners (hash only; 7 days).
export const inviteTokens = pgTable("invite_tokens", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: text("user_id").notNull().references(() => user.id, { onDelete: "cascade" }),
  tokenHash: text("token_hash").notNull().unique(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  usedAt: timestamp("used_at", { withTimezone: true }),
  createdAt: createdAt(),
});

/* ───────────── Step 9: orchestrator, agents, daily brief, improvement loop ───────────── */

// Every scheduled job run (orchestrator): status, duration and error, for the cockpit and the daily brief.
export const jobRuns = pgTable(
  "job_runs",
  {
    id: bigserial("id", { mode: "number" }).primaryKey(),
    job: text("job").notNull(),
    startedAt: timestamp("started_at", { withTimezone: true }).notNull().defaultNow(),
    finishedAt: timestamp("finished_at", { withTimezone: true }),
    ok: boolean("ok"),
    result: jsonb("result").$type<unknown>(),
    error: text("error"),
  },
  (t) => [index("job_runs_job_idx").on(t.job, t.startedAt)],
);

// Javad's switches per agent (the agents themselves, KPIs and default budgets live in Git: src/config/agents.ts).
export const agentSettings = pgTable("agent_settings", {
  agent: text("agent").primaryKey(),
  enabled: boolean("enabled").notNull().default(true),
  // € per month; null = the default from the registry
  budgetEur: integer("budget_eur"),
  // set when the budget is used up: the agent rests until then
  pausedUntil: timestamp("paused_until", { withTimezone: true }),
  note: text("note"),
  updatedAt: updatedAt(),
});

// The daily brief (and later weekly ones): stored, so there is a history and the cockpit can show it.
export const reports = pgTable(
  "reports",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    kind: text("kind").notNull(),
    day: text("day").notNull(),
    verdict: text("verdict").notNull(),
    body: jsonb("body").$type<Record<string, unknown>>().notNull(),
    text: text("text").notNull(),
    sentAt: timestamp("sent_at", { withTimezone: true }),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex("reports_kind_day_idx").on(t.kind, t.day)],
);

// Improvement loop (principle 2): goal metric → experiment → measure → adopt + lesson.
export const experiments = pgTable("experiments", {
  id: uuid("id").primaryKey().defaultRandom(),
  key: text("key").notNull().unique(),
  // agent id or area (outreach, checkup, hub, …)
  area: text("area").notNull(),
  hypothesis: text("hypothesis").notNull(),
  // what counts as success for one subject, e.g. "prospect replies within 14 days"
  metric: text("metric").notNull(),
  // what must not get worse, e.g. "opt-outs"
  guardrail: text("guardrail"),
  variants: jsonb("variants").$type<{ id: string; description: string }[]>().notNull(),
  minSample: integer("min_sample").notNull().default(30),
  // a subject without success after this many days counts as a failure
  windowDays: integer("window_days").notNull().default(21),
  // running → ready (enough data) → adopted | rejected | stopped
  status: text("status").notNull().default("running"),
  winner: text("winner"),
  result: jsonb("result").$type<Record<string, unknown>>(),
  createdBy: text("created_by").notNull(),
  decidedBy: text("decided_by"),
  decidedAt: timestamp("decided_at", { withTimezone: true }),
  createdAt: createdAt(),
});

export const experimentSubjects = pgTable(
  "experiment_subjects",
  {
    experimentId: uuid("experiment_id").notNull().references(() => experiments.id, { onDelete: "cascade" }),
    subjectId: text("subject_id").notNull(),
    variant: text("variant").notNull(),
    success: boolean("success"),
    guardrailHit: boolean("guardrail_hit").notNull().default(false),
    assignedAt: timestamp("assigned_at", { withTimezone: true }).notNull().defaultNow(),
    outcomeAt: timestamp("outcome_at", { withTimezone: true }),
  },
  (t) => [primaryKey({ columns: [t.experimentId, t.subjectId] })],
);

// What the company learned: from experiments, rejected drafts, closed projects. Agents read the active ones.
export const lessons = pgTable(
  "lessons",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    area: text("area").notNull(),
    text: text("text").notNull(),
    // experiment:<id> | rejection:<content id> | manual
    source: text("source").notNull(),
    evidence: jsonb("evidence").$type<Record<string, unknown>>().notNull().default({}),
    active: boolean("active").notNull().default(true),
    createdAt: createdAt(),
  },
  (t) => [index("lessons_area_idx").on(t.area, t.active)],
);

// Weekly customer health (churn early warning): 0-100, red < 40, watch < 70.
export const customerHealth = pgTable(
  "customer_health",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    orgId: uuid("org_id").notNull().references(() => organizations.id, { onDelete: "cascade" }),
    week: text("week").notNull(),
    score: integer("score").notNull(),
    band: text("band").notNull(),
    signals: jsonb("signals").$type<Record<string, unknown>>().notNull(),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex("customer_health_org_week_idx").on(t.orgId, t.week)],
);

/* ───────────── Cockpit (step 10) ───────────── */

// Javad's switches outside the agent registry: orchestrator jobs ("job:<id>"), market filters ("filter:<CC>:<NACE>")
// and the emergency stop ("stop:all"). A missing row means the default (on; filters undecided).
export const switches = pgTable("switches", {
  id: text("id").primaryKey(),
  enabled: boolean("enabled").notNull(),
  note: text("note"),
  updatedBy: text("updated_by").notNull(),
  updatedAt: updatedAt(),
});

/* ───────────── Customer journey (marketplace lessons, 2026-10-25) ───────────── */

// "Not satisfied" in the chat: free fix by the same partner → another partner → Javad. Each step has a deadline.
export const complaints = pgTable(
  "complaints",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    orgId: uuid("org_id").notNull().references(() => organizations.id, { onDelete: "cascade" }),
    projectId: uuid("project_id").references(() => projects.id, { onDelete: "cascade" }),
    milestoneId: uuid("milestone_id"),
    text: text("text").notNull(),
    // fix, swap, founder
    step: text("step").notNull(),
    // open, resolved
    status: text("status").notNull().default("open"),
    // the job doing this step's work (fix or swap)
    jobId: uuid("job_id"),
    dueAt: timestamp("due_at", { withTimezone: true }).notNull(),
    resolvedAt: timestamp("resolved_at", { withTimezone: true }),
    resolvedBy: text("resolved_by"),
    note: text("note"),
    createdAt: createdAt(),
  },
  (t) => [index("complaints_org_idx").on(t.orgId, t.status)],
);

/* ───────────── Monthly service, supply and losses (gap audit 2026-10-25b) ───────────── */

// What a subscription costs us each month: partner check-ups, tools, usage (voice minutes, model use). Estimates
// come from the package; an actual figure for the same label and month replaces the estimate.
export const serviceCosts = pgTable(
  "service_costs",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    orgId: uuid("org_id").notNull().references(() => organizations.id, { onDelete: "cascade" }),
    subscriptionId: uuid("subscription_id").notNull().references(() => subscriptions.id, { onDelete: "cascade" }),
    period: text("period").notNull(),
    // partner, tool, usage, other
    kind: text("kind").notNull(),
    label: text("label").notNull(),
    amountEur: numeric("amount_eur", { precision: 10, scale: 2, mode: "number" }).notNull(),
    // estimate (from the package) or actual (bill, partner payout)
    source: text("source").notNull(),
    jobId: uuid("job_id"),
    createdBy: text("created_by").notNull(),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex("service_costs_line_idx").on(t.subscriptionId, t.period, t.label, t.source), index("service_costs_org_idx").on(t.orgId, t.period)],
);

// A skill nobody can do right now: a recruiting post draft and look-alike people to invite. Closed when a partner with it starts.
export const supplyGaps = pgTable(
  "supply_gaps",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    skill: text("skill").notNull(),
    language: text("language"),
    country: text("country"),
    jobId: uuid("job_id"),
    post: text("post").notNull(),
    // partner ids of earlier applicants with this skill worth inviting again
    candidates: jsonb("candidates").$type<string[]>().notNull().default([]),
    invitedAt: timestamp("invited_at", { withTimezone: true }),
    // open, closed
    status: text("status").notNull().default("open"),
    closedAt: timestamp("closed_at", { withTimezone: true }),
    createdAt: createdAt(),
  },
  (t) => [index("supply_gaps_status_idx").on(t.status, t.skill)],
);

/* ───────────── Hosting without a server disk or worker (Vercel test phase, 2026-11-20) ───────────── */

const bytea = customType<{ data: Uint8Array; driverData: Buffer }>({
  dataType: () => "bytea",
  toDriver: (v) => Buffer.from(v),
  fromDriver: (v) => new Uint8Array(v),
});

/** File bytes for STORAGE_PROVIDER=database (src/providers/storage/database.ts): hosts without a disk. */
export const fileBlobs = pgTable("file_blobs", {
  key: text("key").primaryKey(),
  bytes: bytea("bytes").notNull(),
  createdAt: createdAt(),
});

/** Short leases so only one copy of the background tick runs at a time (src/server/tick.ts). */
export const leases = pgTable("leases", {
  name: text("name").primaryKey(),
  until: timestamp("until", { withTimezone: true }).notNull(),
  holder: text("holder").notNull(),
});

/* ───────────── Media engine (doc 11: newsletter as the hub, LinkedIn + YouTube feed it) ───────────── */

// One piece of our own media: a LinkedIn post for the Legend Partner company page, a short YouTube script he records, or a weekly
// newsletter issue. Written by the media agent each Monday, approved by Javad (phone or cockpit), then published at
// its slot: through a posting provider, or handed to Javad as a one-tap post when the channel has no free API.
// Our own marketing text, no personal data and no org_id.
export const mediaPosts = pgTable(
  "media_posts",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    // linkedin | youtube | newsletter
    channel: text("channel").notNull(),
    // ISO week the agent wrote it for, e.g. 2026-W48; position orders the week's pieces per channel
    week: text("week").notNull(),
    position: integer("position").notNull().default(0),
    // news (source + our impact take) | pain (a sector problem) | build (building the company with agents, in public) | digest
    theme: text("theme").notNull(),
    lang: text("lang").notNull(),
    industry: text("industry"),
    country: text("country"),
    title: text("title").notNull(),
    // the company-page version ("we")
    body: text("body").notNull(),
    // the same post in Javad's first-person founder voice for his personal profile (Javad 2026-11-28: every LinkedIn post goes
    // out on BOTH the company page and his profile; personal posts reach far more people than a new page with 0 followers)
    bodyPersonal: text("body_personal"),
    // Persian translation for Javad's review; never published
    bodyFa: text("body_fa"),
    sourceUrl: text("source_url"),
    sourceTitle: text("source_title"),
    // picture shown with the post (LinkedIn and the site's media page); a path under /public or a full URL
    imageUrl: text("image_url"),
    // where the piece sends people: newsletter | checkup
    cta: text("cta").notNull().default("newsletter"),
    // draft → approved → handed (waits for Javad to post) → posted | sent (newsletter) ; rejected | skipped
    status: text("status").notNull().default("draft"),
    scheduledFor: timestamp("scheduled_for", { withTimezone: true }),
    // provider that published it, its id or the one-tap link, and when
    publisher: text("publisher"),
    publishedRef: text("published_ref"),
    publishedAt: timestamp("published_at", { withTimezone: true }),
    // the post on Javad's profile (the company-page post is published_ref), reported by our posting agent
    publishedProfileRef: text("published_profile_ref"),
    recipients: integer("recipients").notNull().default(0),
    decidedBy: text("decided_by"),
    decidedAt: timestamp("decided_at", { withTimezone: true }),
    note: text("note"),
    // written by the AI model or by the rule-based fallback (hub research)
    writer: text("writer").notNull().default("ai"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [uniqueIndex("media_posts_week_idx").on(t.week, t.channel, t.lang, t.position), index("media_posts_status_idx").on(t.status, t.scheduledFor)],
);

// Weekly reach of our social accounts (Javad 2026-11-28: first 4 company-page posts = 75 impressions, 0 followers). LinkedIn gives
// no free analytics API, so the numbers are read from LinkedIn analytics once a week (by Javad or an agent in his browser) and
// recorded in Cockpit › Media. Aggregate public numbers only; no personal data.
export const socialStats = pgTable(
  "social_stats",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    // Monday (Rome date) of the week the numbers cover
    week: text("week").notNull(),
    // linkedin-page | linkedin-personal | facebook | instagram
    account: text("account").notNull(),
    impressions: integer("impressions").notNull().default(0),
    // followers at the end of the week (total, not new)
    followers: integer("followers").notNull().default(0),
    reactions: integer("reactions").notNull().default(0),
    comments: integer("comments").notNull().default(0),
    clicks: integer("clicks").notNull().default(0),
    posts: integer("posts").notNull().default(0),
    recordedBy: text("recorded_by"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [uniqueIndex("social_stats_week_idx").on(t.week, t.account)],
);

/* ───────────── Solutions radar (Javad 2026-11-24: daily new products → problem, industries, resell / build / ignore) ───────────── */

// One new product or technology news item the radar read. The agent says what problem it solves, for which industries
// (NACE) and processes (APQC), and whether we should resell it, build our own, or ignore it. Javad keeps or dismisses
// the proposals; a kept one feeds a LinkedIn post, the matching hubs' news and the marketplace candidate list.
// Public information and our own analysis only: no personal data, no org_id.
export const radarItems = pgTable(
  "radar_items",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    // Rome date of the run that found it
    day: text("day").notNull(),
    source: text("source").notNull(),
    url: text("url").notNull().unique(),
    title: text("title").notNull(),
    publishedAt: timestamp("published_at", { withTimezone: true }),
    // the feed's own short description (analysis input only, never published)
    summary: text("summary").notNull().default(""),
    // analysis (null until the agent looked at it)
    maker: text("maker"),
    problem: text("problem"),
    useCase: text("use_case"),
    industries: jsonb("industries").$type<{ nace: string; name: string }[]>().notNull().default([]),
    processes: jsonb("processes").$type<string[]>().notNull().default([]),
    // resell (partner / white-label / reseller) | build (our own version with partners) | ignore
    decision: text("decision"),
    why: text("why"),
    // 1–5: how well it fits what our customers need and what we can sell
    fit: integer("fit"),
    effort: text("effort"),
    // our impact take per language (en always; it, de, fa when written) for hubs and the newsletter
    takeaway: jsonb("takeaway").$type<Record<string, string>>().notNull().default({}),
    // an English LinkedIn post about it, and a Persian summary for Javad
    linkedin: text("linkedin"),
    summaryFa: text("summary_fa"),
    // ai | rules (no model: listed but not analysed)
    analyzer: text("analyzer"),
    // new → proposed (asks Javad) | ignored (agent) | unreviewed (no model) → shortlisted | dismissed
    status: text("status").notNull().default("new"),
    mediaPostId: uuid("media_post_id"),
    decidedBy: text("decided_by"),
    decidedAt: timestamp("decided_at", { withTimezone: true }),
    note: text("note"),
    createdAt: createdAt(),
  },
  (t) => [index("radar_items_status_idx").on(t.status, t.day)],
);

/* ───────────── Company persona = the company's brain (doc 00 §10, Javad 2026-12-05) ───────────── */
// One persona per organization: the living "company brain" every service module reads and writes. Persona #0 is our
// own company (the internal org). Service-agnostic: a module is a row in src/config/persona-modules.ts, not a table.
// Private customer data: org_id on every row (RLS with slice D).

export const personas = pgTable(
  "personas",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    orgId: uuid("org_id").notNull().references(() => organizations.id, { onDelete: "cascade" }),
    // seed (from public data or the check-up) → claimed (customer saw and confirmed it) → active (a paid module writes to it)
    stage: text("stage").notNull().default("seed"),
    // where the first facts came from: company_page | checkup | manual | internal
    seededFrom: text("seeded_from").notNull().default("manual"),
    // short description of the company in its own words (per language), editable by the customer
    summary: jsonb("summary").$type<Record<string, string>>().notNull().default({}),
    // NACE code and EU size class (micro | small | medium | large), when known
    nace: text("nace"),
    sizeClass: text("size_class"),
    // goes up by one with every fact added or changed: other personas and agents can ask "what changed since v12"
    version: integer("version").notNull().default(1),
    demo: boolean("demo").notNull().default(false),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [uniqueIndex("personas_org_idx").on(t.orgId)],
);

// One typed fact about the company. Never edited in place: a change adds a new row that supersedes the old one, so
// the history stays (who said what, when, from which source, under which legal basis).
export const personaFacts = pgTable(
  "persona_facts",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    orgId: uuid("org_id").notNull().references(() => organizations.id, { onDelete: "cascade" }),
    personaId: uuid("persona_id").notNull().references(() => personas.id, { onDelete: "cascade" }),
    // section of the company brain (AREAS in src/config/persona-modules.ts): profile, people, money, contracts, suppliers …
    area: text("area").notNull(),
    // kind inside the area: cost, contract, supplier, tool, process, goal, decision, offer, pain, customer_type …
    kind: text("kind").notNull(),
    title: text("title").notNull(),
    detail: text("detail"),
    // structured part (amounts, parties, terms); free shape per kind
    data: jsonb("data").$type<Record<string, unknown>>().notNull().default({}),
    // € per month (costs) or per year (contracts) when the fact is about money
    amountEur: integer("amount_eur"),
    // a date that matters: contract end / notice deadline / renewal; the renewal watcher reads it
    dueAt: timestamp("due_at", { withTimezone: true }),
    // customer | checkup | company_page | user:<id> | agent:<id> | module:<id>
    source: text("source").notNull(),
    // GDPR basis for holding it: contract | consent | legitimate_interest | public
    basis: text("basis").notNull().default("contract"),
    // suggested (read from the customer's website or files, waits for the customer) → active | rejected; active → superseded | removed
    status: text("status").notNull().default("active"),
    // private (only the company and its services) | public (the company's Persona may say it to anyone: site, Marketplace, AI assistants)
    visibility: text("visibility").notNull().default("private"),
    supersedes: uuid("supersedes"),
    // the renewal alert for dueAt went out (once per fact)
    remindedAt: timestamp("reminded_at", { withTimezone: true }),
    createdBy: text("created_by").notNull(),
    createdAt: createdAt(),
  },
  (t) => [index("persona_facts_org_idx").on(t.orgId, t.area, t.status), index("persona_facts_due_idx").on(t.dueAt)],
);

// What the customer gave its Persona to learn from (2026-12-12): its website, a file or pasted text. The Persona reads
// it and SUGGESTS facts; the customer keeps or drops each one. Files the reader cannot open go to our team (1 working day).
export const personaIntakes = pgTable(
  "persona_intakes",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    orgId: uuid("org_id").notNull().references(() => organizations.id, { onDelete: "cascade" }),
    personaId: uuid("persona_id").notNull().references(() => personas.id, { onDelete: "cascade" }),
    // website | text | file
    kind: text("kind").notNull(),
    // website address or file name (never the pasted text itself)
    label: text("label").notNull(),
    fileKey: text("file_key"),
    // done (facts suggested) | team (our team reads it, request kind file) | failed
    status: text("status").notNull().default("done"),
    // ai | rules | team
    readBy: text("read_by").notNull().default("rules"),
    suggested: integer("suggested").notNull().default(0),
    error: text("error"),
    requestId: uuid("request_id"),
    createdBy: text("created_by").notNull(),
    createdAt: createdAt(),
  },
  (t) => [index("persona_intakes_org_idx").on(t.orgId, t.createdAt)],
);

// The customer's own people (and agents working for them): who does what, who reports to whom.
// The Brain's links to the company's other apps (Javad 2026-12-15: "it must connect to Slack, Gmail and other software,
// both ways"). One row per connected app: mailbox (Gmail …), team chat (Slack …), a webhook out, or the Persona API.
// Tokens are sealed (src/server/secret-box.ts), never stored in plain text.
export const brainConnections = pgTable(
  "brain_connections",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    orgId: uuid("org_id").notNull().references(() => organizations.id, { onDelete: "cascade" }),
    // mailbox | team_chat | webhook | api
    connector: text("connector").notNull(),
    // vendor behind it (gmail, slack …) or "ours" for webhook/api
    provider: text("provider").notNull(),
    // in (the app feeds the Brain) | out (the Brain tells the app) | both
    direction: text("direction").notNull().default("both"),
    // pending (sign-in not finished) | connected | error | off
    status: text("status").notNull().default("pending"),
    // what the company sees: mailbox address, Slack workspace, webhook host, key prefix
    label: text("label").notNull().default(""),
    secret: text("secret"),
    config: jsonb("config").$type<Record<string, unknown>>().notNull().default({}),
    lastSyncAt: timestamp("last_sync_at", { withTimezone: true }),
    lastError: text("last_error"),
    createdBy: text("created_by").notNull(),
    createdAt: createdAt(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("brain_connections_org_idx").on(t.orgId)],
);

// What a connected app brought in (an email's sender + subject, a Slack message, a record pushed through the API):
// linked, not copied in full. The Brain lists them and turns patterns into suggested facts.
export const brainItems = pgTable(
  "brain_items",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    orgId: uuid("org_id").notNull().references(() => organizations.id, { onDelete: "cascade" }),
    connectionId: uuid("connection_id").notNull().references(() => brainConnections.id, { onDelete: "cascade" }),
    // email | message | record
    kind: text("kind").notNull(),
    title: text("title").notNull(),
    detail: text("detail"),
    // who it is from: an email domain or a channel, never a full address
    who: text("who"),
    // link back to the original in its own app
    ref: text("ref"),
    extId: text("ext_id").notNull(),
    at: timestamp("at", { withTimezone: true }).notNull(),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex("brain_items_ext_idx").on(t.connectionId, t.extId), index("brain_items_org_idx").on(t.orgId, t.at)],
);

export const personaPeople = pgTable(
  "persona_people",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    orgId: uuid("org_id").notNull().references(() => organizations.id, { onDelete: "cascade" }),
    personaId: uuid("persona_id").notNull().references(() => personas.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    role: text("role").notNull(),
    // human | agent
    kind: text("kind").notNull().default("human"),
    // linked dashboard login, when the person has one
    userId: text("user_id").references(() => user.id, { onDelete: "set null" }),
    managerId: uuid("manager_id"),
    // may decide on tasks suggested to their team (EU AI Act: the brain suggests, a person decides)
    isManager: boolean("is_manager").notNull().default(false),
    active: boolean("active").notNull().default(true),
    createdAt: createdAt(),
  },
  (t) => [index("persona_people_org_idx").on(t.orgId)],
);

// Work inside the customer's company. The brain only SUGGESTS who should do what; a manager accepts, changes or
// drops it (AI Act Annex III 4(b): task allocation to workers is high-risk, so no automatic assignment or scoring).
export const personaTasks = pgTable(
  "persona_tasks",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    orgId: uuid("org_id").notNull().references(() => organizations.id, { onDelete: "cascade" }),
    personaId: uuid("persona_id").notNull().references(() => personas.id, { onDelete: "cascade" }),
    // the service module that suggested it (MODULES in src/config/persona-modules.ts)
    module: text("module").notNull(),
    title: text("title").notNull(),
    why: text("why"),
    // suggested assignee (null = the manager picks)
    assigneeId: uuid("assignee_id").references(() => personaPeople.id, { onDelete: "set null" }),
    // suggested (by the brain) → open (a manager accepted) → done | dropped
    status: text("status").notNull().default("suggested"),
    suggestedBy: text("suggested_by").notNull(),
    decidedBy: text("decided_by"),
    decidedAt: timestamp("decided_at", { withTimezone: true }),
    dueAt: timestamp("due_at", { withTimezone: true }),
    doneAt: timestamp("done_at", { withTimezone: true }),
    createdAt: createdAt(),
  },
  (t) => [index("persona_tasks_org_idx").on(t.orgId, t.status)],
);

// Which modules a company uses or asked for. Global availability is a switch (persona-module:<id>) in Cockpit › Company brains.
export const personaModules = pgTable(
  "persona_modules",
  {
    orgId: uuid("org_id").notNull().references(() => organizations.id, { onDelete: "cascade" }),
    module: text("module").notNull(),
    // interested (asked from the company brain) | active (paid or free and in use) | paused
    state: text("state").notNull(),
    requestId: uuid("request_id"),
    subscriptionId: uuid("subscription_id").references(() => subscriptions.id, { onDelete: "set null" }),
    since: timestamp("since", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: updatedAt(),
  },
  (t) => [primaryKey({ columns: [t.orgId, t.module] })],
);

/* ───────────── Site visitors (Javad 2026-12-11): what we learn about each visitor, for personalisation and marketing ───────────── */

// Free-check funnel (Javad 2026-12-31): anonymous daily counts of how many visitors open the free company check and
// how many get a result. A number per day and step, nothing about the person, so no consent is needed.
export const funnelDays = pgTable(
  "funnel_days",
  {
    day: text("day").notNull(),
    step: text("step").notNull(),
    n: integer("n").notNull().default(0),
  },
  (t) => [primaryKey({ columns: [t.day, t.step] })],
);

// One row per browser that accepted all cookies, or that we recognise (email link, "remember me", login). Nothing is
// stored for visitors who only allowed necessary cookies. The company (CRM) is the prospect row it links to; the person
// becomes a lead only through the normal capture with consent. Anonymous rows are deleted after 13 months (retention.ts).
export const visitors = pgTable(
  "visitors",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    // "all" (cookie banner) or "remember" (pressed "remember me" after the check) or "link" (arrived from our email)
    basis: text("basis").notNull(),
    level: integer("level").notNull().default(0),
    country: text("country"),
    industry: text("industry"),
    companyName: text("company_name"),
    vat: text("vat"),
    vatStatus: text("vat_status"),
    prospectId: uuid("prospect_id").references(() => prospects.id, { onDelete: "set null" }),
    leadId: uuid("lead_id").references(() => leads.id, { onDelete: "set null" }),
    orgId: uuid("org_id").references(() => organizations.id, { onDelete: "set null" }),
    locale: text("locale"),
    needs: text("needs").array().notNull().default(sql`'{}'::text[]`),
    terms: text("terms").array().notNull().default(sql`'{}'::text[]`),
    // first-touch and later sources: utm source/campaign, referrer host, our own ?from= tags
    sources: text("sources").array().notNull().default(sql`'{}'::text[]`),
    // last 30 pages (path + time), newest first
    pages: jsonb("pages").$type<{ p: string; at: string }[]>().notNull().default([]),
    visits: integer("visits").notNull().default(1),
    pageViews: integer("page_views").notNull().default(0),
    // what the 60-second check and the chat found (focus, needs said in chat)
    facts: jsonb("facts").$type<Record<string, unknown>>().notNull().default({}),
    firstSeenAt: timestamp("first_seen_at", { withTimezone: true }).notNull().defaultNow(),
    lastSeenAt: timestamp("last_seen_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("visitors_last_seen_idx").on(t.lastSeenAt), index("visitors_prospect_idx").on(t.prospectId), index("visitors_industry_idx").on(t.industry, t.country)],
);

/* ───────────── Industry catalogue (Javad 2026-12-11): taxonomy and industry × country sites are data, not code ───────────── */

// Standard classifications we tag everything with (doc 13): NACE Rev. 2.1 (sections → divisions → groups → classes) and
// APQC PCF categories. Imported on deploy from data/taxonomy/*.json; names per language (English always present).
export const taxonomyNodes = pgTable(
  "taxonomy_nodes",
  {
    scheme: text("scheme").notNull(),
    code: text("code").notNull(),
    parent: text("parent"),
    level: integer("level").notNull(),
    name: jsonb("name").$type<Record<string, string>>().notNull(),
    version: text("version").notNull(),
    updatedAt: updatedAt(),
  },
  (t) => [primaryKey({ columns: [t.scheme, t.code] }), index("taxonomy_parent_idx").on(t.scheme, t.parent)],
);

// One row per industry we know (a group of NACE classes with one name). status: idea (only in Explore, demand is
// logged) | planned (sites being prepared) | live (shown in menus) | paused. A new industry = one row from the cockpit.
export const industryRegistry = pgTable("industries", {
  slug: text("slug").primaryKey(),
  icon: text("icon").notNull().default("🏭"),
  // NACE codes with their section letter, e.g. "F43.21" (same form as research files and the radar)
  nace: text("nace").array().notNull(),
  // APQC process categories the industry's first offers work on, e.g. "3.0"
  apqc: text("apqc").array().notNull().default(sql`'{}'::text[]`),
  name: jsonb("name").$type<Record<string, string>>().notNull(),
  // words that tell the chat a visitor is in this trade, per language ("vetr|serrament")
  keywords: jsonb("keywords").$type<Record<string, string>>().notNull().default({}),
  status: text("status").notNull().default("idea"),
  sort: integer("sort").notNull().default(100),
  createdBy: text("created_by").notNull(),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

// One row per industry × country site (all on the one brand template). status: planned → researching → review → live,
// or paused. `facts` is the short preview shown before the first research page is approved; the hub factory keeps the
// research fresh every `researchEveryDays` and writes the next version to site_research.
export const industrySites = pgTable(
  "industry_sites",
  {
    industry: text("industry").notNull().references(() => industryRegistry.slug, { onUpdate: "cascade" }),
    country: text("country").notNull(),
    status: text("status").notNull().default("planned"),
    label: jsonb("label").$type<Record<string, string>>().notNull(),
    headline: jsonb("headline").$type<Record<string, string>>().notNull(),
    facts: jsonb("facts").$type<Record<string, unknown> | null>(),
    // languages the site is published in (hub locales); translations are filled by the hub factory
    locales: text("locales").array().notNull().default(sql`'{en-gb,de-de,it-it,fa-ir}'::text[]`),
    researchEveryDays: integer("research_every_days").notNull().default(30),
    nextResearchAt: timestamp("next_research_at", { withTimezone: true }),
    lastResearchAt: timestamp("last_research_at", { withTimezone: true }),
    lastError: text("last_error"),
    createdBy: text("created_by").notNull(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [primaryKey({ columns: [t.industry, t.country] })],
);

// Every research version of a site (hand-written file, research agent, translation step). The newest one is what the
// hub factory turns into pages; older versions stay for history and undo.
export const siteResearch = pgTable(
  "site_research",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    industry: text("industry").notNull(),
    country: text("country").notNull(),
    version: integer("version").notNull(),
    researchedAt: text("researched_at").notNull(),
    // file | agent | translate | cockpit
    source: text("source").notNull(),
    body: jsonb("body").$type<Record<string, unknown>>().notNull(),
    by: text("by").notNull(),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex("site_research_version_idx").on(t.industry, t.country, t.version)],
);

// Answers the AI gave for the same question (translations, classifications), so a repeat costs no quota.
export const llmCache = pgTable("llm_cache", {
  key: text("key").primaryKey(),
  agent: text("agent").notNull(),
  model: text("model").notNull(),
  text: text("text").notNull(),
  hits: integer("hits").notNull().default(0),
  createdAt: createdAt(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
});

/* ───────────── Semantic search (2026-12-11): public catalogue text with vectors, for the site, the API and the MCP server ───────────── */

// One row per public document (industry, industry × country hub, offering, published page) and language. Only text that is
// already public goes in: no customer or personal data. `lex` is a free local vector (feature hashing, always present);
// `vec` is the embedding of the chosen EMBEDDINGS_PROVIDER (`model` says which; rows of another model are re-embedded).
// Cosine similarity runs in the app: fine for a few thousand rows; move to pgvector (Neon has it) past ~20k rows.
export const searchDocs = pgTable(
  "search_docs",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    // industry | hub | offering | page
    kind: text("kind").notNull(),
    ref: text("ref").notNull(),
    locale: text("locale").notNull(),
    title: text("title").notNull(),
    body: text("body").notNull(),
    url: text("url").notNull(),
    // sha-256 of title + body: unchanged text is not embedded again
    hash: text("hash").notNull(),
    model: text("model"),
    vec: real("vec").array(),
    lex: real("lex").array().notNull(),
    updatedAt: updatedAt(),
  },
  (t) => [uniqueIndex("search_docs_ref_idx").on(t.kind, t.ref, t.locale)],
);

/* ───────────── Persona Marketplace directory (Javad 2026-12-11) ───────────── */

// A company's Persona listed in the Persona Marketplace: what it offers and what it looks for. Opt-in only: a company lists
// itself (status pending → Javad approves → live) or it is our own company (source internal). No invented companies:
// example cards on the page come from copy and are labelled "Example". Texts per language: { en: "…", it: "…" }.
export const marketplaceListings = pgTable(
  "marketplace_listings",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    slug: text("slug").notNull().unique(),
    orgId: uuid("org_id").references(() => organizations.id, { onDelete: "set null" }),
    name: text("name").notNull(),
    country: text("country").notNull(),
    // catalogue industry slug, when it is one of ours
    industry: text("industry"),
    region: text("region"),
    offers: jsonb("offers").$type<Record<string, string>[]>().notNull().default([]),
    needs: jsonb("needs").$type<Record<string, string>[]>().notNull().default([]),
    // the language the company wrote in
    locale: text("locale").notNull(),
    website: text("website"),
    // private: where requests are passed on; never shown or given to agents
    contactEmail: text("contact_email"),
    // pending (waits for Javad) | live | hidden
    status: text("status").notNull().default("pending"),
    // self (the company listed itself) | internal (our own company, persona #0)
    source: text("source").notNull().default("self"),
    consentText: text("consent_text"),
    consentAt: timestamp("consent_at", { withTimezone: true }),
    decidedAt: timestamp("decided_at", { withTimezone: true }),
    decidedBy: text("decided_by"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("marketplace_listings_status_idx").on(t.status, t.country)],
);

// A request to a listed company, from a visitor, a buyer's AI assistant (MCP) or the API. Nothing is agreed here: we pass
// it on to the listed company, which answers and approves any price or commitment itself.
export const marketplaceRequests = pgTable(
  "marketplace_requests",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    listingId: uuid("listing_id").notNull().references(() => marketplaceListings.id, { onDelete: "cascade" }),
    // the listed company's organisation, when it has one (customer data rule)
    orgId: uuid("org_id").references(() => organizations.id, { onDelete: "set null" }),
    need: text("need").notNull(),
    fromCompany: text("from_company"),
    fromEmail: text("from_email").notNull(),
    country: text("country"),
    locale: text("locale").notNull(),
    // site | mcp | api
    via: text("via").notNull(),
    // hashed caller, for the hourly cap
    who: text("who").notNull(),
    consentText: text("consent_text").notNull(),
    // new | forwarded | closed
    status: text("status").notNull().default("new"),
    forwardedAt: timestamp("forwarded_at", { withTimezone: true }),
    createdAt: createdAt(),
  },
  (t) => [index("marketplace_requests_status_idx").on(t.status, t.createdAt), index("marketplace_requests_who_idx").on(t.who, t.createdAt)],
);

/* ───────────── Dedicated solution requests (Javad 2026-12-12) ───────────── */

// A company describes a problem we do not list ("A dedicated solution for your company" on /transformation, the
// solutions page and the site chat). One row per request: the fit filter's suggestion, our answer, and the pattern
// that turns repeated requests into a catalogue product. Pre-customer data (like leads): org_id is set once the
// company becomes a customer.
export const customRequests = pgTable(
  "custom_requests",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    leadId: uuid("lead_id").references(() => leads.id, { onDelete: "set null" }),
    orgId: uuid("org_id").references(() => organizations.id, { onDelete: "set null" }),
    // needed to answer; cleared by retention when the request is closed and a year old
    email: text("email"),
    company: text("company"),
    locale: text("locale").notNull(),
    country: text("country").notNull(),
    // an industry row's slug, or "other" (then industryText says which trade)
    industry: text("industry").notNull(),
    industryText: text("industry_text"),
    // solution group id (src/config/site-structure.ts) or "other"
    area: text("area").notNull(),
    // revenue | profit | independence
    outcome: text("outcome").notNull(),
    size: text("size").notNull(),
    timing: text("timing").notNull(),
    problem: text("problem").notNull(),
    // a listed solution that already covers it (public catalogue slug)
    matchSlug: text("match_slug"),
    // fit | review | outside (suggestion), with the reasons
    verdict: text("verdict").notNull(),
    flags: text("flags").array().notNull().default(sql`'{}'::text[]`),
    pattern: text("pattern").notNull(),
    // new | diagnosis | matched | declined | won | closed
    status: text("status").notNull().default("new"),
    // fixed price of the paid diagnosis we offered (credited to the project)
    diagnosisEur: integer("diagnosis_eur"),
    reply: text("reply"),
    // hashed caller, for the hourly cap
    who: text("who").notNull(),
    consentText: text("consent_text").notNull(),
    // our promise: an answer within one working day
    dueAt: timestamp("due_at", { withTimezone: true }).notNull(),
    answeredAt: timestamp("answered_at", { withTimezone: true }),
    productizedAt: timestamp("productized_at", { withTimezone: true }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("custom_requests_status_idx").on(t.status, t.createdAt), index("custom_requests_pattern_idx").on(t.pattern), index("custom_requests_who_idx").on(t.who, t.createdAt)],
);

/* ───────────── Investors: register interest, no offer (Javad 2026-12-17/18, phase A) ───────────── */
// People and companies who want to invest in or partner with the company leave their interest on /investors.
// Nothing here is an offer of securities: no amount, price or share is asked or stored. A person answers within
// two working days (ops-watch nags after that); an answered entry loses name, email and text after a year (retention).
export const investorInterests = pgTable(
  "investor_interests",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    // strategic | angel | fund | crowd (src/server/investors.ts)
    kind: text("kind").notNull(),
    // needed to answer; cleared by retention a year after an answered entry came in
    email: text("email"),
    name: text("name"),
    company: text("company"),
    message: text("message"),
    locale: text("locale").notNull(),
    country: text("country").notNull(),
    // new | answered | closed
    status: text("status").notNull().default("new"),
    // our own note: what we answered or agreed (never shown publicly)
    note: text("note"),
    // hashed caller, for the hourly cap
    who: text("who").notNull(),
    consentText: text("consent_text").notNull(),
    demo: boolean("demo").notNull().default(false),
    // our promise: an answer within two working days
    dueAt: timestamp("due_at", { withTimezone: true }).notNull(),
    answeredAt: timestamp("answered_at", { withTimezone: true }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("investor_interests_status_idx").on(t.status, t.createdAt), index("investor_interests_who_idx").on(t.who, t.createdAt)],
);

/* ───────────── Missions and rooms: one place where companies work together (Javad 2026-12-15) ───────────── */
// One platform, three modes: a MISSION (the company's Persona and our team look for suppliers and compare offers),
// a group REQUEST room (one customer, several anonymous suppliers) and 1:1 rooms (DIRECT after a choice, PROJECT
// after an order). Our filter sits in the middle of every room: contacts hidden, prices, dates, complaints and
// attempts to go around us wait for our team, and accepting, signing and paying is always a person's own button.
// Members can be people, a company's Persona or an outside agent; messages are shaped like agent-to-agent (A2A)
// messages (parts: text, data) and missions carry A2A task states, so Personas can later talk here too.

export const missions = pgTable(
  "missions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    orgId: uuid("org_id").notNull().references(() => organizations.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    // what the company needs, in its own words (suppliers see it without the company's name)
    need: text("need").notNull(),
    // the authority limits the company set: offers above them still come, marked, and never bind anyone
    maxPriceEur: integer("max_price_eur"),
    byDate: timestamp("by_date", { withTimezone: true }),
    // A2A task state: submitted → working (looking) → input-required (offers wait for the company) → completed | canceled
    status: text("status").notNull().default("submitted"),
    roomId: uuid("room_id"),
    // the 1:1 room opened with the supplier the company chose
    chosenRoomId: uuid("chosen_room_id"),
    // outside sourcing (src/server/sourcing.ts): when it last looked outside the platform, and with which search words
    sourcedAt: timestamp("sourced_at", { withTimezone: true }),
    sourcingTerm: text("sourcing_term"),
    createdBy: text("created_by").notNull(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("missions_org_idx").on(t.orgId, t.status)],
);

// Outside sourcing (2026-12-25): companies outside our supplier list that may fit a mission nobody here fits well:
// a Persona Marketplace listing, an earlier applicant, or a business found on the map. Each carries a drafted first
// message in its language, WITHOUT the customer's name; nothing reaches the company until our team approves it.
// org_id = the customer whose mission it is (private table rule).
export const sourcingLeads = pgTable(
  "sourcing_leads",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    missionId: uuid("mission_id").notNull().references(() => missions.id, { onDelete: "cascade" }),
    orgId: uuid("org_id").notNull().references(() => organizations.id, { onDelete: "cascade" }),
    // marketplace (listing id) | applicant (partner id) | maps (website host or place link)
    source: text("source").notNull(),
    ref: text("ref").notNull(),
    name: text("name").notNull(),
    country: text("country"),
    city: text("city"),
    website: text("website"),
    phone: text("phone"),
    category: text("category"),
    fit: integer("fit").notNull(),
    why: text("why").array().notNull().default(sql`'{}'::text[]`),
    // how the first message goes once approved: marketplace (request passed on) | email (invite to apply) | phone (our team calls)
    channel: text("channel").notNull(),
    lang: text("lang").notNull(),
    draft: text("draft").notNull(),
    // proposed → approved → contacted | dismissed
    status: text("status").notNull().default("proposed"),
    decidedAt: timestamp("decided_at", { withTimezone: true }),
    decidedBy: text("decided_by"),
    contactedAt: timestamp("contacted_at", { withTimezone: true }),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex("sourcing_leads_ref_idx").on(t.missionId, t.source, t.ref), index("sourcing_leads_status_idx").on(t.status, t.createdAt)],
);

export const rooms = pgTable(
  "rooms",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    // request (1 customer, n suppliers) | direct (1:1 after a choice) | project (1:1 after an order)
    // | sale (the company sells: 1:1 with an outside buyer its buyer finder found, the buyer on the partner side as a guest)
    kind: text("kind").notNull(),
    // the customer company
    orgId: uuid("org_id").notNull().references(() => organizations.id, { onDelete: "cascade" }),
    missionId: uuid("mission_id").references(() => missions.id, { onDelete: "set null" }),
    projectId: uuid("project_id").references(() => projects.id, { onDelete: "cascade" }),
    // the supplier of a 1:1 room
    partnerId: uuid("partner_id").references(() => partners.id, { onDelete: "cascade" }),
    jobId: uuid("job_id").references(() => jobs.id, { onDelete: "set null" }),
    title: text("title").notNull(),
    // what suppliers see instead of the customer's name ("C-1A2B · installers · IT")
    customerCode: text("customer_code").notNull(),
    // open → closed (read-only)
    status: text("status").notNull().default("open"),
    lastMessageAt: timestamp("last_message_at", { withTimezone: true }),
    closedAt: timestamp("closed_at", { withTimezone: true }),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex("rooms_project_partner_idx").on(t.projectId, t.partnerId), index("rooms_org_idx").on(t.orgId, t.status), index("rooms_partner_idx").on(t.partnerId)],
);

export const roomMembers = pgTable(
  "room_members",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    roomId: uuid("room_id").notNull().references(() => rooms.id, { onDelete: "cascade" }),
    // customer | partner | us
    side: text("side").notNull(),
    // person | persona | agent (the last two are AI: their messages are labelled, EU AI Act)
    kind: text("kind").notNull().default("person"),
    // the company (customer org) or the supplier behind this member
    partnerId: uuid("partner_id").references(() => partners.id, { onDelete: "cascade" }),
    // what the other side calls this member ("Supplier A"); the real name stays with its own side and our team
    alias: text("alias").notNull(),
    // an AI member's authority: highest price it may quote, whether it may commit to a date (never to sign or pay)
    limits: jsonb("limits").$type<{ maxPriceEur?: number; mayCommit?: boolean }>().notNull().default({}),
    // invited | active | left (a supplier not chosen in a request room)
    status: text("status").notNull().default("active"),
    // the language this member reads and writes (customer: the company's language, supplier: their portal language)
    lang: text("lang"),
    lastReadAt: timestamp("last_read_at", { withTimezone: true }),
    createdAt: createdAt(),
  },
  (t) => [index("room_members_room_idx").on(t.roomId), index("room_members_partner_idx").on(t.partnerId)],
);

export const roomMessages = pgTable(
  "room_messages",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    roomId: uuid("room_id").notNull().references(() => rooms.id, { onDelete: "cascade" }),
    // the member who wrote it (null = the system)
    memberId: uuid("member_id").references(() => roomMembers.id, { onDelete: "set null" }),
    // customer | partner | us | system
    side: text("side").notNull(),
    // person | persona | agent | system
    authorKind: text("author_kind").notNull().default("person"),
    authorName: text("author_name"),
    // in a request room: a message for one supplier only (null = everyone the sender may reach)
    toMemberId: uuid("to_member_id"),
    // what the author wrote (the author's side and our team see it)
    body: text("body").notNull(),
    // what the other side reads: contacts and names hidden, or our edited version
    shown: text("shown").notNull(),
    // A2A-shaped content: [{ kind: "text", text }, { kind: "data", data: { offer | event … } }]
    parts: jsonb("parts").$type<Record<string, unknown>[]>().notNull().default([]),
    // system lines: who reads them (all | customer | partner | us)
    audience: text("audience").notNull().default("all"),
    // delivered | held (waits for our team) | rejected (never reached the other side)
    status: text("status").notNull().default("delivered"),
    // why the filter held it: contact, price, commitment, complaint, bypass, limit
    risk: text("risk").array().notNull().default(sql`'{}'::text[]`),
    // our note to the author when we did not pass it on
    note: text("note"),
    // the language it was written in, and its translations: "shown:it" / "body:en" → text (+ "!" key prefix = check)
    lang: text("lang"),
    translations: jsonb("translations").$type<Record<string, string>>().notNull().default({}),
    decidedBy: text("decided_by"),
    decidedAt: timestamp("decided_at", { withTimezone: true }),
    createdAt: createdAt(),
  },
  (t) => [index("room_messages_room_idx").on(t.roomId, t.createdAt), index("room_messages_status_idx").on(t.status, t.createdAt)],
);

// A supplier's offer in a request room: compared side by side without names; only the customer's button chooses.
export const roomOffers = pgTable(
  "room_offers",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    roomId: uuid("room_id").notNull().references(() => rooms.id, { onDelete: "cascade" }),
    memberId: uuid("member_id").notNull().references(() => roomMembers.id, { onDelete: "cascade" }),
    partnerId: uuid("partner_id").notNull().references(() => partners.id, { onDelete: "cascade" }),
    messageId: uuid("message_id").references(() => roomMessages.id, { onDelete: "set null" }),
    // the supplier's price to the customer (our margin is agreed with the supplier, not added here)
    priceEur: integer("price_eur").notNull(),
    // firm | estimate (shared terms: a firm price binds the supplier, an estimate does not)
    basis: text("basis").notNull(),
    days: integer("days").notNull(),
    scope: text("scope").notNull(),
    // check (our team looks first) → open (the customer sees it) → chosen | declined | withdrawn → ordered
    status: text("status").notNull().default("check"),
    // the customer's one-click order from a chosen offer
    orderId: uuid("order_id"),
    createdAt: createdAt(),
  },
  (t) => [index("room_offers_room_idx").on(t.roomId, t.status)],
);

/* ───────────── Guest entry: outside people into a room by link, no account (Javad 2026-12-25) ───────────── */
// An outside supplier invited into a customer's request room: by the customer (a supplier it knows), by our team, or
// after our team's call to a business found outside (sourcing). The person opens a private link, sees the need without
// the company's name, says "interested" or "not for me", confirms their email with a 6-digit code and is in the room as
// "Supplier X" (a partners row with status guest, so the room, filter, offers and translation work unchanged). An
// account is made only at the deal (status applied → our check → active, same partner, history kept).
// org_id = the customer whose room it is (private table rule). Tokens and codes are stored as hashes only.
export const guestInvites = pgTable(
  "guest_invites",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    orgId: uuid("org_id").notNull().references(() => organizations.id, { onDelete: "cascade" }),
    // the company's request (supplier guests); null for a buyer guest, who comes from a buyer-finder lead
    missionId: uuid("mission_id").references(() => missions.id, { onDelete: "cascade" }),
    roomId: uuid("room_id").notNull().references(() => rooms.id, { onDelete: "cascade" }),
    partnerId: uuid("partner_id").references(() => partners.id, { onDelete: "set null" }),
    // supplier (joins a request room to offer) | buyer (joins a sale room to talk with the company that sells)
    role: text("role").notNull().default("supplier"),
    buyerLeadId: uuid("buyer_lead_id").references(() => buyerLeads.id, { onDelete: "set null" }),
    // the room member once they joined
    memberId: uuid("member_id").references(() => roomMembers.id, { onDelete: "set null" }),
    // null once the invitation ended without joining (declined, expired): only the hash stays, so "not for me" is kept
    email: text("email"),
    emailHash: text("email_hash").notNull(),
    name: text("name").notNull(),
    company: text("company"),
    lang: text("lang").notNull().default("en"),
    // company (the customer invited a supplier it knows) | team (our team) | sourcing (after our call to a business found outside)
    // | buyer (a buyer the company's buyer finder found; the company sends the link itself)
    source: text("source").notNull(),
    // where the contact came from, told to the person in the first message (GDPR art. 14)
    sourceNote: text("source_note"),
    sourcingLeadId: uuid("sourcing_lead_id").references(() => sourcingLeads.id, { onDelete: "set null" }),
    invitedBy: text("invited_by").notNull(),
    // email (we send the link) | link (our team copied it into LinkedIn, a phone message or a call: no email, no reminder)
    channel: text("channel").notNull().default("email"),
    tokenHash: text("token_hash").notNull().unique(),
    // sent → opened → joined | declined | expired | revoked
    status: text("status").notNull().default("sent"),
    codeHash: text("code_hash"),
    codeSentAt: timestamp("code_sent_at", { withTimezone: true }),
    codeExpiresAt: timestamp("code_expires_at", { withTimezone: true }),
    codeAttempts: integer("code_attempts").notNull().default(0),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    openedAt: timestamp("opened_at", { withTimezone: true }),
    // when the person ticked the terms and confirmed the code
    joinedAt: timestamp("joined_at", { withTimezone: true }),
    declinedAt: timestamp("declined_at", { withTimezone: true }),
    remindedAt: timestamp("reminded_at", { withTimezone: true }),
    // a quiet room: "still interested?" asked, then the guest leaves at 30 days
    quietAskedAt: timestamp("quiet_asked_at", { withTimezone: true }),
    demo: boolean("demo").notNull().default(false),
    createdAt: createdAt(),
  },
  (t) => [index("guest_invites_room_idx").on(t.roomId), index("guest_invites_email_idx").on(t.emailHash), index("guest_invites_status_idx").on(t.status, t.createdAt), index("guest_invites_partner_idx").on(t.partnerId), index("guest_invites_lead_idx").on(t.buyerLeadId)],
);

// A guest's signed-in browser (7 days on the same device; then a new email code). Cookie holds the token, we the hash.
export const guestSessions = pgTable(
  "guest_sessions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    tokenHash: text("token_hash").notNull().unique(),
    partnerId: uuid("partner_id").notNull().references(() => partners.id, { onDelete: "cascade" }),
    // the person's own name (the partner row may carry the company's)
    name: text("name").notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    lastSeenAt: timestamp("last_seen_at", { withTimezone: true }),
    createdAt: createdAt(),
  },
  (t) => [index("guest_sessions_partner_idx").on(t.partnerId)],
);

/* ───────────── My apps: tools built or white-labelled for one company (Javad 2026-12-17) ───────────── */
// A dashboard, form, piece of software or white-label app we deliver to one customer (audience "customer"), or a
// tool we give a supplier to work with us (audience "partner"). It opens inside our portal under our brand: the
// vendor, its address and the supplier who runs it are ours to know and swap, never shown to the customer.
export const customApps = pgTable(
  "custom_apps",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    // customer | partner: whose "My apps" shows it
    audience: text("audience").notNull(),
    // the customer it belongs to (audience customer); null for a partner tool
    orgId: uuid("org_id").references(() => organizations.id, { onDelete: "cascade" }),
    // audience partner: the supplier it is for. audience customer: the supplier who builds or runs it (they see it
    // under "Apps you run for our customers" with the project code, never the customer's name)
    partnerId: uuid("partner_id").references(() => partners.id, { onDelete: "set null" }),
    name: text("name").notNull(),
    // the result it gives, in the company's language (sell results, not tools)
    summary: text("summary").notNull().default(""),
    icon: text("icon").notNull().default("🧩"),
    // dashboard | form | software | white_label | automation
    kind: text("kind").notNull(),
    // frame = inside our portal with our header; tab = a new tab through our launch link
    open: text("open").notNull().default("frame"),
    // where it really lives (https:// or one of our own paths); only the launch route reads it
    url: text("url").notNull(),
    // how the person gets in: link (plain) | signed (our signed sign-in token, src/providers/app-access)
    access: text("access").notNull().default("link"),
    // the vendor behind it (Retool, Softr, a partner's server …): internal, for swapping it
    vendor: text("vendor"),
    // the supplier's own admin link (shown only to that supplier)
    adminUrl: text("admin_url"),
    // what the customer pays for it (the fee lives on the subscription, never on the app)
    subscriptionId: uuid("subscription_id").references(() => subscriptions.id, { onDelete: "set null" }),
    projectId: uuid("project_id").references(() => projects.id, { onDelete: "set null" }),
    // building → testing → live → paused | retired
    status: text("status").notNull().default("building"),
    statusAt: timestamp("status_at", { withTimezone: true }).notNull().defaultNow(),
    liveAt: timestamp("live_at", { withTimezone: true }),
    opens: integer("opens").notNull().default(0),
    lastOpenedAt: timestamp("last_opened_at", { withTimezone: true }),
    demo: boolean("demo").notNull().default(false),
    createdBy: text("created_by").notNull(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("custom_apps_org_idx").on(t.orgId), index("custom_apps_partner_idx").on(t.partnerId)],
);

/* ───────────── Trust hub: verified companies, trust score, room NDAs (Javad 2026-12-17) ───────────── */
// We stand between two companies that want to work together. Three layers live here (doc 00 positioning):
// 1. who the company is (checks: VAT in VIES, business register / LEI, insurance, DURC) → level basic | verified;
// 2. how it behaved in real work with us (on time, ratings, complaints, payments) → score 0–100;
// 5. what they share stays between them (a mutual NDA per room, confidential files open only after it).
// A subject is either a company (org_id: customers and listed companies) or a supplier (partner_id).

// One check of one subject. A re-check adds a new row; the newest row per kind counts.
export const trustChecks = pgTable(
  "trust_checks",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    orgId: uuid("org_id").references(() => organizations.id, { onDelete: "cascade" }),
    partnerId: uuid("partner_id").references(() => partners.id, { onDelete: "cascade" }),
    // vat | register | insurance | durc
    kind: text("kind").notNull(),
    // pending (a document waits for our team) → ok | failed; expired when its date passed
    status: text("status").notNull().default("pending"),
    // vies | gleif | document | team
    source: text("source").notNull(),
    // the number checked, normalised (VAT "IT01234567890", LEI): lets an agent ask "is this VAT verified?"
    ref: text("ref"),
    // what the source answered (name, address, LEI status) or the uploaded file; never shown in public
    evidence: jsonb("evidence").$type<Record<string, unknown>>().notNull().default({}),
    expiresAt: timestamp("expires_at", { withTimezone: true }),
    checkedAt: timestamp("checked_at", { withTimezone: true }),
    checkedBy: text("checked_by"),
    note: text("note"),
    createdBy: text("created_by").notNull(),
    createdAt: createdAt(),
  },
  (t) => [index("trust_checks_org_idx").on(t.orgId, t.kind), index("trust_checks_partner_idx").on(t.partnerId, t.kind), index("trust_checks_status_idx").on(t.status), index("trust_checks_ref_idx").on(t.ref)],
);

// The result per subject, kept up to date by every check, review and the nightly refresh.
export const trustProfiles = pgTable(
  "trust_profiles",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    orgId: uuid("org_id").references(() => organizations.id, { onDelete: "cascade" }),
    partnerId: uuid("partner_id").references(() => partners.id, { onDelete: "cascade" }),
    // none | basic (VAT confirmed) | verified (VAT + register + insurance or DURC, none expired)
    level: text("level").notNull().default("none"),
    levelSince: timestamp("level_since", { withTimezone: true }),
    // 0–100 from real work; null until there is enough of it (TRUST.minEvents)
    score: integer("score"),
    // each part 0–100 with how many events it rests on, so the score explains itself
    parts: jsonb("parts").$type<{ key: string; value: number; n: number }[]>().notNull().default([]),
    // the company chose to show its badge (public Persona, Marketplace, agents); in rooms it always shows
    public: boolean("public").notNull().default(true),
    refreshedAt: timestamp("refreshed_at", { withTimezone: true }).notNull().defaultNow(),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex("trust_profiles_org_idx").on(t.orgId), uniqueIndex("trust_profiles_partner_idx").on(t.partnerId)],
);

// A mutual NDA between the company and one supplier of a room (we are the third party in the middle).
export const roomNdas = pgTable(
  "room_ndas",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    roomId: uuid("room_id").notNull().references(() => rooms.id, { onDelete: "cascade" }),
    orgId: uuid("org_id").notNull().references(() => organizations.id, { onDelete: "cascade" }),
    partnerId: uuid("partner_id").notNull().references(() => partners.id, { onDelete: "cascade" }),
    templateVersion: text("template_version").notNull(),
    // sha-256 of the text both sides accepted (in the language each read it)
    textHash: text("text_hash").notNull(),
    // customer | partner: who asked for it
    proposedBy: text("proposed_by").notNull(),
    // proposed → active (both signed) | cancelled
    status: text("status").notNull().default("proposed"),
    customerSigner: text("customer_signer"),
    customerSignedAt: timestamp("customer_signed_at", { withTimezone: true }),
    partnerSigner: text("partner_signer"),
    partnerSignedAt: timestamp("partner_signed_at", { withTimezone: true }),
    // simple electronic signature evidence per side (eIDAS art. 3(10)): typed name, time, ip, browser, text hash
    evidence: jsonb("evidence").$type<Record<string, { name: string; at: string; ip?: string | null; ua?: string | null; hash: string; lang: string }>>().notNull().default({}),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex("room_ndas_room_partner_idx").on(t.roomId, t.partnerId), index("room_ndas_org_idx").on(t.orgId)],
);

/* ───────────── Packages from a company's Persona → white-label catalogue (Javad 2026-12-17) ───────────── */

// One thing a company offers, as a package card built with its Persona (chat or the Face tab): what is included, the
// result, for whom and, for suppliers, price and days. Suppliers: a confirmed card becomes their price-list row
// (partner_services) and a white-label draft for our catalogue. Customers: the cards show where they work, for analysis.
export const offerings = pgTable(
  "offerings",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    orgId: uuid("org_id").notNull().references(() => organizations.id, { onDelete: "cascade" }),
    partnerId: uuid("partner_id").references(() => partners.id, { onDelete: "cascade" }),
    // supplier (a partner's own company) | customer
    side: text("side").notNull(),
    title: text("title").notNull(),
    includes: text("includes").array().notNull().default(sql`'{}'::text[]`),
    outcome: text("outcome"),
    forWhom: text("for_whom"),
    // APQC level-1 process the offer serves (guessed from the words, the team corrects it)
    process: text("process"),
    // fixed | monthly | hourly | quote
    priceModel: text("price_model").notNull().default("fixed"),
    priceEur: integer("price_eur"),
    deliveryDays: integer("delivery_days"),
    // the language the company wrote in
    lang: text("lang").notNull().default("en"),
    // service (its price list) | persona (an offer fact) | chat
    source: text("source").notNull(),
    // the row it came from (partner service or fact id): one card per source row
    sourceKey: text("source_key"),
    // draft → confirmed (the company pressed Confirm) | removed
    status: text("status").notNull().default("draft"),
    partnerServiceId: uuid("partner_service_id"),
    confirmedAt: timestamp("confirmed_at", { withTimezone: true }),
    // customer's own choice (Javad 2026-12-17): outside AI assistants may find this package (catalogue API, MCP list_packages)
    public: boolean("public").notNull().default(false),
    publicAt: timestamp("public_at", { withTimezone: true }),
    createdBy: text("created_by").notNull(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("offerings_org_idx").on(t.orgId, t.status), index("offerings_side_idx").on(t.side, t.status)],
);

// A supplier's confirmed package, rewritten without its name, brand or contacts, priced with our share, waiting for our
// check (draft) before it is listed on the site under one of our solution groups (live). Orders go to that supplier only.
export const whiteLabelItems = pgTable(
  "white_label_items",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    offeringId: uuid("offering_id").notNull().references(() => offerings.id, { onDelete: "cascade" }),
    partnerId: uuid("partner_id").notNull().references(() => partners.id, { onDelete: "cascade" }),
    // wl-xxxxxx: the product slug on the site and in orders
    slug: text("slug").notNull().unique(),
    // solution group id (SOLUTION_GROUPS in src/config/site-structure.ts)
    group: text("group").notNull(),
    icon: text("icon").notNull().default("📦"),
    // texts per language { it: "…", en: "…" }; the supplier's language first, others when translated
    name: jsonb("name").$type<Record<string, string>>().notNull(),
    outcome: jsonb("outcome").$type<Record<string, string>>().notNull().default({}),
    includes: jsonb("includes").$type<Record<string, string>[]>().notNull().default([]),
    lang: text("lang").notNull(),
    // what the supplier asks (its price model) and what we sell it for
    costModel: text("cost_model").notNull(),
    costEur: integer("cost_eur"),
    priceEur: integer("price_eur").notNull().default(0),
    monthlyEur: integer("monthly_eur").notNull().default(0),
    deliveryDays: integer("delivery_days"),
    process: text("process"),
    // where it is offered: industry slugs (empty = every live industry) and countries (empty = every country)
    industries: text("industries").array().notNull().default(sql`'{}'::text[]`),
    countries: text("countries").array().notNull().default(sql`'{}'::text[]`),
    // what the brand check removed or still finds (names, links, emails, phones)
    leaks: jsonb("leaks").$type<string[]>().notNull().default([]),
    // draft (waits for our check) → live | rejected; live → hidden; a supplier change sends it back to draft
    status: text("status").notNull().default("draft"),
    note: text("note"),
    decidedAt: timestamp("decided_at", { withTimezone: true }),
    decidedBy: text("decided_by"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [uniqueIndex("white_label_items_offering_idx").on(t.offeringId), index("white_label_items_status_idx").on(t.status)],
);

/* ───────────── Supplier sales links (Javad 2026-12-25) ───────────── */
// A supplier markets itself outside our platform and sends its own customers to one link: a page with its name and
// its checked packages, where the customer orders, signs, pays and gets the work through us. Our share is lower than
// for customers we bring (SALES_LINK_FEE_PCT). One link per supplier.
export const salesLinks = pgTable(
  "sales_links",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    partnerId: uuid("partner_id").notNull().references(() => partners.id, { onDelete: "cascade" }),
    // the link: /l/<slug>
    slug: text("slug").notNull().unique(),
    // active | paused (by the supplier) | stopped (by our team, note says why)
    status: text("status").notNull().default("active"),
    note: text("note"),
    // page opens (no personal data, no IPs)
    visits: integer("visits").notNull().default(0),
    lastVisitAt: timestamp("last_visit_at", { withTimezone: true }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [uniqueIndex("sales_links_partner_idx").on(t.partnerId)],
);

/* ───────────── One profile, shared with consent (Javad 2026-12-17) ───────────── */
// Outside providers a company works with (a finance firm that analyses its accounts, a bank, an insurer, a buyer's
// supplier portal …). DATA ROWS, never code: the team lists common ones in Cockpit › Data sharing with what they
// usually need; a company can name any other provider for itself (status private: only that company sees it).
export const platforms = pgTable(
  "platforms",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    slug: text("slug").notNull().unique(),
    name: text("name").notNull(),
    // finance | bank | insurance | consultant | software | buyer_portal | tender | directory | marketplace | public_admin | other
    kind: text("kind").notNull().default("other"),
    // ISO country it serves, null = international
    country: text("country"),
    website: text("website"),
    // what it usually needs (pre-ticked when a company shares with it): profile field keys, document kinds, Persona areas
    fields: jsonb("fields").$type<string[]>().notNull().default([]),
    docs: jsonb("docs").$type<string[]>().notNull().default([]),
    areas: jsonb("areas").$type<string[]>().notNull().default([]),
    note: text("note"),
    // listed (every company can pick it) | private (named by one company, only it sees it) | hidden
    status: text("status").notNull().default("listed"),
    ownerOrgId: uuid("owner_org_id").references(() => organizations.id, { onDelete: "cascade" }),
    createdBy: text("created_by").notNull(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("platforms_status_idx").on(t.status)],
);

// A company's yes: "this provider may read THIS part of my Persona until this date". The provider opens it with a
// private link (a page for people, JSON for its software or AI agent); no account with us, no files sent by hand.
// Only the token's hash is stored. Revocable at any time; every opening is logged and shown to the company.
export const accessGrants = pgTable(
  "access_grants",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    orgId: uuid("org_id").notNull().references(() => organizations.id, { onDelete: "cascade" }),
    platformId: uuid("platform_id").notNull().references(() => platforms.id, { onDelete: "cascade" }),
    // why (in the company's words), shown to the provider
    purpose: text("purpose"),
    // the scope the company ticked: profile fields, document kinds, its own workspace files, Persona areas
    fields: jsonb("fields").$type<string[]>().notNull().default([]),
    docs: jsonb("docs").$type<string[]>().notNull().default([]),
    fileIds: jsonb("file_ids").$type<string[]>().notNull().default([]),
    areas: jsonb("areas").$type<string[]>().notNull().default([]),
    // where we emailed the link, when the company asked us to
    recipientEmail: text("recipient_email"),
    // language of the page the provider sees (the company's language)
    locale: text("locale").notNull().default("en"),
    tokenHash: text("token_hash").notNull().unique(),
    tokenPrefix: text("token_prefix").notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    revokedAt: timestamp("revoked_at", { withTimezone: true }),
    views: integer("views").notNull().default(0),
    firstViewedAt: timestamp("first_viewed_at", { withTimezone: true }),
    lastViewedAt: timestamp("last_viewed_at", { withTimezone: true }),
    // the Persona fact that records this relation (deals › platform)
    factId: uuid("fact_id"),
    // who gave the yes
    grantedBy: text("granted_by").notNull(),
    demo: boolean("demo").notNull().default(false),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("access_grants_org_idx").on(t.orgId, t.createdAt), index("access_grants_platform_idx").on(t.platformId)],
);

// Every time a provider opened what was shared: the page, the JSON or one file. No IP addresses are kept.
export const accessLog = pgTable(
  "access_log",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    grantId: uuid("grant_id").notNull().references(() => accessGrants.id, { onDelete: "cascade" }),
    orgId: uuid("org_id").notNull().references(() => organizations.id, { onDelete: "cascade" }),
    // page | api | file | refused (expired or revoked link used)
    what: text("what").notNull(),
    detail: text("detail"),
    at: timestamp("at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("access_log_grant_idx").on(t.grantId, t.at)],
);

/* ───────────── Two doors: "I have something to offer" / "I need something" (Javad 2026-12-25) ───────────── */

/** One question the two-door chat asks in an area; labels and chips per language (en is the fallback). */
export type ExchangeQuestion = {
  key: string;
  /** need | offer | both */
  door: "need" | "offer" | "both";
  label: Record<string, string>;
  /** ready answers shown as buttons; typing is always allowed */
  chips?: Record<string, string[]>;
  /** answered from the company's Persona when known, so a signed-in company is not asked again (Javad 2026-12-25) */
  from?: "country" | "industry" | "offers" | "customers";
};

// The areas a need or an offer can belong to. Data rows, not code: B2C and other business areas later are more rows
// (audience), and each area's questions, opening and outside search are switched in Cockpit › Two doors.
export const exchangeAreas = pgTable("exchange_areas", {
  slug: text("slug").primaryKey(),
  // b2b today (Javad 2026-12-25: step one is companies); b2c and others later on the same concept
  audience: text("audience").notNull().default("b2b"),
  name: jsonb("name").$type<Record<string, string>>().notNull(),
  // words in any language that point a free text to this area
  keywords: jsonb("keywords").$type<string[]>().notNull().default([]),
  // asked in order, at most four per post, so the search is precise without a form
  questions: jsonb("questions").$type<ExchangeQuestion[]>().notNull().default([]),
  // posts accepted here (closed areas are logged as demand only)
  open: boolean("open").notNull().default(true),
  // the agent may look for the other side outside the platform; restricted areas (licences, platform rules, GDPR) stay inside
  outsideSearch: boolean("outside_search").notNull().default(false),
  // the supplier skill an offer here gets when it becomes a supplier application
  skill: text("skill"),
  sort: integer("sort").notNull().default(100),
  updatedAt: updatedAt(),
});

// A need or an offer a company posted through the two-door chat (site, customer dashboard or supplier dashboard).
export const exchangePosts = pgTable(
  "exchange_posts",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    // need | offer
    kind: text("kind").notNull(),
    area: text("area").notNull().references(() => exchangeAreas.slug),
    audience: text("audience").notNull().default("b2b"),
    // the company behind it: a customer org for needs and offers; an offer also has its supplier record (applied → active)
    orgId: uuid("org_id").references(() => organizations.id, { onDelete: "cascade" }),
    partnerId: uuid("partner_id").references(() => partners.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    // the company's own words
    text: text("text").notNull(),
    // answers to the area's questions (key → answer)
    details: jsonb("details").$type<Record<string, string>>().notNull().default({}),
    country: text("country"),
    lang: text("lang").notNull().default("en"),
    // unclaimed (posted from the site with an email that already has an account) → open | closed (by the company) | expired (30 days without "still needed")
    status: text("status").notNull().default("open"),
    // a need from a customer company also runs as a mission (suppliers invited into a request room)
    missionId: uuid("mission_id").references(() => missions.id, { onDelete: "set null" }),
    // site | portal | partner
    source: text("source").notNull(),
    // shown in the public marketplace without the company's name (the company's choice on the card; Javad 2026-12-25)
    listed: boolean("listed").notNull().default(false),
    demo: boolean("demo").notNull().default(false),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    remindedAt: timestamp("reminded_at", { withTimezone: true }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("exchange_posts_kind_idx").on(t.kind, t.status), index("exchange_posts_org_idx").on(t.orgId), index("exchange_posts_partner_idx").on(t.partnerId)],
);

// A match between a need and an offer. Double opt-in: each side sees the other without names and says yes or no;
// only two yeses connect them (supplier invited into the need's request room).
export const exchangeIntros = pgTable(
  "exchange_intros",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    needId: uuid("need_id").notNull().references(() => exchangePosts.id, { onDelete: "cascade" }),
    offerId: uuid("offer_id").notNull().references(() => exchangePosts.id, { onDelete: "cascade" }),
    fit: integer("fit").notNull(),
    // why they fit, shown to both sides (shared words, same area, same country)
    why: jsonb("why").$type<string[]>().notNull().default([]),
    // yes | no, per side
    needAnswer: text("need_answer"),
    offerAnswer: text("offer_answer"),
    // proposed → connected | introduced (by our team, no room) | waiting_check (both yes, the supplier is still in our check) | declined | expired
    status: text("status").notNull().default("proposed"),
    roomId: uuid("room_id"),
    createdAt: createdAt(),
    decidedAt: timestamp("decided_at", { withTimezone: true }),
  },
  (t) => [uniqueIndex("exchange_intros_pair_idx").on(t.needId, t.offerId), index("exchange_intros_status_idx").on(t.status)],
);

/* ───────────── Marketplace: demand, supply, companies, agents (Javad 2026-12-25) ───────────── */

// A public tender (EU TED today) shown in the marketplace's Demand list as real demand, always with its source link.
export const marketTenders = pgTable(
  "market_tenders",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    // ted | … (provider kind `tenders`)
    source: text("source").notNull(),
    // the notice number at the source (unique per source)
    ref: text("ref").notNull(),
    title: text("title").notNull(),
    buyer: text("buyer").notNull(),
    country: text("country").notNull(),
    // the exchange area whose words found it
    area: text("area").references(() => exchangeAreas.slug, { onDelete: "set null" }),
    url: text("url").notNull(),
    publishedAt: timestamp("published_at", { withTimezone: true }),
    deadline: timestamp("deadline", { withTimezone: true }),
    // open → expired (deadline passed, or 60 days after publication without one)
    status: text("status").notNull().default("open"),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex("market_tenders_ref_idx").on(t.source, t.ref), index("market_tenders_status_idx").on(t.status, t.country)],
);

// An agent of a company: either ours, running here for the company (kind own: a mission, limits and how far it may go),
// or the company's own outside agent connected with a key (kind outside). Prices, commitments and contracts never.
export const marketAgents = pgTable(
  "market_agents",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    orgId: uuid("org_id").references(() => organizations.id, { onDelete: "cascade" }),
    partnerId: uuid("partner_id").references(() => partners.id, { onDelete: "cascade" }),
    // own | outside
    kind: text("kind").notNull().default("own"),
    name: text("name").notNull(),
    // find (looks at Supply for something the company needs) | sell (looks at Demand and tenders for the company's offer)
    mission: text("mission").notNull(),
    brief: text("brief").notNull(),
    area: text("area").references(() => exchangeAreas.slug, { onDelete: "set null" }),
    countries: text("countries").array().notNull().default(sql`'{}'::text[]`),
    // the company's own limit in its words ("up to €2 per piece"); shown to the company, never sent as an offer
    budget: text("budget"),
    until: timestamp("until", { withTimezone: true }),
    // notify (tells the company) | interest (also says "interested" for the company, capped per day; never a price)
    authority: text("authority").notNull().default("notify"),
    // shown in the marketplace's Agents list, without the company's name
    public: boolean("public").notNull().default(false),
    // active | paused | ended
    status: text("status").notNull().default("active"),
    apiKeyId: uuid("api_key_id").references(() => apiKeys.id, { onDelete: "set null" }),
    demo: boolean("demo").notNull().default(false),
    lastRunAt: timestamp("last_run_at", { withTimezone: true }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("market_agents_org_idx").on(t.orgId), index("market_agents_partner_idx").on(t.partnerId), index("market_agents_status_idx").on(t.status, t.kind)],
);

// What an agent found: a post of the other side or a tender, with its reasons; the company keeps or drops it.
export const marketAgentHits = pgTable(
  "market_agent_hits",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    agentId: uuid("agent_id").notNull().references(() => marketAgents.id, { onDelete: "cascade" }),
    postId: uuid("post_id").references(() => exchangePosts.id, { onDelete: "cascade" }),
    tenderId: uuid("tender_id").references(() => marketTenders.id, { onDelete: "cascade" }),
    fit: integer("fit").notNull(),
    why: jsonb("why").$type<string[]>().notNull().default([]),
    // new → interested (a match was opened with the company's yes) | dropped
    status: text("status").notNull().default("new"),
    introId: uuid("intro_id").references(() => exchangeIntros.id, { onDelete: "set null" }),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex("market_agent_hits_post_idx").on(t.agentId, t.postId), uniqueIndex("market_agent_hits_tender_idx").on(t.agentId, t.tenderId), index("market_agent_hits_status_idx").on(t.agentId, t.status)],
);

/* ───────────── Buyer finder: outside buyers for a company on the platform (Javad 2026-12-25) ───────────── */

// Who a company sells to, so the buyer finder can look outside the platform. Built from its confirmed package cards and
// Persona facts (rules, or the AI model when it is on); the company corrects and confirms it. One per organization;
// our own company (kind internal) uses the same row for our own sales.
export const buyerProfiles = pgTable(
  "buyer_profiles",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    orgId: uuid("org_id").notNull().references(() => organizations.id, { onDelete: "cascade" }),
    // draft (built for them) → confirmed (the company or our team pressed Confirm) | paused
    status: text("status").notNull().default("draft"),
    // what they sell, in a few short lines (first line = the main offer used in the message)
    sells: text("sells").array().notNull().default(sql`'{}'::text[]`),
    // kinds of buyer, each with the words a map or directory search uses: [{ label, terms: [..], why }]
    buyerTypes: jsonb("buyer_types").$type<{ label: string; terms: string[]; why?: string }[]>().notNull().default([]),
    countries: text("countries").array().notNull().default(sql`'{}'::text[]`),
    // regions or cities inside those countries; empty = the whole country
    regions: text("regions").array().notNull().default(sql`'{}'::text[]`),
    // who decides at the buyer (role names in the buyer's language)
    titles: text("titles").array().notNull().default(sql`'{}'::text[]`),
    // business categories the company said are not buyers (learned from "not a fit"), never suggested again
    avoid: text("avoid").array().notNull().default(sql`'{}'::text[]`),
    // the language first messages are written in (the buyers' language)
    lang: text("lang").notNull().default("en"),
    // rules | ai | company | team
    builtBy: text("built_by").notNull().default("rules"),
    // our team switched the finder on for this company (pilot gate: searches spend map credit; price not set yet)
    enabled: boolean("enabled").notNull().default(false),
    enabledBy: text("enabled_by"),
    confirmedAt: timestamp("confirmed_at", { withTimezone: true }),
    // Javad 2026-12-25: the system may send approved first contacts itself (email, AI call) for this company. Off by
    // default; it also needs Javad's overall switch "buyer-finder:auto-send" and the country rules for every send.
    autoSend: boolean("auto_send").notNull().default(false),
    autoSendBy: text("auto_send_by"),
    // where the buyers' replies go (the company's own mailbox); our sender only delivers
    replyTo: text("reply_to"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [uniqueIndex("buyer_profiles_org_idx").on(t.orgId)],
);

// One likely buyer found outside the platform for one company, with the reasons and the first contact prepared.
// The company keeps or drops it, our team approves the first contact, then the company sends it from its own LinkedIn,
// phone or mailbox, or (switched on per company and overall, country rules permitting) the system sends it by email or
// AI call on its behalf.
export const buyerLeads = pgTable(
  "buyer_leads",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    orgId: uuid("org_id").notNull().references(() => organizations.id, { onDelete: "cascade" }),
    profileId: uuid("profile_id").notNull().references(() => buyerProfiles.id, { onDelete: "cascade" }),
    // same firm, same key (website host, else name + city), per company
    key: text("key").notNull(),
    name: text("name").notNull(),
    website: text("website"),
    phone: text("phone"),
    country: text("country").notNull(),
    region: text("region"),
    city: text("city"),
    category: text("category"),
    rating: real("rating"),
    reviews: integer("reviews"),
    mapsUrl: text("maps_url"),
    // which buyer type of the profile it matched, and the search words that found it
    buyerType: text("buyer_type"),
    query: text("query"),
    score: integer("score").notNull().default(0),
    // why it may buy, each reason with where we saw it: [{ text, source? }]
    reasons: jsonb("reasons").$type<{ code: string; text: string; source?: string; v?: Record<string, string | number> }[]>().notNull().default([]),
    // who to reach and how: role, LinkedIn people-search link, listed phone
    contact: jsonb("contact").$type<{ role?: string; name?: string; linkedinSearch?: string; phone?: string }>().notNull().default({}),
    // the first message in the buyer's language (+ Persian for our review), and the channel it suits
    message: jsonb("message").$type<{ lang: string; subject?: string; local: string; fa?: string; by: "template" | "ai" }>().notNull(),
    channel: text("channel").notNull().default("linkedin"),
    // the country rule for that channel (cold email, calls), shown next to the message
    channelNote: text("channel_note"),
    // suggested → kept | dropped (company) → approved (our team) → contacted → replied → meeting → won | lost
    status: text("status").notNull().default("suggested"),
    dropReason: text("drop_reason"),
    note: text("note"),
    keptAt: timestamp("kept_at", { withTimezone: true }),
    approvedAt: timestamp("approved_at", { withTimezone: true }),
    approvedBy: text("approved_by"),
    contactedAt: timestamp("contacted_at", { withTimezone: true }),
    repliedAt: timestamp("replied_at", { withTimezone: true }),
    meetingAt: timestamp("meeting_at", { withTimezone: true }),
    closedAt: timestamp("closed_at", { withTimezone: true }),
    // what finding and writing it cost (map results, AI tokens)
    costEur: numeric("cost_eur", { precision: 8, scale: 4 }).notNull().default("0"),
    // where we found it: maps | web | tender | ai
    source: text("source").notNull().default("maps"),
    // for sending by the system: the buyer's email (from its site or typed by our team), the legal basis our team
    // recorded, the do-not-call register check (Italy), why it cannot be sent now, and who sent it
    email: text("email"),
    legalBasis: text("legal_basis"),
    rpoCheckedAt: timestamp("rpo_checked_at", { withTimezone: true }),
    rpoListed: boolean("rpo_listed"),
    sendBlocked: text("send_blocked"),
    // company (it sent it itself) | system (we sent it on its behalf)
    sentBy: text("sent_by"),
    sentVia: text("sent_via"),
    sentRef: text("sent_ref"),
    // the buyer used the opt-out link: never contacted again for this company
    optedOut: boolean("opted_out").notNull().default(false),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [uniqueIndex("buyer_leads_org_key_idx").on(t.orgId, t.key), index("buyer_leads_status_idx").on(t.status, t.orgId)],
);

/**
 * An order an outside agent asked for with the company's buying key (order loop C, 2026-12-26). Nothing is bought until
 * a person of that company confirms it in the portal (Javad: no buying without a human for now); then a normal order
 * is created and the agent follows it with the same id.
 */
export const agentOrders = pgTable(
  "agent_orders",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    orgId: uuid("org_id").notNull().references(() => organizations.id, { onDelete: "cascade" }),
    apiKeyId: uuid("api_key_id").notNull().references(() => apiKeys.id),
    packageSlug: text("package_slug").notNull(),
    note: text("note"),
    vat: text("vat"),
    // the agent's own id for the request: a retry with the same key returns the first one
    idempotencyKey: text("idempotency_key"),
    setupEur: integer("setup_eur").notNull(),
    monthlyEur: integer("monthly_eur").notNull(),
    // pending → confirmed (order created) | declined | expired (7 days without an answer)
    status: text("status").notNull().default("pending"),
    orderId: uuid("order_id").references(() => orders.id),
    decidedBy: text("decided_by"),
    decidedAt: timestamp("decided_at", { withTimezone: true }),
    createdAt: createdAt(),
  },
  (t) => [index("agent_orders_org_idx").on(t.orgId, t.status), uniqueIndex("agent_orders_idem_idx").on(t.apiKeyId, t.idempotencyKey)],
);

/** Order news pushed to a buying key's webhook (signed), retried hourly up to 5 times. */
export const webhookDeliveries = pgTable(
  "webhook_deliveries",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    orgId: uuid("org_id").notNull().references(() => organizations.id, { onDelete: "cascade" }),
    apiKeyId: uuid("api_key_id").notNull().references(() => apiKeys.id, { onDelete: "cascade" }),
    eventId: bigint("event_id", { mode: "number" }).notNull(),
    type: text("type").notNull(),
    body: jsonb("body").$type<Record<string, unknown>>().notNull(),
    // pending → sent | failed (after 5 tries)
    status: text("status").notNull().default("pending"),
    attempts: integer("attempts").notNull().default(0),
    lastError: text("last_error"),
    sentAt: timestamp("sent_at", { withTimezone: true }),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex("webhook_deliveries_key_event_idx").on(t.apiKeyId, t.eventId), index("webhook_deliveries_status_idx").on(t.status)],
);
