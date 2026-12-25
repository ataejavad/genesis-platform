import { cookies } from "next/headers";
import { getDb } from "@/db";
import { endGuestSession, GUEST, guestFromSession } from "@/server/guests";

/** The guest's browser cookie (guest entry): the token, never the person's data. 7 days, this site only. */
export const GUEST_COOKIE = "lp_guest";

export async function currentGuest() {
  return guestFromSession(getDb(), (await cookies()).get(GUEST_COOKIE)?.value);
}

export async function setGuestCookie(token: string) {
  (await cookies()).set(GUEST_COOKIE, token, { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: GUEST.sessionDays * 86400 });
}

export async function clearGuestCookie() {
  const jar = await cookies();
  await endGuestSession(getDb(), jar.get(GUEST_COOKIE)?.value);
  jar.delete(GUEST_COOKIE);
}
