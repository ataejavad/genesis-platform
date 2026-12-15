ALTER TABLE "orders" ADD COLUMN "price_eur" integer;--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "days" integer;--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "scope" text;--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "partner_id" uuid;--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "room_id" uuid;--> statement-breakpoint
ALTER TABLE "room_members" ADD COLUMN "lang" text;--> statement-breakpoint
ALTER TABLE "room_messages" ADD COLUMN "lang" text;--> statement-breakpoint
ALTER TABLE "room_messages" ADD COLUMN "translations" jsonb DEFAULT '{}'::jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "room_offers" ADD COLUMN "order_id" uuid;