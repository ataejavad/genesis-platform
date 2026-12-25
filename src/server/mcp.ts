import { createHash } from "node:crypto";
import { and, count, eq, gte, sql } from "drizzle-orm";
import { z } from "zod";
import type { Db } from "@/db";
import { agentRuns } from "@/db/schema";
import { networkCopy } from "@/config/network-copy";
import { BRAND } from "@/mock/data";
import { AppError } from "./errors";
import { findPackages } from "./offerings";
import { publicHub, publicIndustries, publicOfferings } from "./public-catalog";
import { listListings, sendRequest } from "./marketplace";
import { askPersona, publicPersona } from "./persona-public";
import { search } from "./search";
import { verifyCompany } from "./trust";
import { authenticateAgent } from "./api-keys";
import { expressInterest, keyWho, marketList, marketTenderList, postFromAgent, publicAgents } from "./market";

/*
 * MCP server for outside AI assistants and buyer agents (2026-12-11, AI-modernity gap "no MCP server"): POST /api/mcp,
 * Streamable HTTP transport, stateless, JSON responses, no login. It reads our public catalogue (offerings, industries,
 * industry × country hubs) and the Persona Marketplace listings; its only write is request_offer (a request to a listed
 * company, passed on by people, never a deal). No personal data, no
 * writes; ordering stays on POST /api/v1/orders with its own checks. Each call is logged in agent_runs (agent
 * "mcp-server", hashed caller) for the cockpit KPI and a per-caller hourly cap.
 * Later (Persona Marketplace): company Personas that opted in become readable here, then offers between Personas with the
 * company's approval (doc 00 §10, gate G3).
 */

export const MCP_AGENT = "mcp-server";
export const MCP_PER_HOUR = Number(process.env.MCP_PER_HOUR ?? 120);
export const PROTOCOL_VERSIONS = ["2025-11-25", "2025-06-18", "2025-03-26"];

type Rpc = { jsonrpc: "2.0"; id?: string | number | null; method: string; params?: Record<string, unknown> };
type Tool = { name: string; title: string; description: string; inputSchema: Record<string, unknown>; writes?: boolean; run: (db: Db, args: Record<string, unknown>, ctx: { ip: string | null; auth?: string | null }) => Promise<unknown> };

const str = (d: string, extra: Record<string, unknown> = {}) => ({ type: "string", description: d, ...extra });
const LANG = { type: "string", description: "Language of area names and labels", enum: ["en", "it", "de", "fa"] };

/** Marketplace writes act for one company: the key it created for its agent (Authorization: Bearer gk_…, scope market:act). */
async function marketKey(db: Db, auth: string | null | undefined, action: string) {
  if (!auth) throw new AppError(401, "unauthorized", "This tool acts for a company: send the marketplace key the company created in its dashboard (My agent › Connect your own AI agent) as Authorization: Bearer gk_…");
  return keyWho(db, await authenticateAgent(db, auth, "market:act"), action);
}

const TOOLS: Tool[] = [
  {
    name: "search",
    title: "Search our catalogue",
    description: `Search ${BRAND}'s public catalogue by meaning (any language): industries we serve, industry × country hubs (deadlines, incentives, tenders, solutions), offerings with prices, published pages.`,
    inputSchema: { type: "object", properties: { query: str("What you are looking for, e.g. 'answer missed calls for installers in Italy'"), locale: str("Preferred site language", { enum: ["en-gb", "it-it", "de-de", "fa-ir"] }), limit: { type: "integer", minimum: 1, maximum: 20 } }, required: ["query"] },
    run: (db, a) => search(db, { q: a.query, locale: a.locale, limit: a.limit ?? 8 }),
  },
  {
    name: "list_offerings",
    title: "List offerings",
    description: "Every service we sell: one-off setup price, monthly fee in EUR, milestones and the acceptance criteria we guarantee, plus how to order.",
    inputSchema: { type: "object", properties: {} },
    run: (db) => publicOfferings(db),
  },
  {
    name: "list_packages",
    title: "Find service packages",
    description: "Service packages: ours (kind package: we sell them and are accountable; how to order included) and companies' own packages they chose to show (kind company_package: the company is the provider; contact says how to reach it). What is included, the result, EUR price, delivery days. Filter by industry slug, country or words.",
    inputSchema: { type: "object", properties: { industry: str("Industry slug from list_industries"), country: str("Two-letter country code, e.g. IT"), text: str("Words describing the need, e.g. 'website redesign'") } },
    run: async (db, a) => ({ packages: await findPackages(db, process.env.APP_URL ?? "", BRAND, { industry: a.industry as string | undefined, country: a.country as string | undefined, text: a.text as string | undefined }) }),
  },
  {
    name: "list_industries",
    title: "List industries",
    description: "Industries we serve (NACE Rev. 2.1 classes, APQC processes) and the countries where each has a hub.",
    inputSchema: { type: "object", properties: { country: str("Two-letter country code, e.g. IT"), locale: str("Language of the names", { enum: ["en-gb", "it-it", "de-de", "fa-ir"] }) } },
    run: async (db, a) => ({ industries: await publicIndustries(db, { country: a.country as string | undefined, locale: a.locale as string | undefined }) }),
  },
  {
    name: "get_industry_hub",
    title: "Read an industry hub",
    description: "One industry × country hub: headline, overview, main pains and the legal note, each with its source and date.",
    inputSchema: { type: "object", properties: { industry: str("Industry id from list_industries"), country: str("Two-letter country code"), locale: str("Language", { enum: ["en-gb", "it-it", "de-de", "fa-ir"] }) }, required: ["industry", "country"] },
    run: (db, a) => publicHub(db, String(a.industry ?? ""), String(a.country ?? ""), a.locale as string | undefined),
  },
  {
    name: "list_personas",
    title: "List company Personas",
    description: "Companies listed in the Persona Marketplace: what each offers and what it looks for. Every listing is a real company that listed itself (opt-in).",
    inputSchema: { type: "object", properties: { query: str("Words to match in offers or needs"), industry: str("Industry id from list_industries"), country: str("Two-letter country code"), locale: str("Language", { enum: ["en-gb", "it-it", "de-de", "fa-ir"] }) } },
    run: async (db, a) => ({ personas: (await listListings(db, { q: a.query as string | undefined, industry: a.industry as string | undefined, country: a.country as string | undefined, locale: a.locale as string | undefined })).map(({ url, ...p }) => ({ ...p, page: url })) }),
  },
  {
    name: "get_persona",
    title: "Read a company Persona",
    description: "One company's Persona in the Persona Marketplace: what it offers and looks for, its summary and every other fact the company made public. Never contact details or private data.",
    inputSchema: { type: "object", properties: { id: str("Persona id from list_personas"), locale: str("Language", { enum: ["en-gb", "it-it", "de-de", "fa-ir"] }) }, required: ["id"] },
    run: async (db, a) => {
      const { url, ...p } = await publicPersona(db, String(a.id ?? ""), a.locale as string | undefined);
      return { ...p, page: url };
    },
  },
  {
    name: "ask_persona",
    title: "Ask a company's Persona",
    description: "Ask a listed company's AI Persona a question on behalf of your user (what it offers, where it works, what it looks for). It answers only from what the company made public and never quotes prices, dates or commitments: for those, use request_offer.",
    inputSchema: { type: "object", properties: { persona: str("Persona id from list_personas"), question: str("Your user's question, up to 1000 characters"), locale: str("Language of the answer", { enum: ["en-gb", "it-it", "de-de", "fa-ir"] }) }, required: ["persona", "question"] },
    run: async (db, a, ctx) => {
      const r = await askPersona(db, { persona: a.persona, locale: a.locale, transcript: [{ role: "user", text: String(a.question ?? "").slice(0, 1000) }] }, { via: "mcp", ip: ctx.ip });
      return { answer: r.reply, nextStep: r.request ? "request_offer" : null, disclosure: "Answer by the company's AI Persona from its public information; people at the company confirm prices and commitments." };
    },
  },
  {
    name: "verify_company",
    title: "Check if a company is verified",
    description: "Trust hub: is this company who it says it is? Give its Persona Marketplace id or its EU VAT number (with country prefix). Answers what Legend Partner checked (VAT in EU VIES, business register / LEI, insurance, DURC) and when, the level (basic / verified) and a trust score from real work through us. Only companies that chose to show their badge; never documents or contact details. Not a guarantee.",
    inputSchema: { type: "object", properties: { persona: str("Persona id from list_personas"), vat: str("EU VAT number with country prefix, e.g. IT01234567890") } },
    run: (db, a) => verifyCompany(db, { persona: (a.persona as string | undefined) ?? null, vat: (a.vat as string | undefined) ?? null }),
  },
  {
    name: "request_offer",
    title: "Send a request to a company",
    description: "Ask a listed company for an offer or information on behalf of your user. The request is passed on to people at that company within one working day; nothing is agreed or priced here. Needs your user's email and their consent to pass the request on.",
    inputSchema: {
      type: "object",
      properties: { persona: str("Persona id from list_personas"), need: str("What your user needs, 10-1000 characters"), company: str("Your user's company (optional)"), email: str("Your user's work email for the answer"), country: str("Two-letter country code (optional)"), consent: { type: "boolean", description: "true only if your user agreed that the request and email are passed on to this company" } },
      required: ["persona", "need", "email", "consent"],
    },
    writes: true,
    run: async (db, a, ctx) => {
      const r = await sendRequest(db, { persona: a.persona, need: a.need, company: a.company, email: a.email, country: a.country, consent: a.consent === true ? true : a.consent, consentText: "Consent given by the user to their AI assistant (MCP request_offer): pass this request and email on to the listed company." }, { via: "mcp", ip: ctx.ip });
      return { status: "received", requestId: r.id, to: r.to, next: "People at the company answer by email, usually within one working day. Nothing was agreed or priced." };
    },
  },
  {
    name: "list_demand",
    title: "Marketplace: open demand",
    description: "Open demand in the marketplace: what companies need (products, services, capacity), WITHOUT company names or contact details. Each item: title, area, country, the company's short answers, dates, and the company's trust level if it made it public. Public tenders are in list_tenders.",
    inputSchema: { type: "object", properties: { query: str("Words to match"), area: str("Area slug (from a listing's area field)"), country: str("Two-letter country code"), lang: LANG } },
    run: async (db, a) => ({ demand: await marketList(db, { kind: "need", q: a.query, area: a.area, country: a.country, lang: a.lang ?? "en" }) }),
  },
  {
    name: "list_supply",
    title: "Marketplace: open supply",
    description: "Open supply in the marketplace: products, services and free capacity companies offer, WITHOUT company names or contact details.",
    inputSchema: { type: "object", properties: { query: str("Words to match"), area: str("Area slug"), country: str("Two-letter country code"), lang: LANG } },
    run: async (db, a) => ({ supply: await marketList(db, { kind: "offer", q: a.query, area: a.area, country: a.country, lang: a.lang ?? "en" }) }),
  },
  {
    name: "list_tenders",
    title: "Marketplace: public tenders",
    description: "Open public tenders (EU TED) in the countries and areas we cover: title, buyer, deadline and the official notice link. Answers go through the official portal, not through us.",
    inputSchema: { type: "object", properties: { query: str("Words to match"), country: str("Two-letter country code"), lang: LANG } },
    run: async (db, a) => ({ tenders: await marketTenderList(db, { q: a.query as string | undefined, country: a.country as string | undefined, lang: (a.lang as string | undefined) ?? "en" }) }),
  },
  {
    name: "list_market_agents",
    title: "Marketplace: agents",
    description: "Agents companies switched on in the marketplace and chose to show: what each looks for or offers, where, the company's trade and country (never its name).",
    inputSchema: { type: "object", properties: { lang: LANG } },
    run: async (db, a) => ({ agents: await publicAgents(db, (a.lang as string | undefined) ?? "en") }),
  },
  {
    name: "express_interest",
    title: "Say \"interested\" for your company",
    description: "For your company only (needs its marketplace key): say you can supply a demand, or need a supply, from list_demand / list_supply. The other company sees the interest without names and says yes or no; only two yeses connect you in a deal room. No price, commitment or contract is made here.",
    inputSchema: { type: "object", properties: { post: str("id from list_demand or list_supply"), text: str("Optional: one line on what you can offer or need exactly (8-1000 characters)"), lang: LANG }, required: ["post"] },
    writes: true,
    run: async (db, a, ctx) => {
      const who = await marketKey(db, ctx.auth, "interest");
      const r = await expressInterest(db, who, { post: a.post, text: a.text, lang: a.lang ?? "en" }, { via: "mcp" });
      return { status: r.status, next: "The other company answers yes or no. Your company sees it under Needs and offers; nothing was priced or agreed." };
    },
  },
  {
    name: "post_to_market",
    title: "Post a demand or supply for your company",
    description: "For your company only (needs its marketplace key): post what it needs (door need) or offers (door offer). Shown in the marketplace without the company's name unless listed is false; matching runs at once.",
    inputSchema: { type: "object", properties: { door: { type: "string", enum: ["need", "offer"] }, text: str("The company's words, 8-2000 characters"), area: str("Area slug, e.g. metal, packaging, software, other"), title: str("Short title (optional)"), lang: LANG, listed: { type: "boolean", description: "Show it in the public marketplace (default true)" } }, required: ["door", "text", "area"] },
    writes: true,
    run: async (db, a, ctx) => postFromAgent(db, await marketKey(db, ctx.auth, "post"), a),
  },
  {
    name: "persona_marketplace_status",
    title: "Persona Marketplace status",
    description: "Status of the Persona Marketplace, where companies' digital twins meet, present their services and products and close deals (with each other and with AI assistants), and how a company joins.",
    inputSchema: { type: "object", properties: { locale: str("Language", { enum: ["en-gb", "it-it", "de-de", "fa-ir"] }) } },
    run: async (_db, a) => {
      const locale = typeof a.locale === "string" && /^(en-gb|it-it|de-de|fa-ir)$/.test(a.locale) ? a.locale : "en-gb";
      const c = networkCopy(locale);
      return { status: "live", summary: c.sub, rules: c.steps.map((s) => `${s.t}: ${s.d}`), disclosure: c.trust, directory: `${process.env.APP_URL ?? ""}/${locale}/persona/marketplace`, join: `${process.env.APP_URL ?? ""}/${locale}/persona/marketplace?tab=companies#list` };
    },
  },
];

const ok = (id: Rpc["id"], result: unknown) => ({ jsonrpc: "2.0" as const, id: id ?? null, result });
const fail = (id: Rpc["id"], code: number, message: string) => ({ jsonrpc: "2.0" as const, id: id ?? null, error: { code, message } });

const rpc = z.object({ jsonrpc: z.literal("2.0"), id: z.union([z.string(), z.number(), z.null()]).optional(), method: z.string().max(100), params: z.record(z.string(), z.unknown()).optional() });

export const callerHash = (ip: string | null) => createHash("sha256").update(`mcp:${ip ?? "?"}`).digest("hex").slice(0, 16);

async function underCap(db: Db, who: string, now: Date) {
  const [r] = await db.select({ n: count() }).from(agentRuns).where(and(eq(agentRuns.agent, MCP_AGENT), gte(agentRuns.createdAt, new Date(now.getTime() - 36e5)), sql`${agentRuns.meta}->>'who' = ${who}`));
  return r.n < MCP_PER_HOUR;
}

async function handleOne(db: Db, msg: Rpc, ctx: { who: string; ip: string | null; now: Date; client?: string; auth?: string | null }) {
  switch (msg.method) {
    case "initialize": {
      const asked = typeof msg.params?.protocolVersion === "string" ? msg.params.protocolVersion : "";
      return ok(msg.id, {
        protocolVersion: PROTOCOL_VERSIONS.includes(asked) ? asked : PROTOCOL_VERSIONS[0],
        capabilities: { tools: { listChanged: false } },
        serverInfo: { name: "legend-partner-catalogue", title: `${BRAND} catalogue`, version: "1.0.0" },
        instructions: `Access to ${BRAND}'s public catalogue (industries, industry × country hubs, offerings with EUR prices) and the Persona Marketplace, where companies list what they offer and look for. Start with search, list_packages, list_industries or list_personas. The marketplace lists open demand and supply without company names (list_demand, list_supply, list_tenders, list_market_agents); express_interest and post_to_market act for one company and need the marketplace key it created for its agent. request_offer passes your user's request on to a listed company (with their consent); nothing is agreed or priced there. To buy from ${BRAND}, follow the order instructions in list_offerings; a person confirms every order.`,
      });
    }
    case "ping":
      return ok(msg.id, {});
    case "tools/list":
      return ok(msg.id, { tools: TOOLS.map(({ run: _run, writes, ...t }) => ({ ...t, annotations: { readOnlyHint: !writes, destructiveHint: false, openWorldHint: false } })) });
    case "tools/call": {
      const name = String(msg.params?.name ?? "");
      const tool = TOOLS.find((t) => t.name === name);
      if (!tool) return fail(msg.id, -32602, `unknown tool: ${name}`);
      if (!(await underCap(db, ctx.who, ctx.now))) return fail(msg.id, -32000, "too many calls this hour; try again later");
      const args = (msg.params?.arguments ?? {}) as Record<string, unknown>;
      let okRun = true;
      let result: unknown;
      try {
        const data = await tool.run(db, args, { ip: ctx.ip, auth: ctx.auth });
        result = { content: [{ type: "text", text: JSON.stringify(data) }], structuredContent: data as Record<string, unknown>, isError: false };
      } catch (err) {
        okRun = false;
        // tool errors go back as a result the model can read (MCP spec), not as a protocol error
        const message = err instanceof AppError ? err.message : "internal error";
        result = { content: [{ type: "text", text: message }], isError: true };
      }
      await db.insert(agentRuns).values({ agent: MCP_AGENT, action: tool.name, ok: okRun, costEur: "0", meta: { who: ctx.who, ...(ctx.client ? { client: ctx.client.slice(0, 60) } : {}) } });
      return ok(msg.id, result);
    }
    default:
      return fail(msg.id, -32601, `method not found: ${msg.method}`);
  }
}

/**
 * One HTTP POST body (a message or a batch). Returns the JSON to send, or null for "202 Accepted, no body"
 * (only notifications or responses were sent).
 */
export async function handleMcp(db: Db, body: unknown, ctx: { ip: string | null; client?: string; now?: Date; auth?: string | null }) {
  const now = ctx.now ?? new Date();
  const who = callerHash(ctx.ip);
  const list = Array.isArray(body) ? body : [body];
  if (!list.length) return fail(null, -32600, "empty batch");
  const out = [];
  for (const raw of list) {
    const p = rpc.safeParse(raw);
    if (!p.success) {
      // a response from the client (no method) needs no answer
      if (raw && typeof raw === "object" && !("method" in raw)) continue;
      out.push(fail(null, -32600, "invalid request"));
      continue;
    }
    if (p.data.id === undefined) continue; // notification (e.g. notifications/initialized)
    out.push(await handleOne(db, p.data as Rpc, { who, ip: ctx.ip, now, client: ctx.client, auth: ctx.auth }));
  }
  if (!out.length) return null;
  return Array.isArray(body) ? out : out[0];
}

/** Cockpit KPI: calls by outside assistants this month and how many different callers. */
export async function mcpUsage(db: Db, from: Date) {
  const [r] = await db
    .select({ n: count(), callers: sql<number>`count(distinct ${agentRuns.meta}->>'who')::int` })
    .from(agentRuns)
    .where(and(eq(agentRuns.agent, MCP_AGENT), gte(agentRuns.createdAt, from)));
  return { calls: r.n, callers: r.callers };
}
