import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { companyPages, events, meetings, notifications, prospects, touches } from "@/db/schema";
import { allSlots, bookMeeting, bookingToken, bookingView, readToken, upcomingMeetings } from "@/server/booking";
import { requestCall, startCheckup, unlockCheckup } from "@/server/checkup";
import { recordView } from "@/server/company-pages";
import { addProspect } from "@/server/crm";
import { buildBrief } from "@/server/daily-report";
import { approveSequence, setSwitch } from "@/server/outreach";
import { dispatchBatch } from "@/worker/dispatch";
import { useTestDb } from "./helpers";

const db = useTestDb();
const site = { type: "system", id: "public-site" } as const;
const javad = { type: "user", id: "javad" } as const;
// Monday 7 December 2026, 08:00 in Rome
const monday = new Date("2026-12-07T07:00:00Z");
const rome = (d: Date) => new Intl.DateTimeFormat("en-GB", { weekday: "short", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Rome" }).format(d);
const metal = { work: ["import"], team: "m", quotes: "mid", quoteHours: "mid", lost: "mid", followUp: "never", orderValue: "mid", docs: "mid", hourly: "mid" };
const drain = async () => { while (await dispatchBatch(db, { adminChat: null })); };

describe("booking page (process map checkup.call)", () => {
  it("offers 20-minute slots in Rome working hours, from 3 hours ahead, five working days", () => {
    // a week without Italian holidays: Monday 9 November 2026, 08:00 in Rome
    const slots = allSlots(new Date("2026-11-09T07:00:00Z"));
    expect(rome(slots[0])).toBe("Mon 11:00");
    expect(slots.every((s) => !["Sat", "Sun"].includes(rome(s).slice(0, 3)))).toBe(true);
    expect(new Set(slots.map((s) => rome(s).slice(0, 3)))).toEqual(new Set(["Mon", "Tue", "Wed", "Thu", "Fri"]));
    // Monday: 11:00–11:40 + 15:00–17:10; other days 6 + 7 slots each
    expect(slots.length).toBe(3 + 7 + 4 * 13);
  });

  it("offers no calls on Italian holidays (8 and 24–26 December, Easter Monday)", () => {
    const days = (from: Date) => [...new Set(allSlots(from).map((s) => s.toLocaleDateString("en-CA", { timeZone: "Europe/Rome" })))];
    expect(days(monday)).toEqual(["2026-12-07", "2026-12-09", "2026-12-10", "2026-12-11", "2026-12-14"]);
    expect(days(new Date("2026-12-23T07:00:00Z"))).toEqual(["2026-12-23", "2026-12-28", "2026-12-29", "2026-12-30", "2027-01-04"]);
    expect(days(new Date("2027-03-26T07:00:00Z"))).not.toContain("2027-03-29");
  });

  it("signed links: a changed or expired token is refused", () => {
    const id = crypto.randomUUID();
    const t = bookingToken(id, monday);
    expect(readToken(t, monday)).toBe(id);
    expect(readToken(t.slice(0, -1) + (t.endsWith("A") ? "B" : "A"), monday)).toBeNull();
    expect(readToken(t, new Date(monday.getTime() + 30 * 864e5))).toBeNull();
  });

  it("a call request gets a booking link at once; booking moves the company to meeting, confirms by email and leads the brief", async () => {
    const { id } = await startCheckup(db, site, { industry: "metal", country: "it", locale: "it-it", entrance: "page", answers: metal });
    await unlockCheckup(db, site, id, { email: "anna@officina-bianchi.it", consent: true, consentText: "Acconsento." });
    const r = await requestCall(db, site, id, { phone: "+39 333 1234567" });
    const token = r.bookUrl!.split("/book/")[1].split("?")[0];
    await drain();
    const [mail] = await db.select().from(notifications).where(eq(notifications.template, "callBooking"));
    expect(mail).toMatchObject({ email: "anna@officina-bianchi.it", locale: "it" });
    expect(mail.body).toContain(`/it-it/book/${token}`);

    const now = new Date();
    const view = await bookingView(db, token, now);
    expect(view!.slots.length).toBeGreaterThan(10);
    const slot = view!.slots[2];
    await bookMeeting(db, { token, startsAt: slot.toISOString(), locale: "it-it", source: "call-request" }, now);
    const [p] = await db.select().from(prospects);
    expect(p.stage).toBe("meeting");
    expect((await db.select().from(touches)).filter((t) => t.status === "approved")).toEqual([]); // the call task is no longer needed
    await expect(bookMeeting(db, { token, startsAt: view!.slots[3].toISOString(), locale: "it-it" }, now)).rejects.toMatchObject({ code: "conflict" }); // one per company
    expect((await bookingView(db, token, now))!.booked).toEqual(slot);

    // the same slot cannot go to a second company
    const other = await addProspect(db, site, { name: "Altra Srl", website: "https://altra.it", industry: "metal", country: "it", source: "maps", contacts: [] }, { appUrl: "https://lp.test", sender: "Javad", brand: "LP" });
    await expect(bookMeeting(db, { token: bookingToken(other.id!), startsAt: slot.toISOString(), locale: "it-it" }, now)).rejects.toMatchObject({ code: "conflict" });

    await drain();
    expect((await db.select().from(events)).map((e) => e.type)).toContain("meeting.booked");
    const [confirm] = await db.select().from(notifications).where(eq(notifications.template, "meetingBooked"));
    expect(confirm.subject).toContain("Chiamata confermata");
    expect(await upcomingMeetings(db, now)).toMatchObject([{ company: "officina-bianchi.it", minutes: 20 }]);
    const brief = await buildBrief(db, slot);
    expect(brief.decisions[0].text).toContain("call with officina-bianchi.it");
    expect(await db.select().from(meetings)).toHaveLength(1);
  });
});

describe("company page visits (process map page.viewed)", () => {
  it("first view sends the prepared follow-up now; Javad hears only about hot companies; the third view is hot", async () => {
    const now = new Date("2026-10-23T09:00:00Z");
    const company = { name: "Carpenteria Rossi Srl", website: "https://www.carpenteriarossi.it", industry: "metal", country: "it", source: "maps", contacts: [{ name: "Marco Rossi", email: "marco@carpenteriarossi.it", source: "apollo" }] };
    const r = await addProspect(db, site, company, { appUrl: "https://lp.test", sender: "Javad", brand: "LP" }, now);
    await approveSequence(db, javad, r.id!, now);
    await setSwitch(db, javad, "IT", "email-cold", true);
    const [page] = await db.select().from(companyPages);
    const later = new Date(now.getTime() + 3 * 36e5);
    await recordView(db, page.code, later);
    const [first] = (await db.select().from(touches).where(eq(touches.channel, "email"))).sort((a, b) => a.position - b.position);
    expect(first.dueAt).toEqual(later);
    const viewed = (await db.select().from(events)).find((e) => e.type === "company_page.viewed")!;
    expect(viewed.payload).toMatchObject({ followUp: true, hot: false });
    await recordView(db, page.code, later);
    expect((await db.select().from(events)).some((e) => e.type === "company_page.returned")).toBe(false);
    await recordView(db, page.code, later);
    expect((await db.select().from(events)).filter((e) => e.type === "company_page.returned")).toHaveLength(1);
  });
});
