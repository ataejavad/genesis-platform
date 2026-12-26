"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth";
import { setChatModel } from "@/server/chat-model";
import { telegramRecentChats } from "@/providers/admin-chat";
import { getDb } from "@/db";
import { adminChatFromEnv, sendWaitingAsks } from "@/server/admin-chat";
import { companySearchFromEnv } from "@/providers/company-search";
import { peopleSearchFromEnv } from "@/providers/people-search";
import { mailerFromEnv } from "@/server/mailer";
import { render } from "@/config/notify-copy";
import { inboundFromEnv } from "@/providers/inbound-email";
import targets from "../../../../data/outreach/targets.json";

// Proves a connection works right after its keys are set: one real email, one real phone message.
export type Result = { ok: boolean; message: string } | null;

const fail = (err: unknown): Result => ({ ok: false, message: err instanceof Error ? err.message.slice(0, 300) : "failed" });

/** A sample email in our branded frame (demo payment request), to the admin or to an address typed in the box. */
export async function testEmail(_prev: Result, form: FormData): Promise<Result> {
  const user = await requireAdmin();
  const mailer = mailerFromEnv();
  if (!mailer) return { ok: false, message: "No email company set: add BREVO_API_KEY and MAIL_FROM, then redeploy" };
  const typed = String(form.get("to") ?? "").trim();
  if (typed && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(typed)) return { ok: false, message: "That is not an email address" };
  const to = typed || user.email;
  const lang = String(form.get("lang") ?? "en");
  const app = (process.env.APP_URL ?? process.env.BETTER_AUTH_URL ?? "").replace(/\/$/, "");
  const sample = render("invoiceOnline", lang, { company: "Legend Partner", name: "Javad", title: "Sample – monthly service", amount: "€ 290,00", due: "15/01/2027", reference: "SAMPLE-001", holder: "Legend Partner", iban: "IT00 X000 0000 0000 0000 0000 000", pay: `${app}/portal/billing` });
  try {
    const id = await mailer.send({ to, subject: `[Sample] ${sample.subject}`, text: sample.body, locale: lang, audience: "customer" });
    return { ok: true, message: `Sample sent to ${to} (${mailer.provider} ${id})` };
  } catch (err) {
    return fail(err);
  }
}

/** Replies by email: asks the inbound provider to post mail for our reply domain to this app (after the MX records). */
export async function setupInboundEmail(): Promise<Result> {
  await requireAdmin();
  const inbound = inboundFromEnv();
  if (!inbound?.setup) return { ok: false, message: "Replies by email are off: add INBOUND_EMAIL_DOMAIN and INBOUND_EMAIL_SECRET (guide: business-plan/ops/reply-by-email-setup.md), then redeploy" };
  const base = (process.env.APP_URL ?? process.env.BETTER_AUTH_URL ?? "").replace(/\/$/, "");
  if (!base.startsWith("https://")) return { ok: false, message: "APP_URL must be the public https address of this app" };
  try {
    const r = await inbound.setup(`${base}/api/email/inbound?key=${encodeURIComponent(inbound.secret)}`);
    return { ok: true, message: `Replies by email ${r} for ${inbound.domain}. Test: reply to a room email.` };
  } catch (err) {
    return fail(err);
  }
}

/** Sends a test message and points the approve/reject buttons at this app (safe to press again). */
export async function testAdminChat(): Promise<Result> {
  await requireAdmin();
  const chat = adminChatFromEnv();
  const token = process.env.TELEGRAM_BOT_TOKEN;
  if (!chat && token && !process.env.TELEGRAM_ADMIN_CHAT_ID) {
    // first setup: the founder has written to the bot; show his chat id to paste into TELEGRAM_ADMIN_CHAT_ID
    try {
      const chats = await telegramRecentChats(token);
      return chats.length
        ? { ok: false, message: `Almost: set TELEGRAM_ADMIN_CHAT_ID = ${chats.map((c) => `${c.id} (${c.name})`).join(" or ")}, then redeploy and press again` }
        : { ok: false, message: "Send any message to your bot in Telegram, then press again" };
    } catch (err) {
      return fail(err);
    }
  }
  if (!chat) return { ok: false, message: "No phone channel set: add TELEGRAM_BOT_TOKEN and TELEGRAM_ADMIN_CHAT_ID, then redeploy" };
  try {
    const appUrl = (process.env.APP_URL ?? "").replace(/\/$/, "");
    if (chat.connect && appUrl.startsWith("https://")) await chat.connect(`${appUrl}/api/telegram/webhook`);
    await chat.alert(["✅ Genesis: test message", "Alerts, the 08:00 brief and approvals will arrive here."], "/cockpit");
    return { ok: true, message: `Sent through ${chat.provider}${chat.connect ? "; approval buttons connected" : ""}` };
  } catch (err) {
    return fail(err);
  }
}

/** Sends every yes/no decision that waits on Javad to his phone now (otherwise the next background pass does it). */
export async function sendAsksNow(): Promise<Result> {
  await requireAdmin();
  const chat = adminChatFromEnv();
  if (!chat) return { ok: false, message: "No phone channel set: add TELEGRAM_BOT_TOKEN and TELEGRAM_ADMIN_CHAT_ID, then redeploy" };
  try {
    const r = await sendWaitingAsks(getDb(), chat, 25);
    if (r.errors.length) return { ok: false, message: `Sent ${r.sent}; stopped: ${r.errors[0]}` };
    return { ok: true, message: r.sent ? `Sent ${r.sent} to your phone${r.more ? " (more follow on the next pass)" : ""}` : "Nothing new to send: everything waiting was already sent" };
  } catch (err) {
    return fail(err);
  }
}

// Lead finding: one small real search each, nothing saved (the outbound agent saves through the API).
const first = (targets as { targets: { country: string; searches: string[]; regions: string[]; decisionMakerTitles: string[] }[] }).targets[0];

/** 5 companies from the first market filter (about €0.02 of Apify credit). */
export async function testCompanySearch(): Promise<Result> {
  await requireAdmin();
  const finder = companySearchFromEnv();
  if (!finder) return { ok: false, message: "No company search set: add APIFY_TOKEN, then redeploy" };
  try {
    const q = { term: first.searches[0], region: first.regions[0], country: first.country, max: 5 };
    const places = await finder.search(q);
    if (!places.length) return { ok: false, message: `${finder.provider}: no results for "${q.term}" in ${q.region}` };
    return { ok: true, message: `${finder.provider} found ${places.length} for "${q.term}" in ${q.region}: ${places.map((p) => `${p.name} (${p.city ?? "?"}${p.website ? ", website" : ""}${p.phone ? ", phone" : ""})`).join(" · ")}` };
  } catch (err) {
    return fail(err);
  }
}

/** Decision makers at one company website (Apollo free plan: names and roles, emails need credits). */
export async function testPeopleSearch(_prev: Result, form: FormData): Promise<Result> {
  await requireAdmin();
  const people = peopleSearchFromEnv();
  if (!people) return { ok: false, message: "No people search set: add APOLLO_API_KEY, then redeploy" };
  const domain = String(form.get("domain") ?? "").trim().replace(/^https?:\/\//, "").replace(/^www\./, "").split("/")[0] || "brembo.com";
  try {
    const found = await people.find(domain, first.decisionMakerTitles);
    return found.length
      ? { ok: true, message: `${people.provider} at ${domain}: ${found.map((p) => `${p.name ?? "?"} – ${p.role ?? "?"}${p.email ? " (email)" : ""}${p.linkedinUrl ? " (LinkedIn)" : ""}`).join(" · ")}` }
      : { ok: true, message: `${people.provider} connected, but no one with those roles at ${domain}` };
  } catch (err) {
    return fail(err);
  }
}

/** Chat AI model (customer + partner chat): on/off, provider, model. Takes effect on the next message, no redeploy. */
export async function saveChatModel(_prev: Result, form: FormData): Promise<Result> {
  const user = await requireAdmin();
  try {
    await setChatModel(getDb(), { type: "user", id: user.id }, { on: form.get("on") === "on", provider: String(form.get("provider") ?? ""), model: String(form.get("model") ?? "") });
    revalidatePath("/cockpit/api");
    return { ok: true, message: "Saved: the next chat message uses it" };
  } catch (err) {
    return fail(err);
  }
}
