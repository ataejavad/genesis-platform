import { and, count, countDistinct, eq, isNull, sql } from "drizzle-orm";
import { z } from "zod";
import type { Db } from "@/db";
import { leads, subscriptions, visitors } from "@/db/schema";
import { GATES } from "@/config/persona-modules";
import type { Actor } from "./actor";
import { realOrg } from "./demo";
import { AppError } from "./errors";
import { audit, emit } from "./events";
import { insertLead } from "./leads";

/*
 * Persona Marketplace, "coming soon" (Javad 2026-12-11): company Personas that talk to each other and to outside AI assistants
 * to offer and find services. Today it is a waiting list on the Persona page (not a main menu item) that measures demand.
 * Gate to make it a main menu item and start building the exchange: 20 paying customers (company gate G2) AND
 * NETWORK_WAITLIST_TARGET companies on the list. The waiting list is a lead (hook persona-network, double opt-in email,
 * then CRM like every hub sign-up) plus the side the company wants (offer / find / both) and, when the visitor has a
 * record, the link to it. Cockpit › Systems shows the count and the gate; ops-watch tells Javad once the gate is reached.
 */

export const NETWORK_HOOK = "persona-network";
export const NETWORK_SIDES = ["offer", "find", "both"] as const;
export const NETWORK_WAITLIST_TARGET = Number(process.env.NETWORK_WAITLIST_TARGET ?? 50);
export const NETWORK_GATE = { paying: GATES[1].paying, waitlist: NETWORK_WAITLIST_TARGET };

export const joinInput = z.object({
  email: z.string().max(200),
  side: z.enum(NETWORK_SIDES),
  industry: z.string().regex(/^[a-z0-9-]+$/).max(60).nullish(),
  country: z.string().length(2),
  locale: z.string().max(10),
  consent: z.literal(true),
  consentText: z.string().min(10).max(1000),
  website: z.string().max(0).optional(),
});

/** A company joins the waiting list. One lead per email (asking again updates the side). */
export async function joinNetwork(db: Db, raw: unknown, ctx: { vid?: string | null } = {}) {
  const p = joinInput.safeParse(raw);
  if (!p.success) throw new AppError(400, "invalid", p.error.issues[0]?.message ?? "invalid input");
  const v = p.data;
  const actor: Actor = { type: "system", id: "public-site" };
  return db.transaction(async (tx) => {
    // own "industry" key: one row per email for the network, never overwriting a hub or buy-sell sign-up of the same email
    const lead = await insertLead(tx, actor, { email: v.email, industry: NETWORK_HOOK, country: v.country, locale: v.locale, hook: NETWORK_HOOK, answers: { side: v.side, ...(v.industry ? { trade: v.industry } : {}) }, tags: [`network-${v.side}`], consent: true, consentText: v.consentText, website: v.website });
    // fold into the visitor record when one exists (consent for the record itself was given on the site; never create one here)
    let visitor = false;
    if (ctx.vid && /^[0-9a-f-]{36}$/i.test(ctx.vid)) {
      const r = await tx
        .update(visitors)
        .set({ leadId: sql`coalesce(${visitors.leadId}, ${lead.id}::uuid)`, facts: sql`${visitors.facts} || ${JSON.stringify({ network: v.side })}::jsonb` })
        .where(eq(visitors.id, ctx.vid))
        .returning({ id: visitors.id });
      visitor = r.length > 0;
    }
    const facts = { side: v.side, country: v.country.toUpperCase(), industry: v.industry ?? null, repeat: lead.repeat, visitor };
    await emit(tx, actor, "persona_network.joined", { type: "lead", id: lead.id }, facts);
    await audit(tx, actor, "persona_network.joined", { type: "lead", id: lead.id }, null, facts);
    return { id: lead.id, repeat: lead.repeat };
  });
}

/** Waiting list by side, paying customers and whether the gate is reached (Cockpit KPI, ops-watch). */
export async function networkBoard(db: Db) {
  const rows = await db
    .select({ side: sql<string>`${leads.answers}->>'side'`, n: count() })
    .from(leads)
    .where(and(eq(leads.hook, NETWORK_HOOK), isNull(leads.unsubscribedAt)))
    .groupBy(sql`${leads.answers}->>'side'`);
  const by = Object.fromEntries(NETWORK_SIDES.map((s) => [s, Number(rows.find((r) => r.side === s)?.n ?? 0)])) as Record<(typeof NETWORK_SIDES)[number], number>;
  const waitlist = rows.reduce((t, r) => t + Number(r.n), 0);
  const [{ n: paying }] = await db.select({ n: countDistinct(subscriptions.orgId) }).from(subscriptions).where(and(eq(subscriptions.status, "active"), realOrg(subscriptions.orgId)));
  const gate = { ...NETWORK_GATE, reached: Number(paying) >= NETWORK_GATE.paying && waitlist >= NETWORK_GATE.waitlist };
  return { waitlist, by, paying: Number(paying), gate };
}
