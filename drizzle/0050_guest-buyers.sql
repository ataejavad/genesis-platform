ALTER TABLE "guest_invites" ALTER COLUMN "mission_id" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "guest_invites" ADD COLUMN "role" text DEFAULT 'supplier' NOT NULL;--> statement-breakpoint
ALTER TABLE "guest_invites" ADD COLUMN "buyer_lead_id" uuid;--> statement-breakpoint
ALTER TABLE "guest_invites" ADD CONSTRAINT "guest_invites_buyer_lead_id_buyer_leads_id_fk" FOREIGN KEY ("buyer_lead_id") REFERENCES "public"."buyer_leads"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "guest_invites_lead_idx" ON "guest_invites" USING btree ("buyer_lead_id");