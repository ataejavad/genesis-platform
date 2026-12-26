import type { DbOrTx } from "@/db";
import { auditLog, events } from "@/db/schema";
import { type Actor, actorRef } from "./actor";
import { requestTick } from "./tick-soon";

export type EventType =
  | "approval.requested"
  | "approval.decided"
  | "content.published"
  | "content.rejected"
  | "lead.captured"
  | "buyer_preview.saved"
  | "site_chat.need"
  | "marketplace.listing_submitted"
  | "offering.confirmed"
  | "offering.visibility"
  | "white_label.drafted"
  | "white_label.published"
  | "white_label.withdrawn"
  | "sales_link.created"
  | "sales_link.changed"
  | "marketplace.listing_decided"
  | "marketplace.request_created"
  | "marketplace.request_forwarded"
  | "persona_network.joined"
  | "agent.evals_completed"
  | "site_chat.human_requested"
  | "custom_request.created"
  | "custom_request.answered"
  | "custom_request.closed"
  | "custom_request.pattern"
  | "custom_request.productized"
  | "investor.interest"
  | "investor.answered"
  | "checkup.completed"
  | "checkup.unlocked"
  | "checkup.call_requested"
  | "prospect.added"
  | "outbound.run_finished"
  | "prospect.stage_changed"
  | "prospect.opted_out"
  | "outreach.approved"
  | "outreach.switch_changed"
  | "company_page.viewed"
  | "company_page.returned"
  | "meeting.booked"
  | "whatsapp.received"
  | "customer.created"
  | "subscription.started"
  | "outcome.recorded"
  | "customer_approval.requested"
  | "customer_approval.decided"
  | "customer_request.created"
  | "partner.applied"
  | "partner.activated"
  | "partner.message"
  | "partner.document_added"
  | "job.offered"
  | "job.assigned"
  | "delivery.submitted"
  | "delivery.reviewed"
  | "payout.paid"
  | "order.created"
  | "order.direct_started"
  | "package.contract_mode"
  | "project.created"
  | "project.closed"
  | "job.opened"
  | "project_input.added"
  | "project_input.decided"
  | "qa.judged"
  | "milestone.ready"
  | "milestone.accepted"
  | "milestone.changes"
  | "milestone.reminded"
  | "milestone.late"
  | "order.vat_checked"
  | "change_request.quoted"
  | "change_request.decided"
  | "protocol.approved"
  | "ops.flagged"
  | "contract.sent"
  | "contract.signed"
  | "invoice.requested"
  | "invoice.paid"
  | "invoice.issued"
  | "invoice.reminded"
  | "lead.confirmed"
  | "data.erased"
  | "data.exported"
  | "agent.paused"
  | "experiment.ready"
  | "experiment.decided"
  | "customer.at_risk"
  | "results.reported"
  | "lead.reminder_due"
  | "switch.changed"
  | "complaint.opened"
  | "complaint.escalated"
  | "complaint.resolved"
  | "milestone.rated"
  | "milestone.revision_cap"
  | "milestone.started"
  | "milestone.auto_accepted"
  | "job.rework"
  | "service.checked"
  | "service.cost_recorded"
  | "subscription.cancelled"
  | "subscription.kept"
  | "subscription.ended"
  | "subscription.supplier_changed"
  | "loss.recorded"
  | "supply.gap"
  | "supply.invited"
  | "media.published"
  | "media.reach_recorded"
  | "radar.shortlisted"
  | "persona.created"
  | "persona.updated"
  | "persona.task_suggested"
  | "persona.task_decided"
  | "persona.module_requested"
  | "persona.renewal_due"
  | "persona.intake_read"
  | "persona.suggestion_decided"
  | "persona.published"
  | "persona.asked"
  | "persona.started"
  | "brain.connected"
  | "brain.disconnected"
  | "mission.started"
  | "mission.canceled"
  | "mission.sourced"
  | "sourcing.decided"
  | "room.opened"
  | "room.invited"
  | "room.message"
  | "room.held"
  | "room.decided"
  | "room.offer_chosen"
  | "room.nda_signed"
  | "room.nda_active"
  | "guest.invited"
  | "guest.joined"
  | "guest.declined"
  | "trust.checked"
  | "trust.document_submitted"
  | "trust.document_reviewed"
  | "trust.level_changed"
  | "visitor.recognized"
  | "industry.saved"
  | "industry_site.saved"
  | "site.researched"
  | "content.auto_published"
  | "content.reverted"
  | "approval.spot_checked"
  | "workspace.file_received"
  | "workspace.file_sent"
  | "app.created"
  | "app.live"
  | "app.status_changed"
  | "app.supplier_changed"
  | "access.granted"
  | "access.first_view"
  | "access.revoked"
  | "exchange.posted"
  | "exchange.intro_proposed"
  | "exchange.intro_answered"
  | "exchange.connected"
  | "exchange.post_expiring"
  | "exchange.post_expired"
  | "exchange.post_closed"
  | "exchange.listing_changed"
  | "market.interest"
  | "market.agent_saved"
  | "market.agent_found"
  | "market.key_created"
  | "market.key_revoked"
  | "market.tenders_synced"
  | "buyer_profile.confirmed"
  | "buyers.found"
  | "buyer.kept"
  | "buyer.approved"
  | "buyer.outcome"
  | "buyer_profile.auto_send"
  | "buyer.sent"
  | "buyer.opted_out";

// Call inside the same transaction as the change it describes (transactional outbox).
export async function emit(
  tx: DbOrTx,
  actor: Actor,
  type: EventType,
  subject: { type: string; id: string },
  payload: Record<string, unknown> = {},
) {
  await tx.insert(events).values({
    type,
    subjectType: subject.type,
    subjectId: subject.id,
    payload,
    actor: actorRef(actor),
  });
  // hosts without an always-on worker process the event right after this request (src/server/tick-soon.ts)
  requestTick();
}

export async function audit(
  tx: DbOrTx,
  actor: Actor,
  action: string,
  subject: { type: string; id: string },
  before: unknown,
  after: unknown,
) {
  await tx.insert(auditLog).values({
    actor: actorRef(actor),
    action,
    subjectType: subject.type,
    subjectId: subject.id,
    before: before ?? null,
    after: after ?? null,
  });
}
