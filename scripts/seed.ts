import { createDb } from "../src/db";
import { eq } from "drizzle-orm";
import { organizations } from "../src/db/schema";
import { ensurePersona, syncPersonaSeeds } from "../src/server/persona";
import { seedPersonaZero } from "../src/server/persona-demo";
import { seedDelivery } from "../src/server/projects";
import { importTaxonomy } from "../src/server/catalog";
import { importResearchFiles, syncIndustrySites } from "../src/server/industry-sites";
import { ensureAdmin, MIN_PASSWORD } from "../src/server/team-login";
import { importTradePacks } from "../src/server/trades";
import { startRequestedIndustries } from "../src/server/industry-intake";

// Creates the internal organisation and the admin login. Safe to run again: runs on every deploy.
// ADMIN_EMAIL / ADMIN_PASSWORD always win, so changing them in the hosting settings + a redeploy resets the login.
// ADMIN_EMAIL=... ADMIN_PASSWORD=... ADMIN_NAME=... npm run seed
const { DATABASE_URL, ADMIN_EMAIL, ADMIN_PASSWORD, ADMIN_NAME = "Admin" } = process.env;
if (!DATABASE_URL || !ADMIN_EMAIL || !ADMIN_PASSWORD) {
  throw new Error("DATABASE_URL, ADMIN_EMAIL and ADMIN_PASSWORD are required");
}

const db = createDb(DATABASE_URL, 1);
if (ADMIN_PASSWORD.trim().length < MIN_PASSWORD) {
  // a short password must not stop the deploy (the site and "Forgot password?" keep working); the login stays as it was
  console.warn(`\n⚠ ADMIN_PASSWORD is shorter than ${MIN_PASSWORD} characters: cockpit login NOT changed. Use a longer one and redeploy.\n`);
} else {
  const r = await ensureAdmin(db, { email: ADMIN_EMAIL, password: ADMIN_PASSWORD, name: ADMIN_NAME });
  console.log(
    r.created
      ? `admin created: ${r.email}`
      : r.passwordChanged
        ? `admin password updated from ADMIN_PASSWORD: ${r.email} (all devices signed out)`
        : `admin exists, password unchanged: ${r.email}`,
  );
}
// persona #0: our own company's brain (doc 00 §10); the internal org exists once an admin was created
const [internal] = await db.select({ id: organizations.id }).from(organizations).where(eq(organizations.slug, "internal"));
if (internal) {
  await db.transaction((tx) => ensurePersona(tx, { type: "system", id: "seed" }, internal.id));
  await seedPersonaZero(db, internal.id);
}
// every customer's brain continues from its prospect's company page (linked by email where nobody linked it)
const seeds = await syncPersonaSeeds(db, { type: "system", id: "seed" });
if (seeds.linked || seeds.facts) console.log(`company brains: ${seeds.linked} customer(s) linked to their prospect, ${seeds.facts} public fact(s) carried over`);
// first protocols and catalogue packages (step 7); existing ones are kept
await seedDelivery(db);
// taxonomy (NACE Rev. 2.1, APQC) and hand-written research files into the database; then every industry × country
// site row → one draft per language; only changed pages wait for approval (risk tiers)
const tax = await importTaxonomy(db);
for (const t of tax.filter((x) => x.imported)) console.log(`taxonomy: ${t.scheme} ${t.version}, ${t.nodes} codes imported`);
// Preview deploys share the live database: they never write research, pages or trade packs there (they read the files
// in data/ directly, src/server/trades.ts tradeFileMode). Only the production deploy imports them.
if (process.env.VERCEL_ENV === "preview") {
  console.log("preview deploy: research files, industry pages and trade packs NOT imported (previews read data/ files)");
} else {
  // industries asked for as data (data/industry-requests/*.json, one sentence each): each request id starts once
  const req = await startRequestedIndustries(db, { type: "system", id: "seed" });
  for (const r of req.started) console.log(`industry started: ${r}`);
  for (const r of req.failed) console.warn(`⚠ industry request not started: ${r}`);
  const files = await importResearchFiles(db, { type: "system", id: "seed" });
  if (files) console.log(`industry sites: ${files} research file(s) imported`);
  const sites = await syncIndustrySites(db, { type: "system", id: "seed" });
  console.log(`industry sites: ${sites.sites} researched, ${sites.drafts} page(s) sent for approval, ${sites.unchanged} unchanged`);
  for (const b of sites.blocked) console.warn(`⚠ industry site not built: ${b}`);
  // trade packs (data/trades/*.json): one draft per language, a person approves (new page = high risk)
  const packs = await importTradePacks(db, { type: "system", id: "seed" });
  console.log(`industry pages: ${packs.drafts} trade pack(s) sent for approval, ${packs.unchanged} unchanged`);
  for (const b of packs.blocked) console.warn(`⚠ trade pack not sent: ${b}`);
}
await db.$client.end();
