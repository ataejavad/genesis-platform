"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getDb } from "@/db";
import { requireAdmin } from "@/lib/auth";
import { approveBuyer, ensureProfile, findBuyers, parseBuyerTypes, returnBuyer, saveProfile, setBuyerFinder, suggestProfile } from "@/server/buyer-finder";
import { setAutoSend, setAutoSendAll, setBuyerContact } from "@/server/buyer-send";
import { AppError } from "@/server/errors";

// Cockpit › Buyer finder: our approval of first messages, the pilot switch per company, runs and profiles for any company (us too).
const PATH = "/cockpit/buyers";
const list = (s: FormDataEntryValue | null) => String(s ?? "").split(/[,\n]/).map((x) => x.trim()).filter(Boolean);

async function act(f: () => Promise<unknown>, done?: string) {
  try {
    await f();
  } catch (err) {
    if (err instanceof AppError) redirect(`${PATH}?error=${encodeURIComponent(err.message)}`);
    throw err;
  }
  revalidatePath(PATH);
  if (done) redirect(`${PATH}?done=${encodeURIComponent(done)}`);
}

export async function approve(f: FormData): Promise<void> {
  const user = await requireAdmin();
  await act(() => approveBuyer(getDb(), { type: "user", id: user.id }, String(f.get("id")), { local: String(f.get("message") ?? "") }));
}

export async function sendBack(f: FormData): Promise<void> {
  const user = await requireAdmin();
  await act(() => returnBuyer(getDb(), { type: "user", id: user.id }, String(f.get("id")), String(f.get("note") ?? "").trim() || "Please check this one again"));
}

export async function toggle(f: FormData): Promise<void> {
  const user = await requireAdmin();
  await act(() => setBuyerFinder(getDb(), { type: "user", id: user.id }, String(f.get("orgId")), f.get("on") === "1"));
}

export async function addCompany(f: FormData): Promise<void> {
  const user = await requireAdmin();
  await act(() => ensureProfile(getDb(), { type: "user", id: user.id }, String(f.get("orgId"))));
}

export async function suggest(f: FormData): Promise<void> {
  const user = await requireAdmin();
  await act(() => suggestProfile(getDb(), { type: "user", id: user.id }, String(f.get("orgId"))));
}

export async function saveFor(f: FormData): Promise<void> {
  const user = await requireAdmin();
  await act(() => saveProfile(getDb(), { type: "user", id: user.id }, String(f.get("orgId")), {
    sells: String(f.get("sells") ?? "").split("\n").map((x) => x.trim()).filter(Boolean),
    buyerTypes: parseBuyerTypes(String(f.get("buyerTypes") ?? "")),
    countries: list(f.get("countries")),
    regions: list(f.get("regions")),
    titles: list(f.get("titles")),
    lang: String(f.get("lang") ?? "") || undefined,
    confirm: f.get("confirm") === "1",
  }, "team"));
}

export async function runFor(f: FormData): Promise<void> {
  const user = await requireAdmin();
  let added = 0;
  await act(async () => {
    added = (await findBuyers(getDb(), { type: "user", id: user.id }, String(f.get("orgId")))).added;
  });
  redirect(`${PATH}?done=${encodeURIComponent(`${added} new buyers saved as suggestions for the company`)}`);
}

/** Javad's overall switch: the system may send approved first contacts for companies that chose it. */
export async function autoSendAll(f: FormData): Promise<void> {
  const user = await requireAdmin();
  await act(() => setAutoSendAll(getDb(), { type: "user", id: user.id }, f.get("on") === "1"), f.get("on") === "1" ? "Sending by the system is ON (country rules still apply to every send)" : "Sending by the system is OFF");
}

export async function autoSendFor(f: FormData): Promise<void> {
  const user = await requireAdmin();
  await act(() => setAutoSend(getDb(), { type: "user", id: user.id }, String(f.get("orgId")), f.get("on") === "1", String(f.get("replyTo") ?? "")));
}

export async function contactFor(f: FormData): Promise<void> {
  const user = await requireAdmin();
  const rpo = String(f.get("rpo") ?? "");
  await act(() => setBuyerContact(getDb(), { type: "user", id: user.id }, String(f.get("id")), {
    email: String(f.get("email") ?? "").trim(),
    legalBasis: String(f.get("legalBasis") ?? ""),
    ...(rpo === "clear" || rpo === "listed" ? { rpo } : {}),
  }));
}
