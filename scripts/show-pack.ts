/*
 * Prints an industry's trade-pack drafts as the writer left them (GitHub Actions, hub-factory.yml with input "show"),
 * so the engine's raw output can be read without the cockpit. Read only: it changes nothing.
 */
import { and, eq } from "drizzle-orm";
import { getDb } from "../src/db";
import { contentItems } from "../src/db/schema";
import { PACK_SLUG } from "../src/server/trades";
import { latestResearch } from "../src/server/industry-sites";

async function main() {
  const industry = (process.argv[2] ?? "").trim();
  if (!/^[a-z0-9-]+$/.test(industry)) throw new Error("give an industry slug, e.g. bakery");
  const db = getDb();
  const rows = await db.select().from(contentItems).where(and(eq(contentItems.type, "trade-pack"), eq(contentItems.slug, PACK_SLUG(industry))));
  if (!rows.length) console.log(`no trade pack for ${industry}`);
  for (const r of rows) {
    console.log(`=== ${r.slug} · ${r.locale} · ${r.status} · updated ${r.updatedAt.toISOString()}`);
    let body: unknown = r.body;
    try {
      body = JSON.parse(r.body);
    } catch {}
    console.log(typeof body === "string" ? body : JSON.stringify(body, null, 1));
  }
  // the research each country's page is built from (for a local preview of the page)
  for (const { research } of (await latestResearch(db)).filter((x) => x.research.industry === industry)) {
    console.log(`=== research ${research.industry}-${research.country} · ${research.researchedAt}`);
    console.log(JSON.stringify(research));
  }
  process.exit(0);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
