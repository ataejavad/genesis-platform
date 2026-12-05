CREATE TABLE "social_accounts" (
	"target" text PRIMARY KEY NOT NULL,
	"network" text NOT NULL,
	"token_enc" text NOT NULL,
	"subject" text NOT NULL,
	"name" text NOT NULL,
	"expires_at" timestamp with time zone,
	"connected_by" text,
	"connected_at" timestamp with time zone DEFAULT now() NOT NULL,
	"last_post_at" timestamp with time zone,
	"last_error" text,
	"last_error_at" timestamp with time zone,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "media_posts" ADD COLUMN "targets" jsonb DEFAULT '{}'::jsonb NOT NULL;