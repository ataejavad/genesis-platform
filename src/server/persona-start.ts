import { createHash } from "node:crypto";
import { and, count, eq, gte, sql } from "drizzle-orm";
import { z } from "zod";
import { LOCALES } from "@/config/locales";
import type { Db } from "@/db";
import { events, user } from "@/db/schema";
import type { Actor } from "./actor";
import { getCatalog } from "./catalog";
import { AppError } from "./errors";
import { audit, emit } from "./events";
import { ingest } from "./persona-intake";
import { createCustomer } from "./portal";

/*
 * "Start your Persona, free" (2026-12-12): any company opens its own Persona without talking to us first.
 * One short conversation on /[locale]/persona/start (company, website, work email, consent) →
 *  - a free account (organization + owner, no subscription: it stays out of health scores, results emails and gates),
 *  - the invite email to set a password goes out by itself (customer.created → notify),
 *  - the website is read right away, so the first suggestions wait on the Persona page at the first login.
 * An email that already has an account gets the same answer and nothing is created (no account discovery, no
 * attaching companies to someone else's login). Capped per caller per hour.
 */

export const STARTS_PER_HOUR = Number(process.env.PERSONA_STARTS_PER_HOUR ?? 5);
const LOCALE_KEYS = Object.keys(LOCALES) as [string, ...string[]];

export const startInput = z.object({
  company: z.string().trim().min(2).max(120),
  website: z.string().trim().max(300).optional().default(""),
  email: z.email().max(200),
  country: z.string().length(2).optional(),
  industry: z.string().regex(/^[a-z0-9-]+$/).max(60).nullish(),
  locale: z.enum(LOCALE_KEYS).default("en-gb"),
  consent: z.literal(true),
  consentText: z.string().min(10).max(1000),
  phone: z.string().max(0).optional(), // honeypot
});

export const starterOf = (ip: string | null) => createHash("sha256").update(`start:${ip ?? "?"}`).digest("hex").slice(0, 16);

export type StartResult = { status: "sent"; orgId?: string; suggested?: number };

export async function startFreePersona(db: Db, raw: unknown, ctx: { ip: string | null; now?: Date; fetchImpl?: typeof fetch; resolve?: (h: string) => Promise<string[]> }): Promise<StartResult> {
  const p = startInput.safeParse(raw);
  if (!p.success) throw new AppError(400, "invalid", p.error.issues[0]?.message ?? "invalid input");
  const v = p.data;
  const now = ctx.now ?? new Date();
  const who = starterOf(ctx.ip);
  const [recent] = await db.select({ n: count() }).from(events).where(and(eq(events.type, "persona.started"), gte(events.createdAt, new Date(now.getTime() - 36e5)), sql`${events.payload}->>'who' = ${who}`));
  if (recent.n >= STARTS_PER_HOUR) throw new AppError(429, "rate_limited", "too many sign-ups this hour");
  const email = v.email.toLowerCase();
  const actor: Actor = { type: "system", id: "public-site" };
  const [existing] = await db.select({ id: user.id }).from(user).where(eq(user.email, email));
  if (existing) {
    await db.transaction((tx) => emit(tx, actor, "persona.started", { type: "user", id: existing.id }, { who, outcome: "existing_account", locale: v.locale }));
    return { status: "sent" };
  }
  const { lang, country: localeCountry } = LOCALES[v.locale as keyof typeof LOCALES];
  const cat = await getCatalog(db);
  const industry = v.industry && cat.industries.some((i) => i.slug === v.industry) ? v.industry : "other";
  const country = (v.country ?? localeCountry).toUpperCase();
  const c = await db.transaction(async (tx) => {
    const made = await createCustomer(tx, actor, { name: v.company, country, industry, locale: lang, email, contactName: v.company });
    const facts = { who, outcome: "created", orgId: made.org.id, country, industry, website: Boolean(v.website) };
    await emit(tx, actor, "persona.started", { type: "organization", id: made.org.id }, facts);
    await audit(tx, actor, "persona.started", { type: "organization", id: made.org.id }, null, { ...facts, consentText: v.consentText });
    return made;
  });
  let suggested = 0;
  if (v.website) {
    const r = await ingest(db, actor, c.org.id, c.userId, { kind: "website", url: v.website }, { lang, fetchImpl: ctx.fetchImpl, resolve: ctx.resolve }).catch(() => null);
    suggested = r?.suggested ?? 0;
  }
  return { status: "sent", orgId: c.org.id, suggested };
}
