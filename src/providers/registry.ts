/*
 * Provider registry (Javad 2026-11-20: every outside company must be swappable without touching business logic).
 *
 * Rule: business code (src/server, src/agents, src/worker, app, scripts) never talks to a vendor directly. It asks
 * src/providers/<kind> for an adapter with our own interface. Each kind:
 *   - one interface in src/providers/<kind>/index.ts
 *   - the provider is picked by env `<KIND>_PROVIDER` (or automatically from which keys are set)
 *   - a mock/fallback adapter, so the machine keeps running without the vendor
 * Switching company = add one adapter file here + set `<KIND>_PROVIDER`; nothing else changes.
 * tests/providers.test.ts enforces that no vendor SDK or vendor API host appears outside src/providers.
 * Cockpit › Systems and › API & connections show the active provider per kind from `providerBoard()`.
 */

export type ProviderKind = "llm" | "email" | "voice" | "admin_chat" | "whatsapp" | "company_search" | "people_search" | "storage" | "payments" | "einvoice" | "vat_check" | "company_registry" | "social" | "news_feed" | "analytics" | "embeddings" | "mailbox" | "team_chat" | "app_access" | "inbound_email" | "tenders" | "sign_in";

export type ProviderOption = {
  id: string;
  label: string;
  /** env keys this provider needs (names only, never values) */
  keys: string[];
  /** "ready" = adapter exists; "planned" = named as the next option, adapter not written yet */
  state: "ready" | "planned";
  /** fallback/mock adapters work without any vendor */
  fallback?: boolean;
  /** a warning shown next to it in the cockpit (data protection, limits) */
  note?: string;
  /** personal data may pass only when this env key is "1" (e.g. a paid tier with a DPA); unset = always allowed */
  personalData?: string;
  /** an additional source used next to the chosen provider (buyer finder sources); never picked as "the" provider */
  extra?: boolean;
};

export type KindDef = { kind: ProviderKind; label: string; why: string; env: string; options: ProviderOption[] };

export const KINDS: KindDef[] = [
  {
    kind: "llm",
    label: "AI model",
    why: "agents think: research, chat, QA judge, advisors",
    env: "LLM_PROVIDER",
    options: [
      { id: "anthropic", label: "Claude (Anthropic)", keys: ["ANTHROPIC_API_KEY"], state: "ready" },
      { id: "gemini", label: "Google Gemini", keys: ["GEMINI_API_KEY"], state: "ready", note: "Free tier: Google may use prompts for training. Agents that see personal data (customer/partner chat, WhatsApp, QA judge, check-up chat) stay off until GEMINI_PAID_TIER=1 or Claude.", personalData: "GEMINI_PAID_TIER" },
      { id: "openai-compatible", label: "OpenAI-compatible API (OpenAI, Mistral, OpenRouter, a local model …)", keys: ["LLM_BASE_URL", "LLM_API_KEY", "LLM_MODEL"], state: "ready" },
      { id: "mock", label: "Mock (tests; agents answer from rules)", keys: [], state: "ready", fallback: true },
    ],
  },
  {
    kind: "email",
    label: "Email",
    why: "every email: invites, contracts, invoices, reminders, outreach",
    env: "EMAIL_PROVIDER",
    options: [
      { id: "brevo", label: "Brevo", keys: ["BREVO_API_KEY", "MAIL_FROM"], state: "ready" },
      { id: "outbox", label: "No sender: mails wait in Cockpit › Outbox", keys: [], state: "ready", fallback: true },
      { id: "mock", label: "Mock (tests)", keys: [], state: "ready", fallback: true },
    ],
  },
  {
    kind: "voice",
    label: "AI phone calls",
    why: "AI voice calls where allowed",
    env: "VOICE_PROVIDER",
    options: [
      { id: "vapi", label: "Vapi", keys: ["VAPI_API_KEY", "VAPI_ASSISTANT_ID", "VAPI_PHONE_NUMBER_ID"], state: "ready" },
      { id: "none", label: "No AI caller: calls stay tasks for a person", keys: [], state: "ready", fallback: true },
      { id: "mock", label: "Mock (tests)", keys: [], state: "ready", fallback: true },
    ],
  },
  {
    kind: "admin_chat",
    label: "Founder alerts + approvals",
    why: "approvals, alerts, daily brief on your phone",
    env: "ADMIN_CHAT_PROVIDER",
    options: [
      { id: "telegram", label: "Telegram bot", keys: ["TELEGRAM_BOT_TOKEN", "TELEGRAM_ADMIN_CHAT_ID"], state: "ready" },
      { id: "none", label: "Cockpit only (Needs you + Today)", keys: [], state: "ready", fallback: true },
      { id: "mock", label: "Mock (tests)", keys: [], state: "ready", fallback: true },
    ],
  },
  {
    kind: "whatsapp",
    label: "WhatsApp",
    why: "WhatsApp agent (speed to lead)",
    env: "WHATSAPP_PROVIDER",
    options: [
      { id: "meta", label: "Meta WhatsApp Cloud API", keys: ["WHATSAPP_TOKEN", "WHATSAPP_PHONE_NUMBER_ID", "WHATSAPP_VERIFY_TOKEN"], state: "ready" },
      { id: "twilio", label: "Twilio WhatsApp", keys: [], state: "planned" },
      { id: "none", label: "Off", keys: [], state: "ready", fallback: true },
    ],
  },
  {
    kind: "company_search",
    label: "Company finder",
    why: "finds firms of a trade in a region",
    env: "COMPANY_SEARCH_PROVIDER",
    options: [
      { id: "apify", label: "Apify (Google Maps)", keys: ["APIFY_TOKEN"], state: "ready" },
      { id: "import", label: "Imported list (npm run agents:outbound -- --import)", keys: [], state: "ready", fallback: true },
      // buyer finder sources next to the map (Javad 2026-12-25); COMPANY_SEARCH_SOURCES picks them, default all that can run
      { id: "apify-web", label: "Extra buyer source: Google web results (Apify)", keys: ["APIFY_TOKEN"], state: "ready", extra: true, note: "About $0.0035 per results page; drops directories and social sites." },
      { id: "ted", label: "Extra buyer source: EU public tenders (TED)", keys: [], state: "ready", extra: true, note: "Free, no key, reuse allowed. Public buyers that tendered for related things in the last 2 years." },
      { id: "ai-web", label: "Extra buyer source: AI web search (the active AI model)", keys: [], state: "ready", extra: true, note: "Only when the AI model has web search (Gemini, Claude). Names are checked against their own website." },
      { id: "osm", label: "Extra buyer source: OpenStreetMap", keys: [], state: "planned", extra: true, note: "Free; next option if map credit runs short." },
    ],
  },
  {
    kind: "people_search",
    label: "Decision-maker finder",
    why: "owners' and managers' names and roles",
    env: "PEOPLE_SEARCH_PROVIDER",
    options: [
      { id: "apollo", label: "Apollo.io", keys: ["APOLLO_API_KEY"], state: "ready" },
      { id: "none", label: "Role only + LinkedIn search link for a person", keys: [], state: "ready", fallback: true },
    ],
  },
  {
    kind: "storage",
    label: "File storage",
    why: "customer and partner files",
    env: "STORAGE_PROVIDER",
    options: [
      { id: "local", label: "Server disk (FILES_DIR)", keys: [], state: "ready", fallback: true },
      { id: "database", label: "Our Postgres database (hosts without a disk, e.g. Vercel; small files)", keys: [], state: "ready", fallback: true },
      { id: "s3", label: "Object storage, S3-compatible (Cloudflare R2: 10 GB free, EU bucket; Hetzner)", keys: ["S3_ENDPOINT", "S3_BUCKET", "S3_ACCESS_KEY_ID", "S3_SECRET_ACCESS_KEY"], state: "ready", note: "Keeps files out of the free database (its storage cap stops writes)." },
    ],
  },
  {
    kind: "payments",
    label: "Customer payments",
    why: "deposits, milestones, monthly fees",
    env: "PAYMENTS_PROVIDER",
    options: [
      { id: "bank-transfer", label: "Bank transfer: IBAN + EPC QR, marked paid in Finance", keys: [], state: "ready", fallback: true },
      { id: "stripe", label: "Stripe: card, Apple/Google Pay online for small amounts, card saved for monthly fees (no monthly fee; per payment ~1.5% + €0.25 for EU cards)", keys: ["STRIPE_SECRET_KEY", "STRIPE_WEBHOOK_SECRET"], state: "ready", note: "Test keys (sk_test_…) take no real money. A live key (sk_live_…) works only after Javad turns on Cockpit › Finance › Live online payments." },
      { id: "mock-online", label: "Mock online payment (tests)", keys: [], state: "ready", fallback: true },
    ],
  },
  {
    kind: "einvoice",
    label: "E-invoice (SdI)",
    why: "sends legal invoices to the tax system",
    env: "EINVOICE_PROVIDER",
    options: [
      { id: "manual", label: "Numbered here, sent by hand / accountant", keys: [], state: "ready", fallback: true },
      { id: "sdi-provider", label: "SdI intermediary (chosen after registration)", keys: [], state: "planned" },
    ],
  },
  {
    kind: "social",
    label: "Social posting",
    why: "approved LinkedIn posts and video scripts reach the network",
    env: "SOCIAL_PROVIDER",
    options: [
      { id: "manual", label: "Hand-over: the phone gets the text to copy and a button to the company page composer; you paste and press Post", keys: [], state: "ready", fallback: true },
      { id: "agent", label: "Our posting agent: Claude posts on the company page and your profile in your Chrome, then confirms with the post links", keys: [], state: "ready", fallback: true, note: "Free; needs Chrome with the Claude extension on at posting time. Set SOCIAL_PROVIDER=agent." },
      { id: "linkedin", label: "LinkedIn API (Share on LinkedIn, personal profile)", keys: ["LINKEDIN_ACCESS_TOKEN", "LINKEDIN_PERSON_URN"], state: "planned", note: "Needs a LinkedIn developer app linked to a company page; the token expires every 60 days." },
      { id: "mock", label: "Mock (tests)", keys: [], state: "ready", fallback: true },
    ],
  },
  {
    kind: "vat_check",
    label: "VAT number check",
    why: "reverse charge only for valid EU VAT numbers",
    env: "VAT_CHECK_PROVIDER",
    options: [
      { id: "vies", label: "EU VIES (free, official)", keys: [], state: "ready" },
      { id: "none", label: "Off (VIES_DISABLED=1): orders stay unchecked", keys: [], state: "ready", fallback: true },
    ],
  },
  {
    kind: "company_registry",
    label: "Company register lookup",
    why: "trust hub: is a company registered and active under this name (verified badge)",
    env: "COMPANY_REGISTRY_PROVIDER",
    options: [
      { id: "gleif", label: "GLEIF LEI register (free, official, no key)", keys: [], state: "ready" },
      { id: "registro-imprese", label: "Registro Imprese / OpenCorporates (paid, national registers)", keys: ["REGISTRY_API_KEY"], state: "planned" },
      { id: "none", label: "Off: companies upload their register extract, our team checks it", keys: [], state: "ready", fallback: true },
    ],
  },
  {
    kind: "news_feed",
    label: "News & launches feed",
    why: "solutions radar: new products and technology news to analyse every day",
    env: "NEWS_FEED_PROVIDER",
    options: [
      { id: "rss", label: "Public RSS feeds (Product Hunt, Show HN, TechCrunch, EU-Startups, Hugging Face, The Verge AI; RADAR_FEEDS overrides)", keys: [], state: "ready", note: "Free, no key. Only titles, links and short descriptions are read; what we publish is our own analysis with a source link." },
      { id: "producthunt", label: "Product Hunt API (categories, votes)", keys: ["PRODUCT_HUNT_TOKEN"], state: "planned" },
      { id: "mock", label: "Mock (tests)", keys: [], state: "ready", fallback: true },
    ],
  },
  {
    kind: "tenders",
    label: "Public tenders",
    why: "marketplace: open public tenders shown as real demand, with their official page",
    env: "TENDERS_PROVIDER",
    options: [
      { id: "ted", label: "EU public tenders (TED)", keys: [], state: "ready", note: "Free, no key, reuse allowed. Title, buyer, deadline and the official link only." },
      { id: "anac", label: "Italian tenders (ANAC open data)", keys: [], state: "planned" },
      { id: "none", label: "Off: no tenders in the marketplace", keys: [], state: "ready", fallback: true },
    ],
  },
  {
    kind: "analytics",
    label: "Product analytics",
    why: "what visitors do on the site: pages, clicks, funnels, session replay; finds where we lose customers",
    env: "ANALYTICS_PROVIDER",
    options: [
      { id: "posthog", label: "PostHog EU cloud (Frankfurt)", keys: ["POSTHOG_KEY"], state: "ready", note: "Free up to 1M events + 5k replays a month. Loads only after the visitor presses Accept all." },
      { id: "none", label: "No analytics", keys: [], state: "ready", fallback: true },
    ],
  },
  {
    kind: "embeddings",
    label: "Semantic search vectors",
    why: "search by meaning on the site, the public API and the MCP server for outside AI assistants",
    env: "EMBEDDINGS_PROVIDER",
    options: [
      { id: "gemini", label: "Google Gemini embeddings (free tier)", keys: ["GEMINI_API_KEY"], state: "ready", note: "Only public catalogue text is embedded (no personal data), so the free tier is fine." },
      { id: "openai-compatible", label: "OpenAI-compatible embeddings (Mistral, a local model …)", keys: [], state: "planned" },
      { id: "local", label: "Local word vectors (free, no key; matches words, not meaning)", keys: [], state: "ready", fallback: true },
    ],
  },
  {
    kind: "mailbox",
    label: "Company mailbox (Brain connector)",
    why: "a customer or partner connects its own mailbox: senders and subjects (never bodies) teach its Brain who it works with",
    env: "MAILBOX_PROVIDER",
    options: [
      { id: "gmail", label: "Gmail (Google sign-in, headers only)", keys: ["GOOGLE_CLIENT_ID", "GOOGLE_CLIENT_SECRET"], state: "ready", note: "Free. Unverified Google apps allow 100 test users; more needs Google's app verification." },
      { id: "outlook", label: "Outlook / Microsoft 365", keys: [], state: "planned" },
      { id: "mock", label: "Not connected (companies are told our team switches it on)", keys: [], state: "ready", fallback: true },
    ],
  },
  {
    kind: "team_chat",
    label: "Company team chat (Brain connector)",
    why: "a customer or partner connects Slack: one channel feeds its Brain, and the Brain posts what it learned and what waits",
    env: "TEAM_CHAT_PROVIDER",
    options: [
      { id: "slack", label: "Slack (Add to Slack, one channel)", keys: ["SLACK_CLIENT_ID", "SLACK_CLIENT_SECRET"], state: "ready", note: "Free Slack app; each company picks the channel." },
      { id: "teams", label: "Microsoft Teams", keys: [], state: "planned" },
      { id: "mock", label: "Not connected (companies are told our team switches it on)", keys: [], state: "ready", fallback: true },
    ],
  },
  {
    kind: "app_access",
    label: "Sign-in to delivered apps (My apps)",
    why: "customers and suppliers open the dashboards, forms and white-label apps we deliver through our own launch link; the vendor stays hidden and swappable",
    env: "APP_ACCESS_PROVIDER",
    options: [
      { id: "signed", label: "Signed sign-in token (HS256 JWT, 5 minutes) for white-label tools with single sign-on", keys: ["APP_SSO_SECRET"], state: "ready", note: "Free. Set the same secret in the white-label tool; each app picks link or signed in Cockpit › My apps." },
      { id: "link", label: "Plain link (the app has its own sign-in or is a shared dashboard)", keys: [], state: "ready", fallback: true },
    ],
  },
  {
    kind: "inbound_email",
    label: "Replies by email (rooms)",
    why: "a guest, supplier or customer answers a room email from their mailbox and the answer lands in the room, through the same filter",
    env: "INBOUND_EMAIL_PROVIDER",
    options: [
      { id: "brevo", label: "Brevo inbound parsing (MX of a reply subdomain → our webhook)", keys: ["INBOUND_EMAIL_DOMAIN", "INBOUND_EMAIL_SECRET"], state: "ready", note: "Free with the Brevo account. Needs two MX records on the reply subdomain and the webhook created once (guide business-plan/ops/reply-by-email-setup.md)." },
      { id: "none", label: "No replies by email: room emails link to the room", keys: [], state: "ready", fallback: true },
    ],
  },
  {
    kind: "sign_in",
    label: "Sign in with another account",
    why: "clients and partners sign in with Google, Microsoft, Apple, Facebook, GitHub or LinkedIn (only accounts we already know)",
    env: "SIGN_IN_PROVIDER",
    options: [
      { id: "email", label: "Email and password only", keys: [], state: "ready", fallback: true },
      { id: "google", label: "Google", keys: ["GOOGLE_CLIENT_ID", "GOOGLE_CLIENT_SECRET"], state: "ready", extra: true, note: "Free. Google Cloud console › OAuth client; redirect URL <APP_URL>/api/auth/callback/google." },
      { id: "microsoft", label: "Microsoft", keys: ["MICROSOFT_CLIENT_ID", "MICROSOFT_CLIENT_SECRET"], state: "ready", extra: true, note: "Free. Azure › App registrations; redirect URL <APP_URL>/api/auth/callback/microsoft." },
      { id: "apple", label: "Apple", keys: ["APPLE_CLIENT_ID", "APPLE_CLIENT_SECRET"], state: "ready", extra: true, note: "Needs an Apple Developer account (99 USD/year)." },
      { id: "facebook", label: "Facebook", keys: ["FACEBOOK_CLIENT_ID", "FACEBOOK_CLIENT_SECRET"], state: "ready", extra: true, note: "Free. Meta for Developers › Facebook Login." },
      { id: "github", label: "GitHub", keys: ["GITHUB_CLIENT_ID", "GITHUB_CLIENT_SECRET"], state: "ready", extra: true, note: "Free. GitHub › Settings › Developer settings › OAuth Apps." },
      { id: "linkedin", label: "LinkedIn", keys: ["LINKEDIN_CLIENT_ID", "LINKEDIN_CLIENT_SECRET"], state: "ready", extra: true, note: "Free. LinkedIn developer app with 'Sign In with LinkedIn using OpenID Connect'." },
    ],
  },
];

export type Env = Record<string, string | undefined>;

const has = (o: ProviderOption, env: Env) => o.keys.every((k) => Boolean(env[k]));

/**
 * The provider id for a kind: `<KIND>_PROVIDER` when set to a ready adapter, otherwise the first ready vendor
 * whose keys are all set, otherwise the first fallback.
 */
export function chosen(kind: ProviderKind, env: Env = process.env): string {
  const def = KINDS.find((k) => k.kind === kind)!;
  const wanted = env[def.env]?.trim();
  const ready = def.options.filter((o) => o.state === "ready" && !o.extra);
  if (wanted && ready.some((o) => o.id === wanted)) return wanted;
  return (ready.find((o) => !o.fallback && has(o, env)) ?? ready.find((o) => o.fallback) ?? ready[0]).id;
}

/** The active provider and whether it can work (its keys are set). A fallback counts as "not connected". */
export function providerStatus(kind: ProviderKind, env: Env = process.env) {
  const def = KINDS.find((k) => k.kind === kind)!;
  const id = chosen(kind, env);
  const opt = def.options.find((o) => o.id === id)!;
  const missing = opt.keys.filter((k) => !env[k]);
  return { kind, id, label: opt.label, note: opt.note ?? null, connected: !opt.fallback && missing.length === 0, missing, fallback: Boolean(opt.fallback) };
}

/** Every kind with its active provider and the alternatives (Cockpit › API & connections). */
export function providerBoard(env: Env = process.env) {
  return KINDS.map((d) => {
    const s = providerStatus(d.kind, env);
    // keys still missing for the chosen vendor, or for the first vendor when only the fallback runs
    const target = s.fallback ? d.options.find((o) => !o.fallback && !o.extra && o.state === "ready") : d.options.find((o) => o.id === s.id);
    return { ...d, active: s, keysToConnect: s.connected ? [] : (target?.keys ?? []).filter((k) => !env[k]) };
  });
}
