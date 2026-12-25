-- Preview builds share the production database (an earlier version of this branch ran as 0044_buyer-finder): every step is safe to run twice.
CREATE TABLE IF NOT EXISTS "buyer_leads" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"org_id" uuid NOT NULL,
	"profile_id" uuid NOT NULL,
	"key" text NOT NULL,
	"name" text NOT NULL,
	"website" text,
	"phone" text,
	"country" text NOT NULL,
	"region" text,
	"city" text,
	"category" text,
	"rating" real,
	"reviews" integer,
	"maps_url" text,
	"buyer_type" text,
	"query" text,
	"score" integer DEFAULT 0 NOT NULL,
	"reasons" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"contact" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"message" jsonb NOT NULL,
	"channel" text DEFAULT 'linkedin' NOT NULL,
	"channel_note" text,
	"status" text DEFAULT 'suggested' NOT NULL,
	"drop_reason" text,
	"note" text,
	"kept_at" timestamp with time zone,
	"approved_at" timestamp with time zone,
	"approved_by" text,
	"contacted_at" timestamp with time zone,
	"replied_at" timestamp with time zone,
	"meeting_at" timestamp with time zone,
	"closed_at" timestamp with time zone,
	"cost_eur" numeric(8, 4) DEFAULT '0' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "buyer_profiles" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"org_id" uuid NOT NULL,
	"status" text DEFAULT 'draft' NOT NULL,
	"sells" text[] DEFAULT '{}'::text[] NOT NULL,
	"buyer_types" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"countries" text[] DEFAULT '{}'::text[] NOT NULL,
	"regions" text[] DEFAULT '{}'::text[] NOT NULL,
	"titles" text[] DEFAULT '{}'::text[] NOT NULL,
	"avoid" text[] DEFAULT '{}'::text[] NOT NULL,
	"lang" text DEFAULT 'en' NOT NULL,
	"built_by" text DEFAULT 'rules' NOT NULL,
	"enabled" boolean DEFAULT false NOT NULL,
	"enabled_by" text,
	"confirmed_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
DO $$ BEGIN ALTER TABLE "buyer_leads" ADD CONSTRAINT "buyer_leads_org_id_organizations_id_fk" FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE cascade ON UPDATE no action; EXCEPTION WHEN duplicate_object THEN null; END $$;--> statement-breakpoint
DO $$ BEGIN ALTER TABLE "buyer_leads" ADD CONSTRAINT "buyer_leads_profile_id_buyer_profiles_id_fk" FOREIGN KEY ("profile_id") REFERENCES "public"."buyer_profiles"("id") ON DELETE cascade ON UPDATE no action; EXCEPTION WHEN duplicate_object THEN null; END $$;--> statement-breakpoint
DO $$ BEGIN ALTER TABLE "buyer_profiles" ADD CONSTRAINT "buyer_profiles_org_id_organizations_id_fk" FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE cascade ON UPDATE no action; EXCEPTION WHEN duplicate_object THEN null; END $$;--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "buyer_leads_org_key_idx" ON "buyer_leads" USING btree ("org_id","key");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "buyer_leads_status_idx" ON "buyer_leads" USING btree ("status","org_id");--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "buyer_profiles_org_idx" ON "buyer_profiles" USING btree ("org_id");