-- Preview builds share the production database, so an earlier version of this branch may already have created
-- these tables (as 0038/0039 under other names): every step is safe to run twice.
CREATE TABLE IF NOT EXISTS "offerings" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"org_id" uuid NOT NULL,
	"partner_id" uuid,
	"side" text NOT NULL,
	"title" text NOT NULL,
	"includes" text[] DEFAULT '{}'::text[] NOT NULL,
	"outcome" text,
	"for_whom" text,
	"process" text,
	"price_model" text DEFAULT 'fixed' NOT NULL,
	"price_eur" integer,
	"delivery_days" integer,
	"lang" text DEFAULT 'en' NOT NULL,
	"source" text NOT NULL,
	"source_key" text,
	"status" text DEFAULT 'draft' NOT NULL,
	"partner_service_id" uuid,
	"confirmed_at" timestamp with time zone,
	"public" boolean DEFAULT false NOT NULL,
	"public_at" timestamp with time zone,
	"created_by" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "white_label_items" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"offering_id" uuid NOT NULL,
	"partner_id" uuid NOT NULL,
	"slug" text NOT NULL,
	"group" text NOT NULL,
	"icon" text DEFAULT '📦' NOT NULL,
	"name" jsonb NOT NULL,
	"outcome" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"includes" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"lang" text NOT NULL,
	"cost_model" text NOT NULL,
	"cost_eur" integer,
	"price_eur" integer DEFAULT 0 NOT NULL,
	"monthly_eur" integer DEFAULT 0 NOT NULL,
	"delivery_days" integer,
	"process" text,
	"industries" text[] DEFAULT '{}'::text[] NOT NULL,
	"countries" text[] DEFAULT '{}'::text[] NOT NULL,
	"leaks" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"status" text DEFAULT 'draft' NOT NULL,
	"note" text,
	"decided_at" timestamp with time zone,
	"decided_by" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "white_label_items_slug_unique" UNIQUE("slug")
);
--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN IF NOT EXISTS "monthly_eur" integer;--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN IF NOT EXISTS "item_slug" text;--> statement-breakpoint
DO $$ BEGIN ALTER TABLE "offerings" ADD CONSTRAINT "offerings_org_id_organizations_id_fk" FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE cascade ON UPDATE no action; EXCEPTION WHEN duplicate_object THEN null; END $$;--> statement-breakpoint
DO $$ BEGIN ALTER TABLE "offerings" ADD CONSTRAINT "offerings_partner_id_partners_id_fk" FOREIGN KEY ("partner_id") REFERENCES "public"."partners"("id") ON DELETE cascade ON UPDATE no action; EXCEPTION WHEN duplicate_object THEN null; END $$;--> statement-breakpoint
DO $$ BEGIN ALTER TABLE "white_label_items" ADD CONSTRAINT "white_label_items_offering_id_offerings_id_fk" FOREIGN KEY ("offering_id") REFERENCES "public"."offerings"("id") ON DELETE cascade ON UPDATE no action; EXCEPTION WHEN duplicate_object THEN null; END $$;--> statement-breakpoint
DO $$ BEGIN ALTER TABLE "white_label_items" ADD CONSTRAINT "white_label_items_partner_id_partners_id_fk" FOREIGN KEY ("partner_id") REFERENCES "public"."partners"("id") ON DELETE cascade ON UPDATE no action; EXCEPTION WHEN duplicate_object THEN null; END $$;--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "offerings_org_idx" ON "offerings" USING btree ("org_id","status");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "offerings_side_idx" ON "offerings" USING btree ("side","status");--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "white_label_items_offering_idx" ON "white_label_items" USING btree ("offering_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "white_label_items_status_idx" ON "white_label_items" USING btree ("status");