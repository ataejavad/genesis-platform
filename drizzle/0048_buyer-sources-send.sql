ALTER TABLE "buyer_leads" ADD COLUMN IF NOT EXISTS "source" text DEFAULT 'maps' NOT NULL;--> statement-breakpoint
ALTER TABLE "buyer_leads" ADD COLUMN IF NOT EXISTS "email" text;--> statement-breakpoint
ALTER TABLE "buyer_leads" ADD COLUMN IF NOT EXISTS "legal_basis" text;--> statement-breakpoint
ALTER TABLE "buyer_leads" ADD COLUMN IF NOT EXISTS "rpo_checked_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "buyer_leads" ADD COLUMN IF NOT EXISTS "rpo_listed" boolean;--> statement-breakpoint
ALTER TABLE "buyer_leads" ADD COLUMN IF NOT EXISTS "send_blocked" text;--> statement-breakpoint
ALTER TABLE "buyer_leads" ADD COLUMN IF NOT EXISTS "sent_by" text;--> statement-breakpoint
ALTER TABLE "buyer_leads" ADD COLUMN IF NOT EXISTS "sent_via" text;--> statement-breakpoint
ALTER TABLE "buyer_leads" ADD COLUMN IF NOT EXISTS "sent_ref" text;--> statement-breakpoint
ALTER TABLE "buyer_leads" ADD COLUMN IF NOT EXISTS "opted_out" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "buyer_profiles" ADD COLUMN IF NOT EXISTS "auto_send" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "buyer_profiles" ADD COLUMN IF NOT EXISTS "auto_send_by" text;--> statement-breakpoint
ALTER TABLE "buyer_profiles" ADD COLUMN IF NOT EXISTS "reply_to" text;