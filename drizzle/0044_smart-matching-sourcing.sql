-- Add-only. IF NOT EXISTS: preview builds share the production database and may have created these already.
CREATE TABLE IF NOT EXISTS "sourcing_leads" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"mission_id" uuid NOT NULL,
	"org_id" uuid NOT NULL,
	"source" text NOT NULL,
	"ref" text NOT NULL,
	"name" text NOT NULL,
	"country" text,
	"city" text,
	"website" text,
	"phone" text,
	"category" text,
	"fit" integer NOT NULL,
	"why" text[] DEFAULT '{}'::text[] NOT NULL,
	"channel" text NOT NULL,
	"lang" text NOT NULL,
	"draft" text NOT NULL,
	"status" text DEFAULT 'proposed' NOT NULL,
	"decided_at" timestamp with time zone,
	"decided_by" text,
	"contacted_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "missions" ADD COLUMN IF NOT EXISTS "sourced_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "missions" ADD COLUMN IF NOT EXISTS "sourcing_term" text;--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "sourcing_leads" ADD CONSTRAINT "sourcing_leads_mission_id_missions_id_fk" FOREIGN KEY ("mission_id") REFERENCES "public"."missions"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null;
END $$;--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "sourcing_leads" ADD CONSTRAINT "sourcing_leads_org_id_organizations_id_fk" FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null;
END $$;--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "sourcing_leads_ref_idx" ON "sourcing_leads" USING btree ("mission_id","source","ref");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "sourcing_leads_status_idx" ON "sourcing_leads" USING btree ("status","created_at");