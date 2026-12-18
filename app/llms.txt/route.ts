import { getDb } from "@/db";
import { LOCALES } from "@/config/locales";
import { listPublished } from "@/server/content";
import { transformationCopy } from "@/config/transformation-copy";
import { CORE_PROCESSES, PATH } from "@/config/path";
import { scoutingCopy } from "@/config/scouting-copy";
import { consultingCopy } from "@/config/consulting-copy";
import { customCopy } from "@/config/custom-copy";
import { futureCopy } from "@/config/future";

export const dynamic = "force-dynamic";

// Machine-readable index for AI agents (https://llmstxt.org), generated from published content.
export async function GET() {
  const base = process.env.APP_URL ?? "";
  const pages = await listPublished(getDb());
  const lines = [
    `# ${process.env.SITE_NAME ?? "Genesis"}`,
    "",
    `> ${process.env.SITE_DESCRIPTION ?? "Digital transformation and AI transformation partner for small and mid-sized companies: we find, integrate and run the right technology for each industry, for a fixed monthly fee, and report the result every month."}`,
    "",
    "## Services",
    "",
    // Digital & AI transformation (Javad 2026-12-12): one of our basic services, in every language
    ...Object.keys(LOCALES).map((l) => `- [${transformationCopy(l).meta.title}](${base}/${l}/transformation): ${transformationCopy(l).meta.description}`),
    // Technology Scouting & Integration (Javad 2026-12-12)
    ...Object.keys(LOCALES).map((l) => `- [${scoutingCopy(l).meta.title}](${base}/${l}/technology-scouting): ${scoutingCopy(l).meta.description}`),
    // AI consulting & diagnosis (Javad 2026-12-18): free talk, fixed-price diagnosis, AI training; no hourly fees
    ...Object.keys(LOCALES).map((l) => `- [${consultingCopy(l).meta.title}](${base}/${l}/consulting): ${consultingCopy(l).meta.description}`),
    // problems we do not list: a dedicated solution, answer within one working day (POST /api/v1/custom-requests)
    ...Object.keys(LOCALES).map((l) => `- [${customCopy(l).title}](${base}/${l}/transformation#custom): ${customCopy(l).sub}`),
    "",
    // the one AI transformation path (Javad 2026-12-13): a level = share of 12 core processes (APQC) that run on their own
    "## AI transformation path (L0–L5)",
    "",
    ...PATH.map((l) => `- ${l.level} ${l.name.en} (${l.share} of work automated${l.free ? ", free" : ""}${l.recommended ? ", recommended" : ""}): ${l.desc.en} Done when: ${l.exit.en}.`),
    `- Measured on 12 core processes: ${CORE_PROCESSES.map((p) => `${p.name.en} (APQC ${p.apqc})`).join("; ")}. Score = points ÷ 36 (0 by hand … 3 runs on its own).`,
    "",
    "## Research",
    "",
    // Insights › Future research (2026-12-13): future of work, future of business, agentic commerce, autonomous companies
    ...Object.keys(LOCALES).map((l) => `- [${futureCopy(l).meta.title}](${base}/${l}/media/future): ${futureCopy(l).meta.description}`),
    "",
    "## For AI assistants and agents",
    "",
    `- [MCP server](${base}/api/mcp): read-only tools search, list_offerings, list_packages, list_industries, get_industry_hub, persona_marketplace_status (Streamable HTTP, POST JSON-RPC)`,
    `- [Catalogue (JSON)](${base}/api/v1/catalog): offerings, EUR prices, milestones, guaranteed acceptance criteria, how to order`,
    `- [Search (JSON)](${base}/api/v1/search?q=missed%20calls): search by meaning across industries, hubs, offerings and pages`,
    "",
  ];
  for (const locale of Object.keys(LOCALES)) {
    const own = pages.filter((p) => p.locale === locale);
    if (own.length === 0) continue;
    lines.push(`## ${LOCALES[locale as keyof typeof LOCALES].label}`, "");
    for (const p of own) lines.push(`- [${p.title}](${base}/${p.locale}/${p.type === "future" ? `media/${p.slug}` : p.slug})${p.summary ? `: ${p.summary}` : ""}`);
    lines.push("");
  }
  return new Response(lines.join("\n"), {
    headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "public, s-maxage=600" },
  });
}
