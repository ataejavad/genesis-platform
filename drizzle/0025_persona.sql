CREATE TABLE "persona_facts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"org_id" uuid NOT NULL,
	"persona_id" uuid NOT NULL,
	"area" text NOT NULL,
	"kind" text NOT NULL,
	"title" text NOT NULL,
	"detail" text,
	"data" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"amount_eur" integer,
	"due_at" timestamp with time zone,
	"source" text NOT NULL,
	"basis" text DEFAULT 'contract' NOT NULL,
	"status" text DEFAULT 'active' NOT NULL,
	"supersedes" uuid,
	"reminded_at" timestamp with time zone,
	"created_by" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "persona_modules" (
	"org_id" uuid NOT NULL,
	"module" text NOT NULL,
	"state" text NOT NULL,
	"request_id" uuid,
	"subscription_id" uuid,
	"since" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "persona_modules_org_id_module_pk" PRIMARY KEY("org_id","module")
);
--> statement-breakpoint
CREATE TABLE "persona_people" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"org_id" uuid NOT NULL,
	"persona_id" uuid NOT NULL,
	"name" text NOT NULL,
	"role" text NOT NULL,
	"kind" text DEFAULT 'human' NOT NULL,
	"user_id" text,
	"manager_id" uuid,
	"is_manager" boolean DEFAULT false NOT NULL,
	"active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "persona_tasks" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"org_id" uuid NOT NULL,
	"persona_id" uuid NOT NULL,
	"module" text NOT NULL,
	"title" text NOT NULL,
	"why" text,
	"assignee_id" uuid,
	"status" text DEFAULT 'suggested' NOT NULL,
	"suggested_by" text NOT NULL,
	"decided_by" text,
	"decided_at" timestamp with time zone,
	"due_at" timestamp with time zone,
	"done_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "personas" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"org_id" uuid NOT NULL,
	"stage" text DEFAULT 'seed' NOT NULL,
	"seeded_from" text DEFAULT 'manual' NOT NULL,
	"summary" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"nace" text,
	"size_class" text,
	"version" integer DEFAULT 1 NOT NULL,
	"demo" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "persona_facts" ADD CONSTRAINT "persona_facts_org_id_organizations_id_fk" FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "persona_facts" ADD CONSTRAINT "persona_facts_persona_id_personas_id_fk" FOREIGN KEY ("persona_id") REFERENCES "public"."personas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "persona_modules" ADD CONSTRAINT "persona_modules_org_id_organizations_id_fk" FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "persona_modules" ADD CONSTRAINT "persona_modules_subscription_id_subscriptions_id_fk" FOREIGN KEY ("subscription_id") REFERENCES "public"."subscriptions"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "persona_people" ADD CONSTRAINT "persona_people_org_id_organizations_id_fk" FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "persona_people" ADD CONSTRAINT "persona_people_persona_id_personas_id_fk" FOREIGN KEY ("persona_id") REFERENCES "public"."personas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "persona_people" ADD CONSTRAINT "persona_people_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "persona_tasks" ADD CONSTRAINT "persona_tasks_org_id_organizations_id_fk" FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "persona_tasks" ADD CONSTRAINT "persona_tasks_persona_id_personas_id_fk" FOREIGN KEY ("persona_id") REFERENCES "public"."personas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "persona_tasks" ADD CONSTRAINT "persona_tasks_assignee_id_persona_people_id_fk" FOREIGN KEY ("assignee_id") REFERENCES "public"."persona_people"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "personas" ADD CONSTRAINT "personas_org_id_organizations_id_fk" FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "persona_facts_org_idx" ON "persona_facts" USING btree ("org_id","area","status");--> statement-breakpoint
CREATE INDEX "persona_facts_due_idx" ON "persona_facts" USING btree ("due_at");--> statement-breakpoint
CREATE INDEX "persona_people_org_idx" ON "persona_people" USING btree ("org_id");--> statement-breakpoint
CREATE INDEX "persona_tasks_org_idx" ON "persona_tasks" USING btree ("org_id","status");--> statement-breakpoint
CREATE UNIQUE INDEX "personas_org_idx" ON "personas" USING btree ("org_id");--> statement-breakpoint
-- every existing company gets its (empty) persona; the internal org is persona #0 (our own company)
INSERT INTO "personas" ("org_id", "stage", "seeded_from", "demo")
SELECT "id", CASE WHEN "kind" = 'internal' THEN 'active' ELSE 'seed' END, CASE WHEN "kind" = 'internal' THEN 'internal' ELSE 'manual' END, "demo"
FROM "organizations" WHERE "kind" IN ('customer', 'internal')
ON CONFLICT DO NOTHING;
