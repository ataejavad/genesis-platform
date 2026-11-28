CREATE TABLE "social_stats" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"week" text NOT NULL,
	"account" text NOT NULL,
	"impressions" integer DEFAULT 0 NOT NULL,
	"followers" integer DEFAULT 0 NOT NULL,
	"reactions" integer DEFAULT 0 NOT NULL,
	"comments" integer DEFAULT 0 NOT NULL,
	"clicks" integer DEFAULT 0 NOT NULL,
	"posts" integer DEFAULT 0 NOT NULL,
	"recorded_by" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "media_posts" ADD COLUMN "body_personal" text;--> statement-breakpoint
CREATE UNIQUE INDEX "social_stats_week_idx" ON "social_stats" USING btree ("week","account");--> statement-breakpoint
-- first week of the company page (read from LinkedIn analytics 2026-11-28): 4 posts, 75 impressions, 0 reactions, 0 clicks, 0 followers
INSERT INTO "social_stats" ("week", "account", "impressions", "followers", "reactions", "comments", "clicks", "posts", "recorded_by") VALUES ('2026-11-23', 'linkedin-page', 75, 0, 0, 0, 0, 4, 'system:claude') ON CONFLICT DO NOTHING;
