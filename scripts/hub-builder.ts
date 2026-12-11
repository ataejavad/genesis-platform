import { parseArgs } from "node:util";
import { createDb } from "../src/db";
import { importTaxonomy } from "../src/server/catalog";
import { hubFactory } from "../src/server/hub-factory";
import { importResearchFiles } from "../src/server/industry-sites";

/*
 * Hub factory by hand (doc 15 §6ه.2, 2026-12-11): npm run agents:hubs [-- --dry]
 * The same pass the orchestrator runs every day (job hubs.factory): import hand-written research files, start new
 * sites from their row, research due sites on the web, fill missing languages, send changed pages as drafts.
 * Needs DATABASE_URL. Research and translation need a connected AI model (LLM_PROVIDER); without one they wait.
 */
const { values } = parseArgs({ options: { dry: { type: "boolean" } } });
const url = process.env.DATABASE_URL;
if (!url) throw new Error("DATABASE_URL is not set");
const db = createDb(url, 1);
const system = { type: "system", id: "hub-builder" } as const;
try {
  const tax = await importTaxonomy(db);
  console.log(tax.map((t) => `${t.scheme}: ${t.nodes} codes${t.imported ? " (imported)" : ""}`).join(" · "));
  const files = await importResearchFiles(db, system);
  console.log(`research files imported: ${files}`);
  if (!values.dry) {
    const r = await hubFactory(db);
    console.log(JSON.stringify(r, null, 1));
    if (r.blocked.length) process.exitCode = 1;
  }
} finally {
  await db.$client.end();
}
