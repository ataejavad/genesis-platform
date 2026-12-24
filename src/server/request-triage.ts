import { eq } from "drizzle-orm";
import type { Db } from "@/db";
import { customerRequests, organizations } from "@/db/schema";
import { advisorEnabled } from "@/agents/portal-advisor";
import { requestAnswer } from "@/agents/request-advisor";
import type { Actor } from "./actor";
import { runAgent } from "./agents";
import { matchPackage, quoteRequest } from "./brief";
import { audit } from "./events";
import { answerRequest, listServices, nextStep, pendingApprovals, results } from "./portal";

/*
 * Customer requests without waiting for Javad (process map request.in + brief.quote, December 2026 hand-over):
 *  1. a new problem or an upgrade that matches a catalogue result is priced by the system at once (order made,
 *     price in the answer; the contract still follows Javad's Send contract);
 *  2. with a model allowed to see customer data, the customer advisor answers what the customer's own facts
 *     fully answer (status, where things are, what happens next);
 *  3. everything else (custom prices, changes, fixes, data deletion) reaches Javad, and only that.
 */
const PRICING: Actor = { type: "system", id: "pricing" };
const ADVISOR: Actor = { type: "system", id: "customer-advisor" };
const NEVER_AUTO = new Set(["data_delete"]);

export type Triage = { outcome: "quoted" | "answered" | "javad" | "skip"; why?: string };

export async function triageRequest(db: Db, requestId: string, opts: { model?: boolean } = {}): Promise<Triage> {
  const [r] = await db.select().from(customerRequests).where(eq(customerRequests.id, requestId));
  if (!r || r.status !== "open") return { outcome: "skip" };
  if (NEVER_AUTO.has(r.kind)) return { outcome: "javad", why: "data deletion is decided by a person" };
  if (r.kind === "solution" || r.kind === "upgrade") {
    const pkg = await matchPackage(db, r.text);
    if (pkg) {
      await quoteRequest(db, PRICING, r.id, pkg.slug);
      return { outcome: "quoted" };
    }
    if (r.kind === "solution") return { outcome: "javad", why: "outside the catalogue: custom price" };
  }
  if (!(opts.model ?? advisorEnabled())) return { outcome: "javad", why: "no model allowed to read customer data" };
  const [org] = await db.select({ name: organizations.name, locale: organizations.locale }).from(organizations).where(eq(organizations.id, r.orgId));
  const lang = (org?.locale ?? "en").slice(0, 2);
  const res = await results(db, r.orgId);
  const facts = {
    services: (await listServices(db, r.orgId, lang)).map((s) => ({ name: s.name, status: s.status, monthlyEur: s.monthlyEur })),
    resultsThisMonthEur: res.month.eur,
    waitingForYou: (await pendingApprovals(db, r.orgId)).map((a) => a.title),
    next: await nextStep(db, r.orgId, lang),
  };
  const a = await runAgent(db, "portal-advisor", "request", () => requestAnswer({ lang, company: org?.name ?? "", kind: r.kind, text: r.text, facts }), { orgId: r.orgId, requestId: r.id }).catch(() => null);
  if (!a) return { outcome: "javad", why: "advisor unavailable" };
  if (!a.resolved) {
    await audit(db, ADVISOR, "customer_request.escalated", { type: "customer_request", id: r.id }, null, { note: a.reply });
    return { outcome: "javad", why: a.reply.slice(0, 200) };
  }
  await answerRequest(db, ADVISOR, r.id, a.reply, "done");
  return { outcome: "answered" };
}
