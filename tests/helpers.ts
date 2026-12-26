import { and, eq, sql } from "drizzle-orm";
import { afterAll, afterEach, beforeEach } from "vitest";
import { createDb, type Db } from "@/db";
import { contracts, invoices, orders, partners } from "@/db/schema";
import type { Actor } from "@/server/actor";
import { confirmSignCode, requestSignCode, sendContract } from "@/server/contracts";
import { markInvoicePaid } from "@/server/finance";
import { invalidateCatalog } from "@/server/catalog";
import { setResearchSnapshot } from "@/server/hubs";

export function useTestDb() {
  const db = createDb(process.env.TEST_DATABASE_URL!, 5);
  beforeEach(async () => {
    await db.execute(sql`truncate content_items, approvals, events, audit_log, agent_runs, api_keys, markets, leads, checkups, prospects, contacts, touches, company_pages, inbox, channel_switches, organizations, "user", partners, jobs, protocols, service_packages, orders, projects, company_profile, contracts, invoices, notifications, invite_tokens, job_runs, agent_settings, reports, experiments, lessons, switches, supply_gaps, file_blobs, leases, phone_asks, media_posts, radar_items, visitors, site_research, llm_cache, search_docs, marketplace_requests, custom_requests, investor_interests, market_tenders, payment_events cascade`);
    // the catalogue and research snapshots are per process: start every test from the database
    invalidateCatalog();
    setResearchSnapshot(null);
  });
  afterAll(() => db.$client.end());
  return db;
}

export const agent = { type: "agent", id: "content-agent", apiKeyId: "00000000-0000-0000-0000-000000000000" } as const;
export const javad = { type: "user", id: "javad" } as const;

export const draft = (over: Record<string, unknown> = {}) => ({
  locale: "de-de",
  slug: "glass/ai-quoting",
  title: "KI-Angebote für Glasereien",
  summary: "Angebote in Minuten statt Tagen",
  body: "# Hallo\n\nText v1",
  ...over,
});

/* Step 8 gate: contracts are signed (two codes) and deposits paid before work starts. */
const CODE = "123456";
const YES = { ownHours: true, otherClients: true, ownTools: true };

export async function signContract(db: Db, contractId: string, email: string, answers: Record<string, boolean> = YES) {
  const signer = { email, name: "Test Signer", locale: "it" };
  for (const step of ["sign", "clauses"] as const) {
    await requestSignCode(db, contractId, step, signer, new Date(), () => CODE);
    const r = await confirmSignCode(db, contractId, step, { code: CODE, answers }, { signer, ip: "127.0.0.1", ua: "vitest" });
    if (!r.ok) throw new Error("code rejected");
    if (r.done) return r.contract;
  }
  throw new Error("not completed");
}

/** The partner signs the framework agreement made when they were accepted. */
export async function signPartner(db: Db, partnerId: string) {
  const [p] = await db.select().from(partners).where(eq(partners.id, partnerId));
  const [c] = await db.select().from(contracts).where(and(eq(contracts.partnerId, partnerId), eq(contracts.status, "sent")));
  return signContract(db, c.id, p.email);
}

/** Order → contract → signed → deposit paid → project (what convertOrder alone did before step 8). */
export async function startOrder(db: Db, actor: Actor, orderId: string) {
  const sent = await sendContract(db, actor, orderId);
  const [o] = await db.select().from(orders).where(eq(orders.id, orderId));
  await signContract(db, sent.contract.id, o.email!);
  const [dep] = await db.select().from(invoices).where(and(eq(invoices.orderId, orderId), eq(invoices.kind, "deposit")));
  if (dep) await markInvoicePaid(db, actor, dep.id);
  const [after] = await db.select().from(orders).where(eq(orders.id, orderId));
  return { projectId: after.projectId!, password: sent.password, contractId: sent.contract.id, depositId: dep?.id ?? null };
}

/**
 * Tests that add industries or let the hub factory change site status restore the catalogue rows afterwards
 * (the seeded rows come from migration 0027 and are shared by every test file).
 */
export function keepCatalog(db: Db) {
  let saved = { ind: "[]", sites: "[]" };
  beforeEach(async () => {
    const [r] = await db.execute<{ ind: string; sites: string }>(sql`select (select coalesce(json_agg(i), '[]') from industries i)::text as ind, (select coalesce(json_agg(s), '[]') from industry_sites s)::text as sites`);
    saved = r;
  });
  afterEach(async () => {
    await db.execute(sql`delete from industry_sites`);
    await db.execute(sql`delete from industries`);
    await db.execute(sql`insert into industries select * from json_populate_recordset(null::industries, ${saved.ind}::json)`);
    await db.execute(sql`insert into industry_sites select * from json_populate_recordset(null::industry_sites, ${saved.sites}::json)`);
    invalidateCatalog();
  });
}
