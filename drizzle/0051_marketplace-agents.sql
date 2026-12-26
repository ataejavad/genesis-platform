-- Marketplace: demand, supply, companies, agents (2026-12-25). Idempotent: preview builds share the production database.
CREATE TABLE IF NOT EXISTS "market_agent_hits" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"agent_id" uuid NOT NULL,
	"post_id" uuid,
	"tender_id" uuid,
	"fit" integer NOT NULL,
	"why" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"status" text DEFAULT 'new' NOT NULL,
	"intro_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "market_agents" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"org_id" uuid,
	"partner_id" uuid,
	"kind" text DEFAULT 'own' NOT NULL,
	"name" text NOT NULL,
	"mission" text NOT NULL,
	"brief" text NOT NULL,
	"area" text,
	"countries" text[] DEFAULT '{}'::text[] NOT NULL,
	"budget" text,
	"until" timestamp with time zone,
	"authority" text DEFAULT 'notify' NOT NULL,
	"public" boolean DEFAULT false NOT NULL,
	"status" text DEFAULT 'active' NOT NULL,
	"api_key_id" uuid,
	"demo" boolean DEFAULT false NOT NULL,
	"last_run_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "market_tenders" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"source" text NOT NULL,
	"ref" text NOT NULL,
	"title" text NOT NULL,
	"buyer" text NOT NULL,
	"country" text NOT NULL,
	"area" text,
	"url" text NOT NULL,
	"published_at" timestamp with time zone,
	"deadline" timestamp with time zone,
	"status" text DEFAULT 'open' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "api_keys" ADD COLUMN IF NOT EXISTS "partner_id" uuid;--> statement-breakpoint
ALTER TABLE "exchange_posts" ADD COLUMN IF NOT EXISTS "listed" boolean DEFAULT false NOT NULL;--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "market_agent_hits" ADD CONSTRAINT "market_agent_hits_agent_id_market_agents_id_fk" FOREIGN KEY ("agent_id") REFERENCES "public"."market_agents"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null;
END $$;--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "market_agent_hits" ADD CONSTRAINT "market_agent_hits_post_id_exchange_posts_id_fk" FOREIGN KEY ("post_id") REFERENCES "public"."exchange_posts"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null;
END $$;--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "market_agent_hits" ADD CONSTRAINT "market_agent_hits_tender_id_market_tenders_id_fk" FOREIGN KEY ("tender_id") REFERENCES "public"."market_tenders"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null;
END $$;--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "market_agent_hits" ADD CONSTRAINT "market_agent_hits_intro_id_exchange_intros_id_fk" FOREIGN KEY ("intro_id") REFERENCES "public"."exchange_intros"("id") ON DELETE set null ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null;
END $$;--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "market_agents" ADD CONSTRAINT "market_agents_org_id_organizations_id_fk" FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null;
END $$;--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "market_agents" ADD CONSTRAINT "market_agents_partner_id_partners_id_fk" FOREIGN KEY ("partner_id") REFERENCES "public"."partners"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null;
END $$;--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "market_agents" ADD CONSTRAINT "market_agents_area_exchange_areas_slug_fk" FOREIGN KEY ("area") REFERENCES "public"."exchange_areas"("slug") ON DELETE set null ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null;
END $$;--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "market_agents" ADD CONSTRAINT "market_agents_api_key_id_api_keys_id_fk" FOREIGN KEY ("api_key_id") REFERENCES "public"."api_keys"("id") ON DELETE set null ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null;
END $$;--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "market_tenders" ADD CONSTRAINT "market_tenders_area_exchange_areas_slug_fk" FOREIGN KEY ("area") REFERENCES "public"."exchange_areas"("slug") ON DELETE set null ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null;
END $$;--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "market_agent_hits_post_idx" ON "market_agent_hits" USING btree ("agent_id","post_id");--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "market_agent_hits_tender_idx" ON "market_agent_hits" USING btree ("agent_id","tender_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "market_agent_hits_status_idx" ON "market_agent_hits" USING btree ("agent_id","status");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "market_agents_org_idx" ON "market_agents" USING btree ("org_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "market_agents_partner_idx" ON "market_agents" USING btree ("partner_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "market_agents_status_idx" ON "market_agents" USING btree ("status","kind");--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "market_tenders_ref_idx" ON "market_tenders" USING btree ("source","ref");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "market_tenders_status_idx" ON "market_tenders" USING btree ("status","country");