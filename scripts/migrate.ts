import { migrate } from "drizzle-orm/postgres-js/migrator";
import { createDb } from "../src/db";

// a direct (unpooled) connection when the host offers one (Neon on Vercel): migrations need a real session
const url = process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL;
if (!url) throw new Error("DATABASE_URL is not set");

// A free-tier database sleeps when idle and can take longer than one connect timeout to wake up (deploy of
// 2026-12-05 failed with CONNECT_TIMEOUT on the first query). Try up to 4 times with a growing pause before failing the build.
const TRIES = 4;
for (let i = 1; ; i++) {
  const db = createDb(url, 1);
  try {
    await migrate(db, { migrationsFolder: "./drizzle" });
    await db.$client.end();
    break;
  } catch (err) {
    await db.$client.end({ timeout: 1 }).catch(() => {});
    const code = (err as { cause?: { code?: string }; code?: string }).cause?.code ?? (err as { code?: string }).code;
    const transient = ["CONNECT_TIMEOUT", "ECONNRESET", "ECONNREFUSED", "ETIMEDOUT", "57P03"].includes(String(code));
    if (!transient || i >= TRIES) throw err;
    console.warn(`database not reachable yet (${code}), retry ${i}/${TRIES - 1} in ${i * 5}s`);
    await new Promise((r) => setTimeout(r, i * 5000));
  }
}
console.log("migrations applied");
