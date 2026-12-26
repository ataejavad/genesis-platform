-- IF NOT EXISTS: PR previews migrate the shared database, so this may run before main has it.
ALTER TABLE "invoices" ADD COLUMN IF NOT EXISTS "refund_status" text;--> statement-breakpoint
ALTER TABLE "invoices" ADD COLUMN IF NOT EXISTS "refund_eur" numeric(12, 2);--> statement-breakpoint
ALTER TABLE "invoices" ADD COLUMN IF NOT EXISTS "refund_ref" text;--> statement-breakpoint
ALTER TABLE "invoices" ADD COLUMN IF NOT EXISTS "refunded_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "projects" ADD COLUMN IF NOT EXISTS "cancelled_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "projects" ADD COLUMN IF NOT EXISTS "cancel_reason" text;--> statement-breakpoint
ALTER TABLE "projects" ADD COLUMN IF NOT EXISTS "cancel_requested_at" timestamp with time zone;