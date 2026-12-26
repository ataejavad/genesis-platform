CREATE TABLE "satisfaction_checks" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"org_id" uuid NOT NULL,
	"subscription_id" uuid NOT NULL,
	"asked_at" timestamp with time zone DEFAULT now() NOT NULL,
	"score" text,
	"note" text,
	"answered_at" timestamp with time zone
);
--> statement-breakpoint
ALTER TABLE "satisfaction_checks" ADD CONSTRAINT "satisfaction_checks_org_id_organizations_id_fk" FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "satisfaction_checks_sub_idx" ON "satisfaction_checks" USING btree ("subscription_id");