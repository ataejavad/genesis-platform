import { migrate } from "drizzle-orm/postgres-js/migrator";
import { createDb } from "../src/db";

// Tests need a throwaway Postgres: TEST_DATABASE_URL=postgres://.../genesis_test npm test
export default async function setup() {
  const url = process.env.TEST_DATABASE_URL;
  if (!url) throw new Error("TEST_DATABASE_URL is not set");
  const db = createDb(url, 1);
  await migrate(db, { migrationsFolder: "./drizzle" });
  // NACE Rev. 2.1 + APQC, as every deploy does (the catalogue rows themselves come from migration 0027)
  const { importTaxonomy } = await import("../src/server/catalog");
  await importTaxonomy(db);
  await db.$client.end();
}
