CREATE TABLE IF NOT EXISTS "investor_interests" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"kind" text NOT NULL,
	"email" text,
	"name" text,
	"company" text,
	"message" text,
	"locale" text NOT NULL,
	"country" text NOT NULL,
	"status" text DEFAULT 'new' NOT NULL,
	"note" text,
	"who" text NOT NULL,
	"consent_text" text NOT NULL,
	"demo" boolean DEFAULT false NOT NULL,
	"due_at" timestamp with time zone NOT NULL,
	"answered_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "investor_interests_status_idx" ON "investor_interests" USING btree ("status","created_at");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "investor_interests_who_idx" ON "investor_interests" USING btree ("who","created_at");