import { queueWebhook } from "@/server/agent-buy";
import { and, asc, eq, isNull, lt, sql } from "drizzle-orm";
import { MATCH } from "@/server/matching";
import { sourceOutside } from "@/server/sourcing";
import type { Db } from "@/db";
import { events } from "@/db/schema";
import { prospectFromLead } from "@/server/crm";
import { billNext } from "@/server/finance";
import { autoCharge } from "@/server/payments";
import { askForStory } from "@/server/health";
import { notifyEvent } from "@/server/notify";
import { offerJob } from "@/server/partners";
import { afterDelivery } from "@/server/projects";
import { checkOrderVat } from "@/server/vies";
import { autoContract } from "@/server/contracts";
import { wipeProject, wipeService } from "@/server/vault";
import { pushBrainUpdate } from "@/server/brain";
import { openProjectRoom, roomEvent } from "@/server/rooms";
import { type AdminChat, sendAlert, sendApprovalRequest } from "@/server/admin-chat";

export const MAX_ATTEMPTS = 10;

type Event = typeof events.$inferSelect;

export type DispatchDeps = {
  /** founder alerts + approval buttons (Telegram today; src/providers/admin-chat) */
  adminChat: AdminChat | null;
  n8nWebhookUrl?: string;
  fetchImpl?: typeof fetch;
};

async function handle(db: Db, deps: DispatchDeps, event: Event) {
  const fetchImpl = deps.fetchImpl ?? fetch;
  if (event.type === "approval.requested" && deps.adminChat) {
    const p = event.payload as { title?: string; summary?: string };
    await sendApprovalRequest(db, deps.adminChat, { id: event.subjectId!, title: p.title ?? "", summary: p.summary, requestedBy: event.actor });
  }
  // Speed to lead: a person asked for a call or answered us; the target is a reply within 5 minutes.
  // Page visits (process map page.viewed): the prepared follow-up goes out by itself; Javad hears only about hot ones.
  if (deps.adminChat && (event.type === "company_page.returned" || (event.type === "company_page.viewed" && event.payload.hot))) {
    const p = event.payload as { company?: string; industry?: string; views?: number; followUp?: boolean };
    const head = event.type === "company_page.returned" ? `🔥 ${p.company} (${p.industry}) opened its page ${p.views}×` : `👀 ${p.company} (${p.industry}) opened its page`;
    await sendAlert(deps.adminChat, [`${head}${p.followUp ? " · follow-up email moved to now" : ""}`], `/cockpit/crm/${event.subjectId}`);
  }
  // A booked call: Javad only joins the meetings people booked (process map checkup.call).
  if (deps.adminChat && event.type === "meeting.booked") {
    const p = event.payload as { company?: string; industry?: string; startsAt?: string; minutes?: number; source?: string; phone?: string | null };
    const when = new Intl.DateTimeFormat("en-GB", { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Rome" }).format(new Date(String(p.startsAt)));
    await sendAlert(deps.adminChat, [`📅 Call booked: ${p.company} (${p.industry}) · ${when} Rome · ${p.minutes} min${p.phone ? ` · ${p.phone}` : ""} (${p.source})`], "/cockpit/crm");
  }
  // A prospect or lead came back to the site through our email link (visitor.ts, L3): warm, follow up the same day.
  if (deps.adminChat && event.type === "visitor.recognized") {
    const p = event.payload as { company?: string | null; industry?: string | null };
    await sendAlert(deps.adminChat, [`👣 ${p.company ?? "?"} (${p.industry ?? "?"}) از لینک ایمیل ما وارد سایت شد: امروز پیگیری کن`], "/cockpit/visitors");
  }
  if (deps.adminChat && event.type === "whatsapp.received") {
    const p = event.payload as { from?: string; text?: string };
    await sendAlert(deps.adminChat, [`💬 WhatsApp ${p.from}: ${String(p.text ?? "").slice(0, 200)}`], "/cockpit/outreach");
  }
  if (deps.adminChat && (event.type === "checkup.call_requested" || (event.type === "prospect.stage_changed" && ["replied", "interested", "meeting"].includes(String(event.payload.to))))) {
    const p = event.payload as { industry?: string; totalEur?: number; to?: string; why?: string };
    const head = event.type === "checkup.call_requested" ? `📞 درخواست تماس (${p.industry}, €${p.totalEur ?? "?"}): تا ۵ دقیقه زنگ بزن` : `💬 ${p.industry}: ${p.to} (${p.why ?? ""})`;
    await sendAlert(deps.adminChat, [head], "/cockpit/outreach");
  }
  // Hero buyer preview: no list could be made automatically, so our team sends it by hand within one working day.
  if (deps.adminChat && event.type === "buyer_preview.saved" && !Number(event.payload.found)) {
    const p = event.payload as { site?: string; country?: string };
    await sendAlert(deps.adminChat, [`🔎 ${p.site} (${p.country}) asked for a buyer list from the home page and none could be made automatically: run Buyer finder for them and email the list within 1 working day`], "/cockpit/leads");
  }
  // Site chat: a visitor asked to talk to a person (lead with consent); promise = a reply within one working day.
  if (deps.adminChat && event.type === "site_chat.human_requested") {
    const p = event.payload as { industry?: string; country?: string; needs?: string[] };
    await sendAlert(deps.adminChat, [`🙋 بازدیدکنندهٔ چت سایت می‌خواهد با یک نفر صحبت کند (${p.industry}, ${p.country}${p.needs?.length ? `, ${p.needs.join("/")}` : ""}): تا ۱ روز کاری ایمیل بزن`], "/cockpit/leads");
  }
  // Dedicated solution requests: answer within one working day; a repeated pattern = a catalogue product candidate.
  if (deps.adminChat && event.type === "custom_request.created") {
    const p = event.payload as { area?: string; outcome?: string; industry?: string; country?: string; verdict?: string; flags?: string[]; match?: string | null };
    await sendAlert(deps.adminChat, [`🧩 Dedicated solution request (${p.industry}, ${p.country}, ${p.area} → ${p.outcome}): filter says ${p.verdict}${p.flags?.length ? ` (${p.flags.join(", ")})` : ""}${p.match ? `; listed solution ${p.match} fits` : ""}. Answer within 1 working day`], "/cockpit/custom");
  }
  if (deps.adminChat && event.type === "custom_request.pattern") {
    const p = event.payload as { area?: string; outcome?: string; industry?: string; count?: number };
    await sendAlert(deps.adminChat, [`📦 ${p.count} similar dedicated requests (${p.industry}, ${p.area} → ${p.outcome}): make it a catalogue product`], "/cockpit/custom#patterns");
  }
  // Investors page (phase A): someone wants to talk about investing or partnering; promise = a personal answer in 2 working days.
  if (deps.adminChat && event.type === "investor.interest" && !event.payload.demo) {
    const p = event.payload as { kind?: string; country?: string; company?: boolean; message?: boolean };
    await sendAlert(deps.adminChat, [`💼 Investor interest (${p.kind}, ${p.country}${p.company ? ", company" : ""}${p.message ? ", with a message" : ""}): answer personally within 2 working days`], "/cockpit/investors");
  }
  // Buyer finder (2026-12-25): a company kept a buyer we found for it; its first contact waits for our OK (1 working day).
  if (deps.adminChat && event.type === "buyer.kept" && !event.payload.demo) {
    const p = event.payload as { company?: string; buyer?: string; country?: string; score?: number };
    await sendAlert(deps.adminChat, [`🎯 ${p.company} kept a buyer we found: ${p.buyer} (${p.country}, score ${p.score}). Approve the first message within 1 working day; nothing is sent before`], "/cockpit/buyers");
  }
  if (deps.adminChat && event.type === "buyer_profile.confirmed" && !event.payload.enabled && event.payload.by === "company") {
    await sendAlert(deps.adminChat, [`🎯 A company confirmed who its buyers are (${(event.payload.countries as string[] | undefined)?.join(", ") ?? ""}). Switch the buyer finder on for it within 1 working day (pilot)`], "/cockpit/buyers");
  }
  // Buyer finder sending (2026-12-25): a company wants the system to send for it while Javad's overall switch is off.
  if (deps.adminChat && event.type === "buyer_profile.auto_send" && event.payload.on && !event.payload.allOn && !event.payload.demo) {
    await sendAlert(deps.adminChat, [`✉️ ${event.payload.company ?? "A company"} wants us to send its approved first messages (email / AI call where allowed). Sending by the system is still OFF overall: your switch in Buyer finder`], "/cockpit/buyers");
  }
  // Supplier packages (2026-12-17): a supplier confirmed a package; it waits for our check before it is listed white-label.
  if (deps.adminChat && event.type === "white_label.drafted") {
    const p = event.payload as { supplier?: string; title?: string; group?: string; priceEur?: number; monthlyEur?: number; leaks?: number; again?: boolean };
    const price = p.monthlyEur ? `€${p.monthlyEur}/month` : p.priceEur ? `€${p.priceEur}` : "no price yet";
    await sendAlert(deps.adminChat, [`📦 ${p.supplier} ${p.again ? "changed" : "confirmed"} a package "${p.title}" (${p.group}, our price ${price}${p.leaks ? `, ${p.leaks} brand mentions removed` : ""}): check and publish within 1 working day`], "/cockpit/supplier-packages");
  }
  // Persona Marketplace: a company wants to be listed (your OK before it is public) or someone sent a request to a listing.
  if (deps.adminChat && event.type === "trust.document_submitted") {
    const p = event.payload as { company?: string; kind?: string };
    await sendAlert(deps.adminChat, [`🛡️ ${p.company} sent a ${p.kind} document for the verified badge: read it within a working day`], "/cockpit/trust");
  }
  if (deps.adminChat && event.type === "marketplace.listing_submitted") {
    const p = event.payload as { company?: string; country?: string; industry?: string | null };
    await sendAlert(deps.adminChat, [`⇄ ${p.company} (${p.industry ?? "?"}, ${p.country}) wants to be listed in the Persona Marketplace: publish or hide`], "/cockpit/marketplace");
  }
  if (deps.adminChat && event.type === "marketplace.request_created") {
    const p = event.payload as { to?: string; via?: string; from?: string | null; own?: boolean };
    await sendAlert(deps.adminChat, [`⇄ New request to ${p.to}${p.from ? ` from ${p.from}` : ""} (${p.via === "mcp" ? "AI assistant" : p.via}): ${p.own ? "answer it" : "pass it on"} within 1 working day`], "/cockpit/marketplace");
  }
  // A company downloaded all its data: its right, and sometimes a sign it is moving on. Worth a check-in call.
  if (deps.adminChat && event.type === "data.exported") {
    const p = event.payload as { company?: string; part?: number; parts?: number };
    if ((p.part ?? 1) === 1) await sendAlert(deps.adminChat, [`🗂️ ${p.company} downloaded all its data (Persona + records). Worth a check-in call`], "/cockpit/customers");
  }
  // Customer dashboard: a request is priced or answered by the system where it can (process map request.in,
  // brief.quote); Javad hears only about what needs him (target: reply within a working day).
  if (event.type === "customer_request.created") {
    // loaded here, not at the top: request-triage → portal → … → service → … → ops-watch → dispatch is a module cycle
    const { triageRequest } = await import("@/server/request-triage");
    const t = await triageRequest(db, event.subjectId!);
    if (deps.adminChat && t.outcome === "javad") {
      const p = event.payload as { company?: string; kind?: string; text?: string };
      await sendAlert(deps.adminChat, [`📨 ${p.company} (${p.kind}): ${String(p.text ?? "").slice(0, 200)}`, t.why ? `→ ${t.why}` : ""].filter(Boolean), "/cockpit/customers");
    }
  }
  // Order loop (2026-12-26): an update the team did not give in time, and low marks from either side
  if (deps.adminChat && event.type === "project.update_overdue" && !event.payload.demo) {
    const p = event.payload as { company?: string | null; code?: string; title?: string };
    await sendAlert(deps.adminChat, [`⏰ ${p.company ?? "?"} asked for an update on ${p.code} "${String(p.title ?? "").slice(0, 100)}" a working day ago and the team has not written. Write to them or nudge the supplier`], "/cockpit/projects");
  }
  // order loop B (2026-12-26): money going back and orders that need a person
  if (deps.adminChat && event.type === "order.deposit_stalled" && !event.payload.demo) {
    const p = event.payload as { company?: string | null; totalEur?: number };
    await sendAlert(deps.adminChat, [`💶 ${p.company ?? "A customer"} signed the contract 14 days ago and has not paid the deposit (€${p.totalEur ?? "?"}). Call them, or close the order in Cockpit › Projects`], "/cockpit/projects");
  }
  if (deps.adminChat && event.type === "order.cancel_requested" && !event.payload.demo) {
    const p = event.payload as { company?: string | null; code?: string; reason?: string; note?: string | null; late?: boolean; paidEur?: number };
    await sendAlert(deps.adminChat, [`🛑 ${p.company ?? "?"} asks to cancel ${p.code}${p.late ? " (we are late)" : ""}: ${p.reason}${p.note ? `, "${String(p.note).slice(0, 200)}"` : ""}. Paid €${p.paidEur ?? 0}. Answer within 1 working day: stop with a refund, or keep going`], "/cockpit/projects");
  }
  if (deps.adminChat && event.type === "project.cancelled" && !event.payload.demo && Number(event.payload.bankEur) > 0) {
    const p = event.payload as { company?: string | null; code?: string; bankEur?: number };
    await sendAlert(deps.adminChat, [`↩️ ${p.company ?? "?"} cancelled ${p.code}. Send €${p.bankEur} back by bank transfer within 5 working days, then press "Refund sent" in Cockpit › Finance`], "/cockpit/finance");
  }
  if (deps.adminChat && event.type === "invoice.refund_failed") {
    const p = event.payload as { amountEur?: number; reason?: string | null };
    await sendAlert(deps.adminChat, [`⚠️ The online refund of €${p.amountEur ?? "?"} failed (${p.reason ?? "no reason"}). Send it by bank transfer, then press "Refund sent" in Cockpit › Finance`], "/cockpit/finance");
  }
  if (deps.adminChat && event.type === "project.rated" && !event.payload.demo && Number(event.payload.rating) <= 3) {
    const p = event.payload as { company?: string | null; code?: string; rating?: number; note?: string | null };
    await sendAlert(deps.adminChat, [`⭐ ${p.rating}/5 from ${p.company ?? "?"} for ${p.code}${p.note ? `: ${String(p.note).slice(0, 200)}` : ""}. Call them within 1 working day`], "/cockpit/projects");
  }
  if (deps.adminChat && event.type === "customer.rated" && Number(event.payload.stars) <= 2) {
    const p = event.payload as { code?: string; stars?: number; note?: string | null };
    await sendAlert(deps.adminChat, [`🤝 A supplier gave the customer of ${p.code} ${p.stars}/5${p.note ? `: ${String(p.note).slice(0, 200)}` : ""}`], "/cockpit/projects");
  }
  if (deps.adminChat && event.type === "customer_approval.decided") {
    const p = event.payload as { company?: string; title?: string; decision?: string; note?: string | null };
    await sendAlert(deps.adminChat, [`${p.decision === "approved" ? "✅" : "✏️"} ${p.company}: ${p.title}${p.note ? ` (${p.note})` : ""}`], "/cockpit/customers");
  }
  // The Brain tells the company's own apps what it learned (Slack channel, webhook): never managers-only facts.
  // Two doors (2026-12-25): a new need or offer, and two yeses that need our team; a supplier activated → its waiting matches connect
  if (event.type === "partner.activated") {
    const { connectWaiting } = await import("@/server/exchange");
    await connectWaiting(db, event.subjectId!);
  }
  if (deps.adminChat && event.type === "exchange.posted" && !event.payload.demo && event.payload.outcome !== "existing_account") {
    const p = event.payload as { kind?: string; area?: string; title?: string; country?: string | null; source?: string };
    await sendAlert(deps.adminChat, [`${p.kind === "offer" ? "↗ New offer" : "⌕ New need"} (${p.area}, ${p.country ?? "?"}, from ${p.source}): ${String(p.title ?? "").slice(0, 150)}`], "/cockpit/exchange");
  }
  if (deps.adminChat && event.type === "exchange.connected" && !event.payload.demo) {
    const p = event.payload as { needTitle?: string; offerTitle?: string; byHand?: boolean };
    await sendAlert(deps.adminChat, [`⇄ Both said yes: "${p.needTitle}" ↔ "${p.offerTitle}"${p.byHand ? ". No room possible: introduce them within 1 working day" : ""}`], "/cockpit/exchange");
  }
  // Guest entry: an outside person joined a room (offers will follow), and what a company invited by itself
  if (deps.adminChat && event.type === "guest.joined" && !event.payload.demo) {
    const p = event.payload as { title?: string; letter?: string; roomId?: string; role?: string };
    const what = p.role === "buyer" ? `🚪 A buyer found by a company's buyer finder joined its sale room "${String(p.title ?? "").slice(0, 120)}"` : `🚪 An outside supplier joined "${String(p.title ?? "").slice(0, 120)}" as Supplier ${p.letter} (no account yet)`;
    await sendAlert(deps.adminChat, [what], `/cockpit/rooms/${p.roomId}`);
  }
  if (deps.adminChat && event.type === "guest.invited" && !event.payload.demo && event.payload.source === "company") {
    await sendAlert(deps.adminChat, ["✉️ A company invited a supplier it knows into its request (private link by email)"], `/cockpit/rooms/${String(event.payload.roomId)}`);
  }
  if (event.type === "persona.updated") await pushBrainUpdate(db, event.payload as Parameters<typeof pushBrainUpdate>[1], fetchImpl);
  // Chat workspace: a customer or partner sent us a file; promise = an answer within one working day.
  if (deps.adminChat && event.type === "workspace.file_received") {
    const p = event.payload as { company?: string; partnerId?: string | null; name?: string; note?: string | null };
    await sendAlert(deps.adminChat, [`📎 ${p.company}${p.partnerId ? " (partner)" : ""} sent "${p.name}"${p.note ? `: ${String(p.note).slice(0, 150)}` : ""}. Open it and answer within 1 working day`], "/cockpit/files");
  }
  // Partner portal: work to review and messages (review requests and hidden contacts first). New applications come
  // as approve/reject buttons instead (src/server/phone-asks.ts).
  if (deps.adminChat && ["delivery.submitted", "partner.message"].includes(event.type)) {
    const p = event.payload as { title?: string; partner?: string; version?: number; text?: string; flagged?: boolean; reviewRequest?: boolean };
    const line =
      event.type === "delivery.submitted"
        ? `📦 ${p.partner} delivered "${p.title}" (v${p.version}): review it`
        : `${p.reviewRequest ? "⚖️ Human review requested" : p.flagged ? "🚩 Contact details hidden" : "💬"} ${p.partner}: ${String(p.text ?? "").slice(0, 200)}`;
    await sendAlert(deps.adminChat, [line], "/cockpit/partners");
  }
  // Missions and rooms: a supplier taking a customer's project job opens the project room; work events become lines in it.
  if (event.type === "job.assigned") await openProjectRoom(db, event.subjectId!);
  if (["milestone.ready", "milestone.accepted", "delivery.reviewed", "project.closed"].includes(event.type)) await roomEvent(db, event.type, event.subjectId, event.payload as Record<string, unknown>);
  // The filter held a message (promise: our team decides within 4 working hours); a mission started; a customer chose.
  if (deps.adminChat && ["room.held", "mission.started", "room.offer_chosen"].includes(event.type)) {
    const p = event.payload as { title?: string; side?: string; risk?: string[]; text?: string; priceEur?: number; basis?: string };
    const line =
      event.type === "room.held"
        ? `🛡️ Held in "${p.title}" (${p.side}: ${(p.risk ?? []).join(", ")}): "${String(p.text ?? "").slice(0, 200)}". Release or stop within 4 working hours`
        : event.type === "mission.started"
          ? `🎯 New mission: "${p.title}". Suppliers that fit by meaning were invited; if fewer than ${MATCH.enoughFits} fit, the system looks outside now`
          : `🤝 Customer chose an offer in "${p.title}": €${p.priceEur} (${p.basis}). Write the order + contract in the new room`;
    await sendAlert(deps.adminChat, [line], "/cockpit/rooms");
  }
  // Smart matching: too few suppliers here fit → look outside (marketplace, earlier applicants, the map); drafts wait for us.
  if (event.type === "mission.started") await sourceOutside(db, event.subjectId!);
  if (deps.adminChat && event.type === "mission.sourced") {
    const p = event.payload as { title?: string; found?: number; marketplace?: number; applicant?: number; maps?: number; mapError?: string };
    await sendAlert(
      deps.adminChat,
      [Number(p.found) > 0 ? `🔎 "${p.title}": ${p.found} outside supplier(s) found (marketplace ${p.marketplace}, earlier applicants ${p.applicant}, map ${p.maps}). Approve or dismiss each drafted first message within 1 working day` : `🔎 "${p.title}": nobody fits here or outside. Invite by hand or recruit within 1 working day`, p.mapError ? `Map search failed: ${p.mapError}` : ""].filter(Boolean),
      "/cockpit/rooms",
    );
  }
  // Step 7: the QA judge looks at every delivery; low-risk work from trusted partners can pass on its own.
  if (event.type === "delivery.submitted") await afterDelivery(db, event.subjectId!);
  // Orders, customer feedback on milestones and waiting approvals reach Javad at once.
  if (deps.adminChat && ["order.created", "milestone.changes", "milestone.reminded", "change_request.decided"].includes(event.type)) {
    const p = event.payload as { package?: string; source?: string; company?: string | null; setupEur?: number; monthlyEur?: number; code?: string; title?: string; note?: string | null; waitingHours?: number; decision?: string };
    const line =
      event.type === "order.created"
        ? `🛒 New order: ${p.package} (${p.source}) ${p.company ?? ""} · €${p.setupEur} + €${p.monthlyEur}/month`
        : event.type === "milestone.changes"
          ? `✏️ ${p.code} ${p.title}: the customer asked for changes${p.note ? ` (${p.note})` : ""}`
          : event.type === "milestone.reminded"
            ? `⏳ ${p.code} ${p.title} (${p.company}) waits for the customer's OK for ${p.waitingHours}h`
            : `📝 Change request ${p.decision}`;
    await sendAlert(deps.adminChat, [line], "/cockpit/projects");
  }
  // Secure access: a closed or cancelled project wipes every login/key the customer gave for it (vault.ts)
  // Secure access (vault.ts): logins are wiped when the project is cancelled, or closed with no monthly service running on;
  // a running monthly service keeps them until it ends (Javad 2026-12-26).
  if (event.type === "project.closed" || event.type === "project.cancelled") await wipeProject(db, event.subjectId!, event.type === "project.closed" ? "project_closed" : "project_cancelled");
  if (event.type === "subscription.ended") {
    const p = event.payload as { orgId?: string; product?: string };
    if (p.orgId && p.product) await wipeService(db, p.orgId, p.product);
  }
  // The customer removed a login mid-project: the supplier's work may stop, so Javad hears it (never the secret itself).
  if (deps.adminChat && event.type === "vault.access_revoked" && (event.payload as { reason?: string }).reason === "customer") {
    const p = event.payload as { system?: string; label?: string; projectId?: string };
    await sendAlert(deps.adminChat, [`🔒 The customer removed the access to ${p.system} (${p.label}); the project asks for it again. Tell the delivery team`], p.projectId ? `/cockpit/projects/${p.projectId}` : "/cockpit/projects");
  }
  // Aftercare: work waiting 3 days on the customer's material, and a 30-day answer below "good", reach Javad at once.
  if (deps.adminChat && event.type === "project.inputs_waiting") {
    const p = event.payload as { code?: string; title?: string; company?: string; day?: number; needs?: number; demo?: boolean };
    if (Number(p.day) >= 3 && !p.demo) await sendAlert(deps.adminChat, [`⏸ ${p.code} ${p.title} (${p.company}) waits ${p.day} days for the customer's material (${p.needs} item(s)); reminder emailed: call them`], "/cockpit/projects");
  }
  if (deps.adminChat && event.type === "satisfaction.answered") {
    const p = event.payload as { company?: string; product?: string; score?: string; note?: string | null; demo?: boolean };
    if (p.score !== "good" && !p.demo) await sendAlert(deps.adminChat, [`${p.score === "bad" ? "👎" : "😐"} ${p.company} at 30 days with ${p.product}: ${p.score}${p.note ? ` ("${p.note.slice(0, 200)}")` : ""}: call them`], "/cockpit/customers");
  }
  // A running milestone passed its date: the customer was told the new date; Javad sees it too.
  if (deps.adminChat && event.type === "milestone.late") {
    const p = event.payload as { code?: string; title?: string; company?: string; due?: string; notice?: number };
    await sendAlert(deps.adminChat, [`🐢 ${p.code} ${p.title} (${p.company}) is late${Number(p.notice) > 1 ? ` again (${p.notice}x)` : ""}; customer told new date ${String(p.due).slice(0, 10)}`], "/cockpit/projects");
  }
  // New order with a VAT number: checked in VIES (reverse charge only for valid numbers); an invalid one reaches Javad.
  if (event.type === "order.created") await checkOrderVat(db, event.subjectId!, fetchImpl);
  // Standard package + Javad's switch on: the contract goes out by itself (a failure leaves it for Send contract)
  if (event.type === "order.created") await autoContract(db, event.subjectId!, fetchImpl).catch((err) => console.error("auto-contract", event.subjectId, err));
  if (deps.adminChat && event.type === "order.vat_checked" && event.payload.valid === false) {
    const p = event.payload as { company?: string; vat?: string };
    await sendAlert(deps.adminChat, [`🧾 ${p.company}: VAT number ${p.vat} is not valid in VIES. Italian VAT will be charged; ask them for the right number`], "/cockpit/projects");
  }
  // Customer journey: complaints, low ratings and the price cap on changes reach Javad at once.
  if (deps.adminChat && ["complaint.opened", "complaint.escalated", "milestone.rated", "milestone.revision_cap", "milestone.auto_accepted"].includes(event.type) && !(event.type === "milestone.rated" && Number(event.payload.rating) > 2)) {
    const p = event.payload as { company?: string; code?: string; title?: string; text?: string; step?: string; rating?: number; note?: string | null; cap?: number };
    const line =
      event.type === "complaint.opened"
        ? `😠 ${p.company} not satisfied with ${p.code} ${p.title}: "${p.text}". Free fix started (3 days)`
        : event.type === "complaint.escalated"
          ? p.step === "founder" ? `🆘 ${p.company}: complaint is now YOURS (call within 1 working day): "${p.text}"` : `🔁 ${p.company}: fix did not help, another partner redoes it: "${p.text}"`
          : event.type === "milestone.rated"
            ? `⭐ ${p.rating}/5 from the customer on ${p.code} ${p.title}${p.note ? `: "${p.note}"` : ""}`
            : event.type === "milestone.revision_cap"
              ? `💶 ${p.code} ${p.title}: ${p.cap} free rounds used; quote the extra change within 24h`
              : `⌛ ${p.code} ${p.title} (${p.company}) accepted after 7 silent days`;
    await sendAlert(deps.adminChat, [line], event.type.startsWith("complaint") ? "/cockpit/customers" : "/cockpit/projects");
  }
  // Monthly service: a customer leaving, a missing skill (recruiting post ready).
  if (deps.adminChat && ["subscription.cancelled", "subscription.ended", "supply.gap"].includes(event.type)) {
    const p = event.payload as { company?: string; product?: string; monthlyEur?: number; reason?: string; note?: string | null; endsAt?: string; skill?: string; language?: string | null; job?: string; candidates?: number };
    const line =
      event.type === "subscription.cancelled"
        ? `🚪 ${p.company} gave notice on ${p.product} (€${p.monthlyEur}/month), reason: ${p.reason}${p.note ? ` "${p.note}"` : ""}. Ends ${String(p.endsAt).slice(0, 10)}: call them`
        : event.type === "subscription.ended"
          ? `👋 ${p.product} of a customer ended (${p.reason ?? "no reason"})`
          : `🧲 No partner for ${p.skill}${p.language ? ` (${p.language})` : ""} ("${p.job}"): recruiting post ready${p.candidates ? `, ${p.candidates} earlier applicants to decide or invite` : ""}`;
    await sendAlert(deps.adminChat, [line], event.type === "supply.gap" ? "/cockpit/partners#gaps" : "/cockpit/customers#notices");
  }
  // Assembly and QA-partner work is offered to the partners who do it, like any task.
  if (event.type === "job.opened") await offerJob(db, { type: "system", id: "assignment" }, event.subjectId!).catch((e) => console.error("offer failed", e));
  // A customer file waits for a person before any partner sees it.
  if (deps.adminChat && event.type === "project_input.added" && event.payload.status === "check") {
    const p = event.payload as { code?: string; label?: string; file?: string };
    await sendAlert(deps.adminChat, [`📎 ${p.code}: the customer sent "${p.file}" (${p.label}). Check it before partners see it`], `/cockpit/projects`);
  }
  // Ops watchdog digest: work that stopped moving (no partner, late, money due, people waiting on us).
  if (deps.adminChat && event.type === "ops.flagged") {
    const items = (event.payload.items as { text: string }[] | undefined) ?? [];
    await sendAlert(deps.adminChat, [`🚨 ${items.length} stuck item(s)`, ...items.slice(0, 15).map((i) => `• ${i.text}`), items.length > 15 ? `… +${items.length - 15}` : ""].filter(Boolean), "/cockpit");
  }
  // Step 8: everyone outside hears about what concerns them, in their language (queued; sent when a mailer is set).
  await notifyEvent(db, event);
  // Order loop C: a buying agent's order news goes to its webhook (queued here, sent every 10 minutes)
  await queueWebhook(db, event).catch((err) => console.error("webhook queue", event.id, err));
  // Accepted milestone or approved change → the next milestone is billed before it starts; confirmed hub lead → CRM.
  if (event.type === "milestone.accepted" || (event.type === "change_request.decided" && event.payload.decision === "approved")) await billNext(db, String(event.payload.projectId));
  // A saved card pays the next milestone and the monthly fee by itself (src/server/payments.ts); a failure mails a pay link.
  if (event.type === "invoice.requested") await autoCharge(db, event.subjectId!).catch((err) => console.error("auto-charge", event.subjectId, err));
  // Money that does not fit (unknown reference, wrong amount, paid twice) and failed card charges reach Javad at once.
  if (deps.adminChat && (event.type === "payment.unmatched" || event.type === "invoice.charge_failed")) {
    const p = event.payload as { why?: string; reference?: string; amountEur?: number | null; title?: string | null; totalEur?: number; reason?: string; provider?: string };
    const line = event.type === "payment.unmatched" ? `⚠️ Online payment needs a look (${p.provider}): ${p.why} · ${p.reference ?? "no reference"}${p.title ? ` · ${p.title}` : ""}` : `💳 Card charge failed: ${p.title} €${p.totalEur} (${p.reason}); the customer got a pay link`;
    await sendAlert(deps.adminChat, [line], "/cockpit/finance");
  }
  if (event.type === "lead.confirmed") await db.transaction((tx) => prospectFromLead(tx, { type: "system", id: "double-opt-in" }, event.subjectId!));
  if (deps.adminChat && (event.type === "contract.signed" || event.type === "invoice.paid" || (event.type === "invoice.reminded" && Number(event.payload.level) >= 3))) {
    const p = event.payload as { kind?: string; totalEur?: number; title?: string; level?: number; daysLate?: number; independenceFlags?: string[] };
    const line =
      event.type === "contract.signed"
        ? `✍️ ${p.kind === "partner" ? "Partner" : "Customer"} contract signed${p.independenceFlags?.length ? ` · ⚠️ dependent-work signs: ${p.independenceFlags.join(", ")}` : ""}`
        : event.type === "invoice.paid"
          ? `💶 Paid: €${p.totalEur} (${p.kind}${(p as { via?: string }).via && (p as { via?: string }).via !== "bank_transfer" ? `, ${(p as { via?: string }).via}` : ""})`
          : `⏰ ${p.title}: €${p.totalEur} is ${p.daysLate} days late${p.level === 4 ? " (pause warning sent)" : ""}`;
    await sendAlert(deps.adminChat, [line], event.type === "contract.signed" ? "/cockpit/contracts" : "/cockpit/finance");
  }
  // Step 9: agents over budget and customers at risk reach Javad at once (and the brief). Finished experiments come
  // as approve/reject buttons instead (src/server/phone-asks.ts).
  if (deps.adminChat && ["agent.paused", "customer.at_risk"].includes(event.type)) {
    const p = event.payload as { name?: string; spentEur?: number; budgetEur?: number; until?: string; company?: string; score?: number; reasons?: string[] };
    const [line, link] =
      event.type === "agent.paused"
        ? [`⏸️ ${p.name} paused until ${p.until}: €${p.spentEur} of €${p.budgetEur} budget spent`, "/cockpit/agents"]
        : [`🚩 ${p.company} at risk (${p.score}/100): ${(p.reasons ?? []).join("; ")}`, "/cockpit/customers"];
    await sendAlert(deps.adminChat, [line], link);
  }
  // Emergency stop and its release reach Javad's phone (he may have pressed it from someone else's laptop).
  if (deps.adminChat && event.type === "switch.changed" && event.payload.id === "stop:all") {
    await sendAlert(deps.adminChat, [event.payload.enabled ? "⛔ Emergency stop ON: agents and outbound messages are held" : "▶️ Emergency stop lifted: agents and outbound messages run again"], "/cockpit/systems");
  }
  // A finished project: ask the customer for a success story and a referral (customer success).
  if (event.type === "project.closed") await askForStory(db, event.subjectId!);
  // Every event also goes to n8n, where Genesis workflows subscribe to what they need.
  if (deps.n8nWebhookUrl) {
    const res = await fetchImpl(deps.n8nWebhookUrl, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        id: event.id,
        type: event.type,
        subject: { type: event.subjectType, id: event.subjectId },
        payload: event.payload,
        actor: event.actor,
        createdAt: event.createdAt,
      }),
    });
    if (!res.ok) throw new Error(`n8n webhook ${res.status}`);
  }
}

/** Dispatches one batch of outbox events. Safe to run in several workers at once. Returns how many it handled. */
export async function dispatchBatch(db: Db, deps: DispatchDeps, limit = 25): Promise<number> {
  return db.transaction(async (tx) => {
    const batch = (await tx.execute(sql`
      select * from ${events}
      where dispatched_at is null and attempts < ${MAX_ATTEMPTS}
        -- failed events back off exponentially (2, 4, 8 … seconds after creation)
        and (attempts = 0 or created_at + make_interval(secs => power(2, attempts)::int) < now())
      order by id
      limit ${limit}
      for update skip locked
    `)) as unknown as Record<string, any>[];

    for (const row of batch) {
      const event: Event = {
        id: Number(row.id),
        type: row.type,
        subjectType: row.subject_type,
        subjectId: row.subject_id,
        payload: row.payload,
        actor: row.actor,
        createdAt: row.created_at,
        dispatchedAt: null,
        attempts: row.attempts,
        lastError: row.last_error,
      };
      try {
        await handle(db, deps, event);
        await tx.execute(sql`update ${events} set dispatched_at = now(), attempts = attempts + 1, last_error = null where id = ${event.id}`);
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        await tx.execute(sql`update ${events} set attempts = attempts + 1, last_error = ${message} where id = ${event.id}`);
      }
    }
    return batch.length;
  });
}

/**
 * Local mode (`npm run local`, one embedded database): the same handlers, one event at a time and without the
 * long batch transaction, so the single local database session is never held while a handler writes.
 */
export async function dispatchSimple(db: Db, deps: DispatchDeps, limit = 25): Promise<number> {
  const batch = await db.select().from(events).where(and(isNull(events.dispatchedAt), lt(events.attempts, MAX_ATTEMPTS))).orderBy(asc(events.id)).limit(limit);
  for (const event of batch) {
    try {
      await handle(db, deps, event);
      await db.update(events).set({ dispatchedAt: new Date(), attempts: event.attempts + 1, lastError: null }).where(eq(events.id, event.id));
    } catch (err) {
      await db.update(events).set({ attempts: event.attempts + 1, lastError: err instanceof Error ? err.message : String(err) }).where(eq(events.id, event.id));
    }
  }
  return batch.length;
}
