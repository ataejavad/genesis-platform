"use server";

import { getDb } from "@/db";
import { clearGuestCookie, currentGuest, setGuestCookie } from "@/lib/guest-session";
import { AppError } from "@/server/errors";
import { becomeAccount, declineInvite, requestCode, requestRoomCode, verifyCode, verifyRoomCode } from "@/server/guests";

const code = (e: unknown) => (e instanceof AppError ? e.code : "failed");

/** "Interested": name + terms → code by email. The code itself comes back only for a demo/test invitation. */
export async function guestInterested(token: string, name: string, consent: boolean, email?: string) {
  try {
    const r = await requestCode(getDb(), token, { name, consent: consent as true, ...(email ? { email } : {}) });
    return { ok: true as const, demoCode: r.demo ? r.code : null };
  } catch (e) {
    return { error: code(e) };
  }
}

export async function guestEnter(token: string, digits: string) {
  try {
    const r = await verifyCode(getDb(), token, digits);
    await setGuestCookie(r.session);
    return { roomId: r.roomId };
  } catch (e) {
    return { error: code(e) };
  }
}

export async function guestDecline(token: string) {
  try {
    await declineInvite(getDb(), token);
    return { ok: true as const };
  } catch (e) {
    return { error: code(e) };
  }
}

/** Coming back to a room on a new device or after 7 days. */
export async function guestRoomCode(roomId: string, email: string) {
  try {
    const r = await requestRoomCode(getDb(), roomId, email);
    return { ok: true as const, demoCode: r.demo ? r.code : null };
  } catch (e) {
    return { error: code(e) };
  }
}

export async function guestRoomEnter(roomId: string, email: string, digits: string) {
  try {
    const r = await verifyRoomCode(getDb(), roomId, email, digits);
    await setGuestCookie(r.session);
    return { roomId: r.roomId };
  } catch (e) {
    return { error: code(e) };
  }
}

/** "Create my account" at the deal: the same supplier record becomes an application (our check). */
export async function guestCreateAccount(input: { password: string; skills: string[]; country: string }) {
  try {
    const g = await currentGuest();
    if (!g) throw new AppError(401, "signed_out", "open the room from your email again");
    await becomeAccount(getDb(), g, input);
    return { ok: true as const };
  } catch (e) {
    return { error: code(e) };
  }
}

export async function guestSignOut() {
  await clearGuestCookie();
}
