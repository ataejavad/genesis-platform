-- Preview builds share the production database, so an earlier version of this branch may already have created
-- these tables (as 0039 or 0040_trust-hub): every step is safe to run twice.
CREATE TABLE IF NOT EXISTS "room_ndas" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"room_id" uuid NOT NULL,
	"org_id" uuid NOT NULL,
	"partner_id" uuid NOT NULL,
	"template_version" text NOT NULL,
	"text_hash" text NOT NULL,
	"proposed_by" text NOT NULL,
	"status" text DEFAULT 'proposed' NOT NULL,
	"customer_signer" text,
	"customer_signed_at" timestamp with time zone,
	"partner_signer" text,
	"partner_signed_at" timestamp with time zone,
	"evidence" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "trust_checks" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"org_id" uuid,
	"partner_id" uuid,
	"kind" text NOT NULL,
	"status" text DEFAULT 'pending' NOT NULL,
	"source" text NOT NULL,
	"ref" text,
	"evidence" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"expires_at" timestamp with time zone,
	"checked_at" timestamp with time zone,
	"checked_by" text,
	"note" text,
	"created_by" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "trust_profiles" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"org_id" uuid,
	"partner_id" uuid,
	"level" text DEFAULT 'none' NOT NULL,
	"level_since" timestamp with time zone,
	"score" integer,
	"parts" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"public" boolean DEFAULT true NOT NULL,
	"refreshed_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
DO $$ BEGIN ALTER TABLE "room_ndas" ADD CONSTRAINT "room_ndas_room_id_rooms_id_fk" FOREIGN KEY ("room_id") REFERENCES "public"."rooms"("id") ON DELETE cascade ON UPDATE no action; EXCEPTION WHEN duplicate_object THEN null; END $$;--> statement-breakpoint
DO $$ BEGIN ALTER TABLE "room_ndas" ADD CONSTRAINT "room_ndas_org_id_organizations_id_fk" FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE cascade ON UPDATE no action; EXCEPTION WHEN duplicate_object THEN null; END $$;--> statement-breakpoint
DO $$ BEGIN ALTER TABLE "room_ndas" ADD CONSTRAINT "room_ndas_partner_id_partners_id_fk" FOREIGN KEY ("partner_id") REFERENCES "public"."partners"("id") ON DELETE cascade ON UPDATE no action; EXCEPTION WHEN duplicate_object THEN null; END $$;--> statement-breakpoint
DO $$ BEGIN ALTER TABLE "trust_checks" ADD CONSTRAINT "trust_checks_org_id_organizations_id_fk" FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE cascade ON UPDATE no action; EXCEPTION WHEN duplicate_object THEN null; END $$;--> statement-breakpoint
DO $$ BEGIN ALTER TABLE "trust_checks" ADD CONSTRAINT "trust_checks_partner_id_partners_id_fk" FOREIGN KEY ("partner_id") REFERENCES "public"."partners"("id") ON DELETE cascade ON UPDATE no action; EXCEPTION WHEN duplicate_object THEN null; END $$;--> statement-breakpoint
DO $$ BEGIN ALTER TABLE "trust_profiles" ADD CONSTRAINT "trust_profiles_org_id_organizations_id_fk" FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE cascade ON UPDATE no action; EXCEPTION WHEN duplicate_object THEN null; END $$;--> statement-breakpoint
DO $$ BEGIN ALTER TABLE "trust_profiles" ADD CONSTRAINT "trust_profiles_partner_id_partners_id_fk" FOREIGN KEY ("partner_id") REFERENCES "public"."partners"("id") ON DELETE cascade ON UPDATE no action; EXCEPTION WHEN duplicate_object THEN null; END $$;--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "room_ndas_room_partner_idx" ON "room_ndas" USING btree ("room_id","partner_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "room_ndas_org_idx" ON "room_ndas" USING btree ("org_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "trust_checks_org_idx" ON "trust_checks" USING btree ("org_id","kind");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "trust_checks_partner_idx" ON "trust_checks" USING btree ("partner_id","kind");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "trust_checks_status_idx" ON "trust_checks" USING btree ("status");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "trust_checks_ref_idx" ON "trust_checks" USING btree ("ref");--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "trust_profiles_org_idx" ON "trust_profiles" USING btree ("org_id");--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "trust_profiles_partner_idx" ON "trust_profiles" USING btree ("partner_id");