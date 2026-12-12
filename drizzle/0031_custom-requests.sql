CREATE TABLE "custom_requests" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"lead_id" uuid,
	"org_id" uuid,
	"email" text,
	"company" text,
	"locale" text NOT NULL,
	"country" text NOT NULL,
	"industry" text NOT NULL,
	"industry_text" text,
	"area" text NOT NULL,
	"outcome" text NOT NULL,
	"size" text NOT NULL,
	"timing" text NOT NULL,
	"problem" text NOT NULL,
	"match_slug" text,
	"verdict" text NOT NULL,
	"flags" text[] DEFAULT '{}'::text[] NOT NULL,
	"pattern" text NOT NULL,
	"status" text DEFAULT 'new' NOT NULL,
	"diagnosis_eur" integer,
	"reply" text,
	"who" text NOT NULL,
	"consent_text" text NOT NULL,
	"due_at" timestamp with time zone NOT NULL,
	"answered_at" timestamp with time zone,
	"productized_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "custom_requests" ADD CONSTRAINT "custom_requests_lead_id_leads_id_fk" FOREIGN KEY ("lead_id") REFERENCES "public"."leads"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "custom_requests" ADD CONSTRAINT "custom_requests_org_id_organizations_id_fk" FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "custom_requests_status_idx" ON "custom_requests" USING btree ("status","created_at");--> statement-breakpoint
CREATE INDEX "custom_requests_pattern_idx" ON "custom_requests" USING btree ("pattern");--> statement-breakpoint
CREATE INDEX "custom_requests_who_idx" ON "custom_requests" USING btree ("who","created_at");