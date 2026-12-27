"use server";

import { revalidatePath } from "next/cache";
import { getDb } from "@/db";
import { requireAdmin } from "@/lib/auth";
import { saveIndustry, saveSite, setSiteStatus } from "@/server/catalog";
import { requestResearch } from "@/server/hub-factory";
import { adminChatFromEnv } from "@/server/admin-chat";
import { mailerFromEnv } from "@/server/mailer";
import { runNow } from "@/server/orchestrator";
import { voiceFromEnv } from "@/server/voice";
import { setSwitch } from "@/server/switches";
import { LIVE_SWITCH } from "@/server/trades";

// Cockpit › Markets & hubs (Javad 2026-12-11): a new industry or a new country is a row here; the hub factory does the rest.
export type Result = { ok: boolean; message: string } | null;

const str = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
const list = (f: FormData, k: string) => str(f, k).split(/[,\s]+/).map((x) => x.trim()).filter(Boolean);
const texts = (f: FormData, prefix: string) => Object.fromEntries(["en", "it", "de", "fa"].map((l) => [l, str(f, `${prefix}_${l}`)]).filter(([, v]) => v));

async function act(fn: (actor: { type: "user"; id: string }) => Promise<string>): Promise<Result> {
  const user = await requireAdmin();
  try {
    const message = await fn({ type: "user", id: user.id });
    revalidatePath("/cockpit/markets");
    revalidatePath("/", "layout");
    return { ok: true, message };
  } catch (err) {
    return { ok: false, message: err instanceof Error ? err.message.slice(0, 300) : "failed" };
  }
}

export async function industryAction(_: Result, f: FormData): Promise<Result> {
  return act(async (a) => {
    const row = await saveIndustry(getDb(), a, {
      slug: str(f, "slug"),
      icon: str(f, "icon") || undefined,
      nace: list(f, "nace").map((c) => c.toUpperCase()),
      apqc: f.getAll("apqc").map(String),
      name: texts(f, "name"),
      keywords: str(f, "keywords"),
      status: str(f, "status") || undefined,
      sort: str(f, "sort") ? Number(str(f, "sort")) : undefined,
    });
    return `Saved ${row.slug} (${row.status})`;
  });
}

export async function siteAction(_: Result, f: FormData): Promise<Result> {
  return act(async (a) => {
    const locales = f.getAll("locales").map(String);
    const row = await saveSite(getDb(), a, {
      industry: str(f, "industry"),
      country: str(f, "country"),
      status: str(f, "status") || undefined,
      label: texts(f, "label"),
      headline: texts(f, "headline"),
      locales: locales.length ? locales : undefined,
      researchEveryDays: str(f, "every") ? Number(str(f, "every")) : undefined,
    });
    return `Saved ${row.industry} · ${row.country}: the hub factory starts it on its next run`;
  });
}

export async function siteOp(_: Result, f: FormData): Promise<Result> {
  return act(async (a) => {
    const db = getDb();
    const [industry, country, op] = [str(f, "industry"), str(f, "country"), str(f, "op")];
    if (op === "research") {
      await requestResearch(db, a, industry, country);
      return "Due now: press Run hub factory or wait for 10:00";
    }
    if (op === "pause") await setSiteStatus(db, a, industry, country, "paused");
    if (op === "resume") await setSiteStatus(db, a, industry, country, "planned");
    return op === "pause" ? "Paused: hidden from menus, no research" : "Resumed";
  });
}

export async function runFactory(_: Result): Promise<Result> {
  return act(async () => ((await runNow(getDb(), { mailer: mailerFromEnv(), voice: voiceFromEnv(), adminChat: adminChatFromEnv() }, "hubs.factory")) ? "Hub factory ran: see the result below" : "Failed: see the error in Cockpit › Today"));
}

/** Industry pages per country × language: on = indexable versions enter Google, the sitemap and the old hub addresses move there. */
export async function tradeLive(_: Result, f: FormData): Promise<Result> {
  return act(async (a) => {
    const on = str(f, "on") === "1";
    await setSwitch(getDb(), a, LIVE_SWITCH, on, on ? "industry pages live" : "industry pages back to preview");
    return on ? "Industry pages are live: ready versions are indexed, old hub links move there." : "Industry pages are back to preview (noindex).";
  });
}
