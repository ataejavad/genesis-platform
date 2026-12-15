ALTER TABLE "media_posts" ADD COLUMN "published_profile_ref" text;--> statement-breakpoint
-- Javad 2026-12-15: "post nothing for now, the content is not consistent yet; I'll tell you when". LinkedIn posting paused.
INSERT INTO "switches" ("id", "enabled", "note", "updated_by") VALUES ('media:linkedin', false, 'Javad 2026-12-15: post nothing until he says so', 'user:javad') ON CONFLICT ("id") DO UPDATE SET "enabled" = false, "note" = EXCLUDED."note", "updated_by" = EXCLUDED."updated_by", "updated_at" = now();
