/*
 * Meeting booking (process map checkup.call, December 2026 hand-over): a person who asks for a call, or opens the
 * page we made for their company, picks a 20-minute slot from our own booking page. No outside calendar service
 * (free first). Times are Rome time; Javad joins the meetings that are booked.
 * BOOKING_WINDOWS overrides the hours, e.g. "10:00-12:00,15:00-17:30".
 */
export const BOOKING = {
  minutes: 20,
  // Monday = 1 … Friday = 5 (Rome)
  weekdays: [1, 2, 3, 4, 5],
  windows: (process.env.BOOKING_WINDOWS ?? "10:00-12:00,15:00-17:30").split(",").map((w) => w.trim()).filter(Boolean),
  // the first slot offered is at least this far away, so Javad can prepare
  leadHours: 3,
  // how many working days ahead are offered
  days: 5,
  // a booking link stays valid this long
  linkDays: 21,
  // Italian public holidays (MM-DD) and office closing days: no calls offered. Easter Monday is added per year.
  closed: ["01-01", "01-06", "04-25", "05-01", "06-02", "08-15", "11-01", "12-08", "12-24", "12-25", "12-26", "12-31"],
} as const;

/** Easter Monday (Pasquetta) of a year, as YYYY-MM-DD (Gregorian computus). */
export function easterMonday(year: number) {
  const a = year % 19, b = Math.floor(year / 100), c = year % 100, d = Math.floor(b / 4), e = b % 4;
  const f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31), day = ((h + l - 7 * m + 114) % 31) + 1;
  const easter = new Date(Date.UTC(year, month - 1, day + 1));
  return easter.toISOString().slice(0, 10);
}

/** True when the office takes no calls on this Rome date (YYYY-MM-DD). */
export const closedOn = (date: string) => (BOOKING.closed as readonly string[]).includes(date.slice(5)) || easterMonday(Number(date.slice(0, 4))) === date;
