import { createHmac, timingSafeEqual } from "node:crypto";
import { and, asc, eq, gte } from "drizzle-orm";
import { z } from "zod";
import { BOOKING, closedOn } from "@/config/booking";
import { isLocale } from "@/config/locales";
import type { Db, DbOrTx } from "@/db";
import { contacts, meetings, prospects } from "@/db/schema";
import type { Actor } from "./actor";
import { moveStage } from "./crm";
import { AppError, conflict, notFound } from "./errors";
import { audit, emit } from "./events";
import { romeDay, romeInstant } from "./orchestrator";

/*
 * Own booking page (process map checkup.call, December 2026): instead of waiting for Javad to call back, the person
 * gets a private link and picks a 20-minute slot at once. The booking moves the company to "meeting", tells Javad
 * (phone alert) and confirms by email in the person's language. Free: no outside calendar service.
 */

const appUrl = () => (process.env.APP_URL ?? process.env.BETTER_AUTH_URL ?? "http://localhost:3000").replace(/\/$/, "");
const secret = () => process.env.BETTER_AUTH_SECRET ?? "dev-secret";
const sig = (prospectId: string, issued: string) => createHmac("sha256", secret()).update(`book:${prospectId}:${issued}`).digest("base64url").slice(0, 22);

export const SOURCES = ["call-request", "page", "email"] as const;
export type BookingSource = (typeof SOURCES)[number];

/** The private booking link for one company: `<prospect>.<day issued>.<signature>`, valid BOOKING.linkDays. */
export function bookingToken(prospectId: string, now = new Date()) {
  const issued = Math.floor(now.getTime() / 864e5).toString(36);
  return `${prospectId}.${issued}.${sig(prospectId, issued)}`;
}

export const bookingUrl = (locale: string, prospectId: string, source: BookingSource, now = new Date()) => `${appUrl()}/${locale}/book/${bookingToken(prospectId, now)}?from=${source}`;

export function readToken(token: string, now = new Date()) {
  const [id, issued, s] = token.split(".");
  if (!id || !issued || !s || !z.uuid().safeParse(id).success) return null;
  const want = Buffer.from(sig(id, issued));
  const got = Buffer.from(s);
  if (want.length !== got.length || !timingSafeEqual(want, got)) return null;
  const age = Math.floor(now.getTime() / 864e5) - parseInt(issued, 36);
  return age >= 0 && age <= BOOKING.linkDays ? id : null;
}

const addDays = (date: string, n: number) => new Date(Date.parse(`${date}T12:00:00Z`) + n * 864e5).toISOString().slice(0, 10);
const weekday = (date: string) => new Date(`${date}T12:00:00Z`).getUTCDay();
const hm = (mins: number) => `${String(Math.floor(mins / 60)).padStart(2, "0")}:${String(mins % 60).padStart(2, "0")}`;
const toMins = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));

/** Every slot of the next BOOKING.days working days (Rome time), from BOOKING.leadHours ahead. */
export function allSlots(now = new Date()) {
  const earliest = now.getTime() + BOOKING.leadHours * 36e5;
  const out: Date[] = [];
  let date = romeDay(now);
  for (let worked = 0, guard = 0; worked < BOOKING.days && guard < 21; guard++, date = addDays(date, 1)) {
    if (!(BOOKING.weekdays as readonly number[]).includes(weekday(date)) || closedOn(date)) continue;
    worked++;
    for (const w of BOOKING.windows) {
      const [from, to] = w.split("-");
      if (!/^\d\d:\d\d$/.test(from ?? "") || !/^\d\d:\d\d$/.test(to ?? "")) continue;
      for (let m = toMins(from); m + BOOKING.minutes <= toMins(to); m += BOOKING.minutes) {
        const at = romeInstant(date, hm(m));
        if (at.getTime() >= earliest) out.push(at);
      }
    }
  }
  return out;
}

/** Slots nobody booked yet. */
export async function freeSlots(db: DbOrTx, now = new Date()) {
  const taken = await db.select({ at: meetings.startsAt }).from(meetings).where(and(eq(meetings.status, "booked"), gte(meetings.startsAt, now)));
  const busy = new Set(taken.map((t) => t.at.getTime()));
  return allSlots(now).filter((s) => !busy.has(s.getTime()));
}

/** What the booking page shows: the company's name, its meeting if one is booked, and the free slots. */
export async function bookingView(db: Db, token: string, now = new Date()) {
  const id = readToken(token, now);
  if (!id) return null;
  const [p] = await db.select({ name: prospects.name, stage: prospects.stage }).from(prospects).where(eq(prospects.id, id));
  if (!p || p.stage === "do_not_contact") return null;
  const [booked] = await db.select().from(meetings).where(and(eq(meetings.prospectId, id), eq(meetings.status, "booked"), gte(meetings.startsAt, now))).orderBy(asc(meetings.startsAt)).limit(1);
  return { company: p.name, booked: booked?.startsAt ?? null, slots: booked ? [] : await freeSlots(db, now) };
}

const input = z.object({ token: z.string().max(200), startsAt: z.iso.datetime(), locale: z.string(), source: z.enum(SOURCES).catch("email") });

/** The person pressed a slot. One upcoming meeting per company; a slot taken a second earlier is refused. */
export async function bookMeeting(db: Db, raw: unknown, now = new Date()) {
  const v = input.parse(raw);
  const prospectId = readToken(v.token, now);
  if (!prospectId) throw new AppError(400, "invalid_link", "this link has expired");
  if (!isLocale(v.locale)) throw new AppError(400, "invalid", "locale");
  const at = new Date(v.startsAt);
  if (!(await freeSlots(db, now)).some((s) => s.getTime() === at.getTime())) throw conflict("slot no longer free");
  const actor: Actor = { type: "system", id: "booking-page" };
  return db.transaction(async (tx) => {
    const [p] = await tx.select().from(prospects).where(eq(prospects.id, prospectId)).for("update");
    if (!p || p.stage === "do_not_contact") throw notFound("company");
    const [had] = await tx.select({ id: meetings.id }).from(meetings).where(and(eq(meetings.prospectId, prospectId), eq(meetings.status, "booked"), gte(meetings.startsAt, now)));
    if (had) throw conflict("a meeting is already booked");
    const [m] = await tx
      .insert(meetings)
      .values({ prospectId, orgId: p.orgId, startsAt: at, minutes: BOOKING.minutes, locale: v.locale, source: v.source })
      .onConflictDoNothing()
      .returning();
    if (!m) throw conflict("slot no longer free");
    // a booked meeting is the strongest signal: the company moves to "meeting" and the open sequence stops
    await moveStage(tx, actor, prospectId, "meeting", now, `booked ${v.source}`);
    const [c] = await tx.select({ phone: contacts.phone }).from(contacts).where(eq(contacts.prospectId, prospectId)).limit(1);
    const facts = { company: p.name, industry: p.industry, startsAt: at.toISOString(), minutes: m.minutes, locale: v.locale, source: v.source, phone: c?.phone ?? p.phone ?? null };
    await emit(tx, actor, "meeting.booked", { type: "meeting", id: m.id }, facts);
    await audit(tx, actor, "meeting.booked", { type: "meeting", id: m.id }, null, { prospectId, startsAt: facts.startsAt, source: v.source });
    return m;
  });
}

/** Javad's list: meetings from today on (Cockpit, daily brief). */
export async function upcomingMeetings(db: DbOrTx, now = new Date()) {
  const from = romeInstant(romeDay(now), "00:00");
  return db
    .select({ id: meetings.id, startsAt: meetings.startsAt, minutes: meetings.minutes, source: meetings.source, prospectId: meetings.prospectId, company: prospects.name, phone: prospects.phone })
    .from(meetings)
    .innerJoin(prospects, eq(prospects.id, meetings.prospectId))
    .where(and(eq(meetings.status, "booked"), gte(meetings.startsAt, from)))
    .orderBy(asc(meetings.startsAt))
    .limit(50);
}

const fmt = (lang: string, o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat({ it: "it-IT", de: "de-DE", fa: "fa-IR" }[lang] ?? "en-GB", { ...o, timeZone: "Europe/Rome" });
/** A slot in the person's language and Rome time, e.g. "Tue 8 Dec, 10:20". */
export const slotLabel = (d: Date, lang: string) => fmt(lang, { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }).format(d);
export const slotDay = (d: Date, lang: string) => fmt(lang, { weekday: "long", day: "numeric", month: "long" }).format(d);
export const slotTime = (d: Date, lang: string) => fmt(lang, { hour: "2-digit", minute: "2-digit" }).format(d);
