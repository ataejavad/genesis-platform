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
} as const;
