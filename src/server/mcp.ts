import { createHash } from "node:crypto";
import { and, count, eq, gte, sql } from "drizzle-orm";
import { z } from "zod";
import type { Db } from "@/db";
import { agentRuns } from "@/db/schema";
import { networkCopy } from "@/config/network-copy";
import { BRAND } from "@/mock/data";
import { AppError } from "./errors";
import { publicHub, publicIndustries, publicOfferings } from "./public-catalog";
import { search } from "./search";

/*
 * MCP server for outside AI assistants and buyer agents (2026-12-11, AI-modernity gap "no MCP server"): POST /api/mcp,
 * Streamable HTTP transport, stateless, JSON responses, no login. READ-ONLY: it can search and read our public catalogue
 * (offerings, industries, industry × country hubs) and the Persona Marketplace status, nothing else. No personal data, no
 * writes; ordering stays on POST /api/v1/orders with its own checks. Each call is logged in agent_runs (agent
 * "mcp-server", hashed caller) for the cockpit KPI and a per-caller hourly cap.
 * Later (Persona Marketplace): company Personas that opted in become readable here, then offers between Personas with the
 * company's approval (doc 00 §10, gate G3).
 */

export const MCP_AGENT = "mcp-server";
export const MCP_PER_HOUR = Number(process.env.MCP_PER_HOUR ?? 120);
export const PROTOCOL_VERSIONS = ["2025-11-25", "2025-06-18", "2025-03-26"];

type Rpc = { jsonrpc: "2.0"; id?: string | number | null; method: string; params?: Record<string, unknown> };
type Tool = { name: string; title: string; description: string; inputSchema: Record<string, unknown>; run: (db: Db, args: Record<string, unknown>) => Promise<unknown> };

const str = (d: string, extra: Record<string, unknown> = {}) => ({ type: "string", description: d, ...extra });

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
    name: "persona_marketplace_status",
    title: "Persona Marketplace status",
    description: "Status of the Persona Marketplace, where companies' digital twins meet, present their services and products and close deals (with each other and with AI assistants), and how a company joins.",
    inputSchema: { type: "object", properties: { locale: str("Language", { enum: ["en-gb", "it-it", "de-de", "fa-ir"] }) } },
    run: async (_db, a) => {
      const locale = typeof a.locale === "string" && /^(en-gb|it-it|de-de|fa-ir)$/.test(a.locale) ? a.locale : "en-gb";
      const c = networkCopy(locale);
      return { status: "waiting_list", summary: c.sub, rules: c.steps.map((s) => `${s.t}: ${s.d}`), disclosure: c.trust, join: `${process.env.APP_URL ?? ""}/${locale}/persona#network` };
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

async function handleOne(db: Db, msg: Rpc, ctx: { who: string; now: Date; client?: string }) {
  switch (msg.method) {
    case "initialize": {
      const asked = typeof msg.params?.protocolVersion === "string" ? msg.params.protocolVersion : "";
      return ok(msg.id, {
        protocolVersion: PROTOCOL_VERSIONS.includes(asked) ? asked : PROTOCOL_VERSIONS[0],
        capabilities: { tools: { listChanged: false } },
        serverInfo: { name: "legend-partner-catalogue", title: `${BRAND} catalogue`, version: "1.0.0" },
        instructions: `Read-only access to ${BRAND}'s public catalogue: industries, industry × country hubs, offerings with EUR prices, and the Persona Marketplace status. Start with search or list_industries. To buy, follow the order instructions in list_offerings; a person at ${BRAND} confirms every order.`,
      });
    }
    case "ping":
      return ok(msg.id, {});
    case "tools/list":
      return ok(msg.id, { tools: TOOLS.map(({ run: _run, ...t }) => ({ ...t, annotations: { readOnlyHint: true, openWorldHint: false } })) });
    case "tools/call": {
      const name = String(msg.params?.name ?? "");
      const tool = TOOLS.find((t) => t.name === name);
      if (!tool) return fail(msg.id, -32602, `unknown tool: ${name}`);
      if (!(await underCap(db, ctx.who, ctx.now))) return fail(msg.id, -32000, "too many calls this hour; try again later");
      const args = (msg.params?.arguments ?? {}) as Record<string, unknown>;
      let okRun = true;
      let result: unknown;
      try {
        const data = await tool.run(db, args);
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
export async function handleMcp(db: Db, body: unknown, ctx: { ip: string | null; client?: string; now?: Date }) {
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
    out.push(await handleOne(db, p.data as Rpc, { who, now, client: ctx.client }));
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
