ALTER TABLE "orders" ADD COLUMN "terms" jsonb;--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "no_contract" text;--> statement-breakpoint
ALTER TABLE "service_packages" ADD COLUMN "contract_mode" text DEFAULT 'contract' NOT NULL;