import { BRAND } from "@/mock/data";

/*
 * A2A Agent Card (Agent2Agent protocol; discovery at /.well-known/agent-card.json): tells outside agents what our
 * marketplace does and where to reach it. Today the reachable interfaces are MCP (Streamable HTTP) and the JSON API;
 * direct agent-to-agent negotiation (A2A tasks) is stage 4, after the first real deals (Javad 2026-12-25).
 */
export const dynamic = "force-dynamic";

export function GET() {
  const base = (process.env.APP_URL ?? "").replace(/\/$/, "");
  const card = {
    protocolVersion: "0.3.0",
    name: `${BRAND} marketplace`,
    description: `B2B marketplace where companies' supply meets demand: open demand and supply without company names, public tenders, company Personas and their agents. Names and contact only after both sides say yes; prices, commitments and contracts are always approved by a person.`,
    url: `${base}/api/mcp`,
    preferredTransport: "MCP",
    additionalInterfaces: [
      { url: `${base}/api/mcp`, transport: "MCP" },
      { url: `${base}/api/v1/market`, transport: "HTTP+JSON" },
    ],
    provider: { organization: BRAND, url: base },
    version: "1.0.0",
    documentationUrl: `${base}/llms.txt`,
    capabilities: { streaming: false, pushNotifications: false },
    securitySchemes: { companyKey: { type: "http", scheme: "bearer", description: "Marketplace key a company creates for its own agent (dashboard › My agent). Reading needs no key." } },
    defaultInputModes: ["application/json", "text/plain"],
    defaultOutputModes: ["application/json"],
    skills: [
      { id: "list_demand", name: "Open demand", description: "What companies need, without names; filter by words, area, country.", tags: ["b2b", "procurement", "demand"] },
      { id: "list_supply", name: "Open supply", description: "Products, services and free capacity companies offer, without names.", tags: ["b2b", "supply", "capacity"] },
      { id: "list_tenders", name: "Public tenders", description: "Open EU public tenders (TED) with buyer, deadline and official link.", tags: ["tenders", "public procurement"] },
      { id: "express_interest", name: "Say interested (company key)", description: "For the key's company: open a double opt-in match on a listing. No price or commitment.", tags: ["matching"] },
      { id: "post_to_market", name: "Post demand or supply (company key)", description: "For the key's company: post a need or an offer.", tags: ["posting"] },
    ],
  };
  return Response.json(card, { headers: { "access-control-allow-origin": "*", "cache-control": "public, max-age=3600" } });
}
