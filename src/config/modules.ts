/*
 * Module registry (step 10): every part of the machine built in steps 1–9, one row each in Cockpit › Systems.
 * `n` is the row in docs/cockpit-wiring.md. A module is controlled through its agent (registry in agents.ts),
 * its orchestrator job, or the page in `link`; `uses` are the outside services it waits for (src/providers/registry.ts:
 * Systems shows which company serves each one and its .env keys, never their values).
 * Add a row whenever you build something that runs on its own or produces numbers (CLAUDE.md gap check).
 */

import type { ProviderKind } from "@/providers/registry";

export type SystemId = "acquire" | "convert" | "retain" | "brain" | "deliver" | "partner" | "money" | "data" | "machine";

export const SYSTEMS: { id: SystemId; name: string }[] = [
  { id: "acquire", name: "Find customers" },
  { id: "convert", name: "Win customers" },
  { id: "retain", name: "Keep customers" },
  { id: "brain", name: "Company brains (persona)" },
  { id: "deliver", name: "Deliver" },
  { id: "partner", name: "Partners" },
  { id: "money", name: "Money & contracts" },
  { id: "data", name: "Data & privacy" },
  { id: "machine", name: "Machine" },
];

export type ModuleDef = {
  n: number;
  name: string;
  system: SystemId;
  /** where it runs */
  runs: string;
  agent?: string;
  job?: string;
  /** a script started by hand or by GitHub Actions (not the orchestrator) */
  script?: string;
  /** outside services (provider kinds) it cannot run without */
  uses?: ProviderKind[];
  /** needs a model that can search the web */
  webSearch?: boolean;
  /** the AI sees personal data: needs a provider whose terms allow it */
  personalData?: boolean;
  /** events that mark activity (last one = "last activity") */
  events?: string[];
  /** KPI id in src/server/systems.ts */
  kpi?: string;
  link: string;
};

const AI: ProviderKind[] = ["llm"];
const MAIL: ProviderKind[] = ["email"];
const CHAT: ProviderKind[] = ["admin_chat"];

export const MODULES: ModuleDef[] = [
  // acquire
  { n: 1, name: "Market-selection agents", system: "acquire", runs: "GitHub Actions, monthly", script: "market-selection", kpi: "filters", link: "/cockpit/markets" },
  { n: 2, name: "Industry catalogue (NACE 2.1 + APQC; industry × country = one row)", system: "acquire", runs: "Cockpit › Markets & hubs; taxonomy imported on every deploy", events: ["industry.saved", "industry_site.saved"], kpi: "hubPages", link: "/cockpit/markets" },
  { n: 3, name: "Hub factory (rows → research → translation → pages)", system: "acquire", runs: "orchestrator hubs.factory (daily 10:00) + Run now", job: "hubs.factory", agent: "hub-research", uses: AI, webSearch: true, link: "/cockpit/markets" },
  { n: 102, name: "Translator (hub languages)", system: "acquire", runs: "inside the hub factory", agent: "translator", uses: AI, link: "/cockpit/markets" },
  { n: 141, name: "Hub factory follow-up (hourly while a started row or a pack waits)", system: "acquire", runs: "orchestrator hubs.followup (hourly 09:00-21:00, at most 4 working runs a day)", job: "hubs.followup", uses: AI, link: "/cockpit/markets" },
  { n: 140, name: "Trade-pack writer (industry pages per language)", system: "acquire", runs: "inside the hub factory (step 5)", agent: "trade-pack-writer", uses: AI, link: "/cockpit/markets" },
  { n: 101, name: "Site analytics (PostHog EU, only after Accept all)", system: "acquire", runs: "in the visitor's browser after consent", uses: ["analytics"], link: "/cockpit/systems" },
  { n: 100, name: "Approval by risk (news + translations publish; facts to Javad)", system: "acquire", runs: "on every draft", events: ["content.auto_published", "content.reverted"], link: "/cockpit/approvals" },
  { n: 103, name: "Semantic search (catalogue → vectors; site API + MCP)", system: "acquire", runs: "orchestrator search.index (daily 05:30) + Run now", job: "search.index", uses: ["embeddings"], kpi: "searchDocs", link: "/cockpit/systems" },
  { n: 104, name: "MCP server for outside AI assistants (read-only catalogue)", system: "acquire", runs: "POST /api/mcp, on every call", kpi: "mcpCalls", link: "/cockpit/systems" },
  { n: 4, name: "Hub KPI: leads per hub", system: "acquire", runs: "on every view", kpi: "leadsMonth", link: "/cockpit/markets" },
  { n: 5, name: "Leads + consent", system: "acquire", runs: "hub hooks", events: ["lead.captured"], kpi: "leadsMonth", link: "/cockpit/leads" },
  { n: 6, name: "Deadline reminders", system: "acquire", runs: "daily 07:00", job: "lead.reminders", uses: MAIL, events: ["lead.reminder_due"], kpi: "reminders", link: "/cockpit/leads" },
  { n: 7, name: "Hub freshness", system: "acquire", runs: "rules on every view", kpi: "hubIssues", link: "/cockpit/markets" },
  { n: 10, name: "Free check-up engine", system: "acquire", runs: "public /checkup + home chat", events: ["checkup.completed", "checkup.unlocked"], kpi: "checkups", link: "/cockpit/markets" },
  { n: 11, name: "Check-up questions + savings rules", system: "acquire", runs: "Git (data/checkup)", kpi: "unlockRate", link: "/cockpit/experiments" },
  { n: 12, name: "Check-up advisor (AI)", system: "acquire", runs: "at unlock", agent: "checkup-advisor", uses: AI, link: "/cockpit/agents" },
  { n: 13, name: "Check-up conversation (AI)", system: "acquire", runs: "every check-up turn", agent: "checkup-chat", uses: AI, personalData: true, link: "/cockpit/agents" },
  { n: 99, name: "Site chat: free questions (AI, short answers)", system: "acquire", runs: "every page, corner chat", agent: "site-chat", uses: AI, events: ["site_chat.need", "site_chat.human_requested"], kpi: "leadsMonth", link: "/cockpit/agents" },
  { n: 111, name: "Dedicated solution requests (fit filter, answer, patterns → products)", system: "convert", runs: "public /transformation#custom, /market, site chat; Javad answers in the cockpit", events: ["custom_request.created", "custom_request.answered", "custom_request.pattern"], kpi: "leadsMonth", link: "/cockpit/custom" },
  { n: 14, name: "Company finder + scorer", system: "acquire", runs: "Cockpit › Outbound › Find customers (server) or npm run agents:outbound", script: "outbound", uses: ["company_search"], events: ["prospect.added"], kpi: "prospects", link: "/cockpit/crm" },
  { n: 15, name: "Decision-maker finder", system: "acquire", runs: "with the company finder", uses: ["people_search"], kpi: "contacts", link: "/cockpit/crm" },
  { n: 126, name: "Buyer finder: likely buyers outside the platform for a company on it (and for us), reasons with sources, first message prepared; company keeps/drops, we approve, company sends (or the system sends by email / AI call where allowed, switch off by default)", system: "acquire", runs: "company's Buyers page or Cockpit › Buyer finder (pilot: switched on per company); job buyers.send every 10 min", agent: "buyer-finder", job: "buyers.send", uses: ["company_search", "llm", "email", "voice"], events: ["buyer_profile.confirmed", "buyers.found", "buyer.kept", "buyer.approved", "buyer.outcome", "buyer_profile.auto_send", "buyer.sent", "buyer.opted_out"], kpi: "buyers", link: "/cockpit/buyers" },
  { n: 16, name: "Company research + page + persona", system: "acquire", runs: "per new company", agent: "company-research", events: ["company_page.viewed"], kpi: "pageViews", link: "/cockpit/crm" },
  { n: 85, name: "Research backlog (companies saved without research)", system: "acquire", runs: "daily 09:30 + Cockpit › Outbound", job: "outbound.research", kpi: "pageViews", link: "/cockpit/outreach" },
  { n: 17, name: "Outreach sequences + approval", system: "acquire", runs: "Javad approves the first message", kpi: "drafts", link: "/cockpit/outreach" },
  { n: 92, name: "Auto-approval of proven message sequences (20 clean approvals in a row; 1 in 10 still to Javad)", system: "acquire", runs: "every 10 min", job: "outreach.autoapprove", events: ["outreach.approved"], kpi: "autoApproved", link: "/cockpit/outreach" },
  { n: 18, name: "Channel switches + legal basis", system: "acquire", runs: "Javad per country", events: ["outreach.switch_changed"], kpi: "blockedTouches", link: "/cockpit/outreach" },
  { n: 19, name: "Outbox: email + AI calls", system: "acquire", runs: "every 10 min", job: "outreach.send", uses: MAIL, kpi: "touchesSent", link: "/cockpit/outreach" },
  { n: 20, name: "WhatsApp agent", system: "acquire", runs: "WhatsApp provider webhook", agent: "whatsapp-agent", uses: ["whatsapp"], events: ["whatsapp.received"], link: "/cockpit/agents" },
  { n: 21, name: "Speed-to-lead alerts", system: "convert", runs: "on every inbound event", uses: CHAT, events: ["checkup.call_requested", "company_page.viewed", "prospect.stage_changed"], kpi: "inbound", link: "/cockpit/crm" },
  { n: 91, name: "Booking page (call requests and company pages book a 20-minute call themselves)", system: "convert", runs: "on every call request and page visit", uses: ["email", ...CHAT], events: ["meeting.booked", "company_page.returned"], kpi: "meetings", link: "/cockpit/crm" },
  { n: 22, name: "CRM funnel + channel KPI", system: "convert", runs: "on every CRM view", events: ["prospect.stage_changed"], kpi: "replies", link: "/cockpit/crm" },
  { n: 58, name: "Lead double opt-in → CRM", system: "acquire", runs: "on the confirmation link", events: ["lead.confirmed"], kpi: "confirmRate", link: "/cockpit/leads" },
  { n: 86, name: "Media writer (LinkedIn, video script, newsletter)", system: "acquire", runs: "Monday 07:00", agent: "media-writer", job: "media.drafts", uses: AI, webSearch: true, kpi: "mediaQueue", link: "/cockpit/media" },
  { n: 90, name: "Daily post (one fresh LinkedIn post for a working day without one; \"One post now\")", system: "acquire", runs: "daily 07:15 Mon–Fri + by hand", agent: "media-writer", job: "media.today", uses: AI, kpi: "mediaQueue", link: "/cockpit/media" },
  { n: 87, name: "Media approvals + publishing (one-tap LinkedIn, newsletter email)", system: "acquire", runs: "every 10 min", job: "media.publish", uses: ["social", "email", "admin_chat"], events: ["media.published"], kpi: "mediaReach", link: "/cockpit/media" },
  { n: 112, name: "Future research (Insights: future of work, business, agentic commerce, autonomous companies; sources + 3 steps; translated by itself once approved)", system: "acquire", runs: "daily 10:30 (new piece every 14 days) + Run now", agent: "future-writer", job: "future.drafts", uses: [...AI, "admin_chat"], webSearch: true, kpi: "future", link: "/cockpit/agents" },
  { n: 89, name: "Solutions radar (new products → problem, industries, resell / build / ignore)", system: "acquire", runs: "daily 06:30", agent: "solutions-radar", job: "radar.daily", uses: ["news_feed", ...AI, "admin_chat"], events: ["radar.shortlisted"], kpi: "radar", link: "/cockpit/radar" },
  { n: 88, name: "Newsletter sign-up (double opt-in)", system: "acquire", runs: "every page footer + hubs", events: ["lead.captured", "lead.confirmed"], kpi: "mediaReach", link: "/cockpit/media" },
  { n: 61, name: "Opening-line experiment", system: "acquire", runs: "on every researched company", kpi: "experiments", link: "/cockpit/experiments" },

  // convert
  { n: 37, name: "Orders inbox", system: "convert", runs: "marketplace, dashboard, CRM won", events: ["order.created"], kpi: "orders", link: "/cockpit/projects" },
  { n: 84, name: "VAT number check (EU VIES)", system: "convert", runs: "on every order with a VAT number; again at Send contract", events: ["order.vat_checked"], link: "/cockpit/projects" },
  { n: 59, name: "CRM won → order", system: "convert", runs: "Javad on the prospect page", events: ["order.created"], kpi: "orders", link: "/cockpit/crm" },
  { n: 72, name: "Brief card + 24h price promise", system: "convert", runs: "customer describes a problem in the chat", events: ["order.created", "customer_request.created"], kpi: "quotes", link: "/cockpit/customers" },
  { n: 52, name: "Contract factory", system: "convert", runs: "Send contract / partner activation", events: ["contract.sent", "contract.signed"], kpi: "contracts", link: "/cockpit/contracts" },

  // retain
  { n: 24, name: "Customer dashboard chat", system: "retain", runs: "every customer message", agent: "portal-advisor", kpi: "portalChats", link: "/cockpit/customers" },
  { n: 25, name: "Results ledger", system: "retain", runs: "agents + Cockpit › Customers", events: ["outcome.recorded"], kpi: "results", link: "/cockpit/customers" },
  { n: 26, name: "Customer approvals", system: "retain", runs: "agents and team ask", events: ["customer_approval.requested", "customer_approval.decided"], kpi: "customerWaiting", link: "/cockpit/customers" },
  { n: 27, name: "Customer requests (catalogue matches priced at once; advisor answers what the customer's facts answer)", system: "retain", runs: "chat + request cards", agent: "portal-advisor", events: ["customer_request.created"], kpi: "openRequests", link: "/cockpit/customers" },
  { n: 28, name: "Customer accounts + services", system: "retain", runs: "from signed contracts", events: ["customer.created", "subscription.started"], kpi: "mrr", link: "/cockpit/customers" },
  { n: 75, name: "Complaint path (fix → new partner → founder)", system: "retain", runs: "'not satisfied' in the chat", events: ["complaint.opened", "complaint.escalated", "complaint.resolved"], kpi: "complaints", link: "/cockpit/customers#complaints" },
  { n: 76, name: "Ratings after each hand-over", system: "retain", runs: "customer accepts a milestone", events: ["milestone.rated"], kpi: "ratings", link: "/cockpit/projects" },
  { n: 79, name: "Monthly service (check-ups per subscription)", system: "retain", runs: "day 1 06:00", job: "service.monthly", events: ["service.checked"], kpi: "monthlyService", link: "/cockpit/projects" },
  { n: 81, name: "Notice + loss reasons", system: "retain", runs: "customer cancels in the chat; deal lost; order rejected", events: ["subscription.cancelled", "subscription.kept", "subscription.ended", "loss.recorded"], kpi: "churn", link: "/cockpit/customers#notices" },
  { n: 62, name: "Customer health (weekly)", system: "retain", runs: "Monday 07:00", job: "customer.health", events: ["customer.at_risk"], kpi: "atRisk", link: "/cockpit/customers" },
  { n: 63, name: "Monthly results email", system: "retain", runs: "day 5 09:00 (after the monthly checks report results)", job: "results.monthly", uses: MAIL, events: ["results.reported"], link: "/cockpit/customers" },
  { n: 64, name: "Success story + referral ask", system: "retain", runs: "when a project closes", events: ["project.closed"], kpi: "stories", link: "/cockpit/customers" },

  // company brains (persona, doc 00 §10): one company brain per customer; every service is a module on it
  { n: 95, name: "Company brain (persona spine: facts, people, versions; seeded from the company page)", system: "brain", runs: "every new customer + every fact added", events: ["persona.created", "persona.updated"], kpi: "personas", link: "/cockpit/personas" },
  { n: 96, name: "Service modules + gates G1–G3 (open with the first paying customer or by switch)", system: "brain", runs: "Cockpit › Company brains; customers ask on the company brain", events: ["persona.module_requested"], kpi: "personaModules", link: "/cockpit/personas" },
  { n: 105, name: "Persona Marketplace waiting list (old links only; the Marketplace is live since 2026-12-12)", system: "brain", runs: "on every sign-up", events: ["persona_network.joined"], kpi: "networkWaitlist", link: "/cockpit/leads" },
  { n: 108, name: "Open your free company file (self-serve account + website read; Persona itself = paid L5)", system: "brain", runs: "/persona/start, on every sign-up", events: ["persona.started"], kpi: "personas", link: "/cockpit/personas" },
  { n: 109, name: "Persona reader: website, files, text → suggested facts (customer keeps or drops)", system: "brain", runs: "Persona page, on every intake", agent: "persona-reader", uses: AI, personalData: true, events: ["persona.intake_read", "persona.suggestion_decided"], kpi: "personas", link: "/cockpit/personas" },
  { n: 110, name: "Public company Persona: page + answers for visitors and AI assistants (MCP ask_persona)", system: "brain", runs: "/persona/marketplace/[company], on every question", agent: "persona-rep", uses: AI, events: ["persona.published", "persona.asked"], kpi: "mcpCalls", link: "/cockpit/marketplace" },
  { n: 107, name: "Persona Marketplace directory (opt-in company cards, requests from visitors and AI assistants)", system: "brain", runs: "on every listing and request; Javad publishes listings", events: ["marketplace.listing_submitted", "marketplace.listing_decided", "marketplace.request_created", "marketplace.request_forwarded"], kpi: "marketplace", link: "/cockpit/marketplace" },
  { n: 113, name: "Persona in the chat: Build your Persona (guided), facts from conversation by risk (private + undo / suggestion), Operations + Face tabs", system: "brain", runs: "every chat message; Persona page", events: ["persona.updated"], kpi: "personas", link: "/cockpit/personas" },
  { n: 114, name: "Brain connectors: Gmail + Slack in, Slack + webhook out, Persona API (company's own key)", system: "brain", runs: "every 6 hours (brain.sync) + on every new fact", job: "brain.sync", uses: ["mailbox", "team_chat"], events: ["brain.connected", "brain.disconnected"], kpi: "personas", link: "/cockpit/personas" },
  { n: 127, name: "Supply & demand: Demand / Supply chat on the home page and in both dashboards; each area asks its own questions (data rows), the Persona answers what it knows, matches inside the platform, double opt-in, posts expire after 30 days unless still needed", system: "deliver", runs: "on every post; daily exchange.watch 07:15", job: "exchange.watch", events: ["exchange.posted", "exchange.intro_proposed", "exchange.intro_answered", "exchange.connected", "exchange.post_expiring", "exchange.post_expired", "exchange.post_closed"], uses: MAIL, kpi: "exchange", link: "/cockpit/exchange" },
  { n: 128, name: "Guest entry: an outside person (a supplier the company knows, one our team found, one we called) joins a request room by a private link without an account: need without names, GDPR art. 14 line, \"not for me\" wipes their data, email code, offers through our filter, replies by email, account only at the deal", system: "deliver", runs: "on every invitation; daily guest.watch 07:20", job: "guest.watch", events: ["guest.invited", "guest.joined", "guest.declined"], uses: ["email", "inbound_email"], kpi: "guests", link: "/cockpit/rooms" },
  { n: 129, name: "Marketplace: Demand / Supply / Companies / Agents on one page (posts companies chose to show, without names; EU public tenders with their link); \"interested\" opens the double opt-in match; each company's own agent (mission, limits, notify or interested, public or not) checks the market hourly; outside agents read via MCP/API and act only with their company's key", system: "deliver", runs: "/marketplace (own menu item + home section); hourly market.agents; daily market.tenders 06:00", job: "market.agents", events: ["market.interest", "market.agent_saved", "market.agent_found", "market.key_created", "market.key_revoked", "market.tenders_synced", "exchange.listing_changed"], uses: [...MAIL, "tenders"], kpi: "market", link: "/cockpit/marketplace" },
  { n: 137, name: "Home front desk, find buyers: website + who buys + where → a few real possible buyers with reason and source (map + public tenders, capped); email with consent → lead + CRM company + the list and a booking link by email at once", system: "acquire", runs: "home page hero, on every search", agent: "buyer-preview", uses: ["company_search"], events: ["buyer_preview.saved"], kpi: "leadsMonth", link: "/cockpit/agents" },
  { n: 130, name: "Public tenders in the marketplace: open EU tenders (TED, free) per open area × country we have a site for, with buyer, deadline and the official link; expire after the deadline", system: "acquire", runs: "daily market.tenders 06:00", job: "market.tenders", events: ["market.tenders_synced"], uses: ["tenders"], kpi: "market", link: "/cockpit/marketplace" },
  { n: 131, name: "Aftercare: project start email + reminders while work waits on the customer's material (day 1 and 3, Javad on day 3)", system: "deliver", runs: "on every new project; reminders hourly with inputs.watch", job: "inputs.watch", events: ["project.created", "project.inputs_waiting"], link: "/cockpit/projects" },
  { n: 132, name: "Aftercare: 30-day 'are you happy with it?' (one click + a line; so-so/no → Telegram, no → health score)", system: "retain", runs: "daily 09:30", job: "satisfaction.ask", events: ["satisfaction.asked", "satisfaction.answered"], link: "/cockpit/customers" },
  { n: 115, name: "Missions: a company's need → suppliers that fit invited without its name → offers checked by us → compared side by side → its own choice", system: "deliver", runs: "on every mission (smart matching by meaning: profile, services, package cards + price, trust, capacity)", uses: ["embeddings"], events: ["mission.started", "mission.canceled", "room.invited", "room.offer_chosen"], kpi: "missions", link: "/cockpit/rooms" },
  { n: 124, name: "Outside sourcing: a mission few suppliers here fit → Persona Marketplace listings, earlier applicants and businesses on the map, each with a first message drafted in its language (never the customer's name) → our approval → request / email / call", system: "deliver", runs: "on mission.started + hourly catch-up (sourcing.due); Search outside again in Missions & rooms", job: "sourcing.due", uses: ["embeddings", "company_search", "email"], events: ["mission.sourced", "sourcing.decided"], kpi: "sourcing", link: "/cockpit/rooms" },
  { n: 122, name: "Trust hub: verified companies (VAT in VIES + LEI register / document review + insurance or DURC → basic / verified), trust score from real work, one-click NDA per room + confidential files, verify_company for AI agents", system: "deliver", runs: "on every check and review; nightly trust.refresh 04:30 (expire + re-check + recompute)", job: "trust.refresh", events: ["trust.checked", "trust.document_submitted", "trust.document_reviewed", "trust.level_changed", "room.nda_signed", "room.nda_active"], uses: ["vat_check", "company_registry"], kpi: "trust", link: "/cockpit/trust" },
  { n: 116, name: "Rooms (request · direct · project) with our filter in the middle: contacts hidden, prices/dates/complaints/bypass held, AI members labelled + limited; agent API in A2A shape", system: "deliver", runs: "on every message; project rooms open on job.assigned", events: ["room.opened", "room.message", "room.held", "room.decided"], kpi: "missions", link: "/cockpit/rooms" },
  { n: 117, name: "My apps: dashboards, forms, software and white-label apps built for one company, opened inside the portal under our brand (vendor hidden, swappable); supplier tools + apps they run", system: "deliver", runs: "on every app opening (launch link) + ops-watch hourly", uses: ["app_access"], events: ["app.created", "app.live", "app.status_changed", "app.supplier_changed"], kpi: "apps", link: "/cockpit/apps" },
  { n: 118, name: "Packages from the Persona: suppliers and customers turn their services into package cards (chat questions or Face tab), confirmed by the company", system: "deliver", runs: "chat \"Turn my services into packages\" + Persona › Face", events: ["offering.confirmed", "offering.visibility"], kpi: "packages", link: "/cockpit/supplier-packages" },
  { n: 119, name: "White-label catalogue: supplier package → name, brand and contacts removed, our share added → our check → listed under our solutions (/market, API, MCP list_packages); orders go to that supplier only", system: "deliver", runs: "on every confirmed supplier package; Javad or the team publishes", events: ["white_label.drafted", "white_label.published", "white_label.withdrawn"], kpi: "packages", link: "/cockpit/supplier-packages" },
  { n: 125, name: "Supplier sales link: a supplier sends its own customers to its link (/l/…) with its name and listed packages at its own price; they order, sign, pay and get the work through us; lower share (SALES_LINK_FEE_PCT)", system: "deliver", runs: "supplier portal › Sales link + chat \"My sales link\"; orders through /api/v1/orders with the link", events: ["sales_link.created", "sales_link.changed"], kpi: "salesLinks", link: "/cockpit/supplier-packages#links" },
  { n: 121, name: "One profile, shared with consent: details, documents and files once in the Persona; a provider (finance firm, bank, insurer …) gets read-only access to the ticked part through one private link (page + JSON), until a date, revocable, every opening logged", system: "brain", runs: "on every grant in the portal (Share data page + chat card) and every opening of a link", events: ["access.granted", "access.first_view", "access.revoked"], kpi: "sharing", link: "/cockpit/sharing" },
  { n: 97, name: "Contract renewal reminders (30 days before the notice date)", system: "brain", runs: "daily 07:45", job: "persona.renewals", uses: MAIL, events: ["persona.renewal_due"], kpi: "renewals", link: "/cockpit/personas" },
  { n: 98, name: "Suggested work for the customer's team (a manager decides: AI Act)", system: "brain", runs: "modules and team suggest; customer managers decide", events: ["persona.task_suggested", "persona.task_decided"], kpi: "suggestions", link: "/cockpit/personas" },

  // deliver
  { n: 73, name: "Deemed acceptance (reminders day 1/3/6, accepted day 7)", system: "deliver", runs: "hourly with delivery.watch", job: "delivery.watch", events: ["milestone.reminded", "milestone.auto_accepted"], kpi: "autoAccepted", link: "/cockpit/projects" },
  { n: 133, name: "Order loop: progress mails, update asks, rating reminders", system: "deliver", runs: "hourly with delivery.watch", job: "delivery.watch", events: ["project.progress", "project.update_asked", "project.update_overdue", "project.rating_reminded"], link: "/cockpit/projects" },
  { n: 134, name: "Order loop: ratings at the end (customer + supplier, private) and more time to check", system: "deliver", runs: "on the customer's or supplier's click", events: ["project.rated", "customer.rated", "milestone.review_extended"], kpi: "projectRatings", link: "/cockpit/projects" },
  { n: 135, name: "Order loop: unsigned contracts and unpaid orders (reminders, closing on day 14)", system: "convert", runs: "hourly with delivery.watch", job: "delivery.watch", events: ["order.contract_reminded", "order.expired", "order.deposit_stalled"], kpi: "ordersExpired", link: "/cockpit/projects" },
  { n: 136, name: "Order loop: cancel and refund (free before paying, full refund within 24h, request after)", system: "money", runs: "on request", events: ["order.cancelled", "project.cancelled", "order.cancel_requested", "order.cancel_declined", "invoice.refunded", "invoice.refund_failed"], kpi: "refundsOpen", link: "/cockpit/finance" },
  { n: 138, name: "Buying agents: keys with caps, orders a person confirms (order loop C)", system: "convert", runs: "API /api/v1/agent/orders; expiry hourly with delivery.watch", job: "delivery.watch", events: ["agent.buy_key_created", "agent.order_requested", "agent.order_confirmed", "agent.order_declined"], kpi: "agentOrders", link: "/cockpit/projects" },
  { n: 139, name: "Buying agents: signed webhooks for order news", system: "deliver", runs: "every 10 minutes", job: "agent.webhooks", events: [], kpi: "webhooksFailed", link: "/cockpit/projects" },
  { n: 83, name: "Late notice to the customer (new date)", system: "deliver", runs: "hourly with delivery.watch", job: "delivery.watch", events: ["milestone.late"], link: "/cockpit/projects" },
  { n: 74, name: "Free change rounds + rework to the maker", system: "deliver", runs: "customer asks for changes", events: ["milestone.changes", "milestone.revision_cap", "job.rework"], kpi: "reworks", link: "/cockpit/projects" },
  { n: 38, name: "Planner (package → milestones + tasks)", system: "deliver", runs: "on order conversion", events: ["project.created"], kpi: "projects", link: "/cockpit/projects" },
  { n: 39, name: "QA judge", system: "deliver", runs: "on every delivery", agent: "qa-judge", uses: AI, personalData: true, events: ["qa.judged"], link: "/cockpit/qa" },
  { n: 40, name: "Risk-tiered approvals", system: "deliver", runs: "every project and delivery", kpi: "qaQueue", link: "/cockpit/qa" },
  { n: 41, name: "Customer milestone acceptance", system: "deliver", runs: "all tasks of a milestone accepted", events: ["milestone.ready", "milestone.accepted"], kpi: "milestones", link: "/cockpit/projects" },
  { n: 42, name: "Delivery watchdog", system: "deliver", runs: "hourly", job: "delivery.watch", events: ["milestone.reminded"], link: "/cockpit/projects" },
  { n: 43, name: "Change manager", system: "deliver", runs: "Javad prices, customer approves", events: ["change_request.quoted", "change_request.decided"], link: "/cockpit/projects" },
  { n: 44, name: "Closing + learning", system: "deliver", runs: "last milestone accepted", events: ["project.closed"], kpi: "lessons", link: "/cockpit/experiments" },
  { n: 45, name: "Protocol library", system: "deliver", runs: "drafts → Javad approves", events: ["protocol.approved"], kpi: "protocols", link: "/cockpit/protocols" },
  { n: 46, name: "Customer material intake", system: "deliver", runs: "customer chat + meeting notes", events: ["project_input.added"], kpi: "inputsWaiting", link: "/cockpit/projects" },
  { n: 47, name: "Identity removal", system: "data", runs: "on every input", events: ["project_input.decided"], kpi: "inputsWaiting", link: "/cockpit/projects" },
  { n: 48, name: "Assembly step", system: "deliver", runs: "two or more partners on a milestone", events: ["job.opened"], link: "/cockpit/projects" },
  { n: 49, name: "QA partner", system: "deliver", runs: "per project (qaBy)", events: ["job.opened"], link: "/cockpit/qa" },

  // partner
  { n: 29, name: "Partner applications + screening", system: "partner", runs: "public conversation", events: ["partner.applied", "partner.activated"], kpi: "applications", link: "/cockpit/partners" },
  { n: 30, name: "Job matching + offers", system: "partner", runs: "on each task; re-offers hourly", events: ["job.offered", "job.assigned"], kpi: "openJobs", link: "/cockpit/partners" },
  { n: 31, name: "Contact masking", system: "partner", runs: "every partner message", events: ["partner.message"], kpi: "flagged", link: "/cockpit/moderation" },
  { n: 32, name: "Delivery self-check + review", system: "partner", runs: "every delivery", events: ["delivery.submitted", "delivery.reviewed"], kpi: "firstPass", link: "/cockpit/qa" },
  { n: 33, name: "Levels + payouts", system: "partner", runs: "on acceptance", events: ["payout.paid"], kpi: "payoutsDue", link: "/cockpit/finance" },
  { n: 34, name: "Partner documents + expiry", system: "partner", runs: "partner adds, we check", events: ["partner.document_added"], kpi: "docsPending", link: "/cockpit/partners" },
  { n: 35, name: "Agent-partner API", system: "partner", runs: "agent partners pull work", kpi: "agentPartners", link: "/cockpit/api" },
  { n: 82, name: "Recruiting for missing skills (earlier applicants invited after 48 h)", system: "partner", runs: "ops-watch finds a job with no partner; hourly auto-invite", job: "supply.invite", events: ["supply.gap", "supply.invited"], kpi: "supplyGaps", link: "/cockpit/partners#gaps" },
  { n: 36, name: "Partner assistant + Today list", system: "partner", runs: "every partner message", agent: "partner-advisor", link: "/cockpit/agents" },

  // money
  { n: 53, name: "Payment requests + invoices", system: "money", runs: "first milestone, next milestones, monthly (hourly job)", job: "money", events: ["invoice.requested", "invoice.paid"], kpi: "openInvoices", link: "/cockpit/finance" },
  { n: 77, name: "Pay before each milestone", system: "money", runs: "milestone accepted → next billed; paid → it starts", events: ["milestone.started"], kpi: "unpaidMilestones", link: "/cockpit/finance" },
  { n: 80, name: "Running cost + margin per customer", system: "money", runs: "estimates monthly, real bills recorded", events: ["service.cost_recorded"], kpi: "margin", link: "/cockpit/customers" },
  { n: 54, name: "Dunning", system: "money", runs: "hourly with money", events: ["invoice.reminded"], kpi: "overdue", link: "/cockpit/finance" },
  { n: 57, name: "SEPA payout batch", system: "money", runs: "Javad downloads the file", kpi: "payoutsDue", link: "/cockpit/finance" },

  // data
  { n: 9, name: "Agent API keys", system: "data", runs: "Cockpit › API", kpi: "apiKeys", link: "/cockpit/api" },
  { n: 55, name: "Notification layer (email)", system: "data", runs: "every event → queue → mailer", uses: MAIL, kpi: "outbox", link: "/cockpit/outbox" },
  { n: 56, name: "Invites (set your password)", system: "data", runs: "new customer or partner", kpi: "invites", link: "/cockpit/outbox" },
  { n: 60, name: "GDPR erasure", system: "data", runs: "customer request data_delete", events: ["data.erased"], link: "/cockpit/customers" },
  { n: 120, name: "Take all your data (Persona + records + files, ZIP)", system: "data", runs: "customer in My data or the chat", events: ["data.exported"], link: "/cockpit/customers" },
  { n: 123, name: "Investors page: register interest (phase A, no offer)", system: "money", runs: "public /investors; Javad answers in the cockpit", uses: MAIL, events: ["investor.interest", "investor.answered"], kpi: "investors", link: "/cockpit/investors" },
  { n: 65, name: "Data retention", system: "data", runs: "day 1 03:00", job: "data.retention", link: "/cockpit/agents#jobs" },

  // machine
  { n: 50, name: "Ops watchdog", system: "machine", runs: "hourly", job: "ops.watch", events: ["ops.flagged"], kpi: "stuck", link: "/cockpit" },
  { n: 93, name: "Backup + restore test (nightly, GitHub Actions)", system: "data", runs: "nightly 01:40 UTC", script: "backup", kpi: "backup", link: "/cockpit/systems" },
  { n: 51, name: "Process auditor", system: "machine", runs: "CI on every push", kpi: "gaps", link: "/cockpit/systems#audit" },
  { n: 66, name: "Orchestrator", system: "machine", runs: "worker / local mode, every minute", kpi: "jobsFailed", link: "/cockpit/agents#jobs" },
  { n: 67, name: "Daily brief", system: "machine", runs: "daily 08:00", job: "daily.report", uses: CHAT, link: "/cockpit" },
  { n: 68, name: "Agent budgets", system: "machine", runs: "hourly", job: "agents.budget", events: ["agent.paused"], kpi: "aiSpend", link: "/cockpit/agents" },
  { n: 106, name: "Agent quality evals (golden cases: CI on every push + weekly live model check)", system: "machine", runs: "CI + weekly Monday 06:30", job: "agents.evals", events: ["agent.evals_completed"], kpi: "evalScore", link: "/cockpit/systems" },
  { n: 69, name: "Experiments + lessons", system: "machine", runs: "daily 07:30", job: "experiments", events: ["experiment.ready", "experiment.decided"], kpi: "lessonsActive", link: "/cockpit/experiments" },
  { n: 71, name: "Emergency stop + switches", system: "machine", runs: "Cockpit › Systems", events: ["switch.changed"], link: "/cockpit/systems" },
  { n: 78, name: "AI scout", system: "machine", runs: "day 3 06:00", agent: "ai-scout", job: "ai.scout", uses: AI, webSearch: true, link: "/cockpit/experiments" },
  { n: 70, name: "Event outbox → founder chat + n8n", system: "machine", runs: "worker, continuous", uses: CHAT, kpi: "deadEvents", link: "/cockpit/systems" },
];
