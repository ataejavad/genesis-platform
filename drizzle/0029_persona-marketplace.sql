CREATE TABLE "marketplace_listings" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"slug" text NOT NULL,
	"org_id" uuid,
	"name" text NOT NULL,
	"country" text NOT NULL,
	"industry" text,
	"region" text,
	"offers" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"needs" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"locale" text NOT NULL,
	"website" text,
	"contact_email" text,
	"status" text DEFAULT 'pending' NOT NULL,
	"source" text DEFAULT 'self' NOT NULL,
	"consent_text" text,
	"consent_at" timestamp with time zone,
	"decided_at" timestamp with time zone,
	"decided_by" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "marketplace_listings_slug_unique" UNIQUE("slug")
);
--> statement-breakpoint
CREATE TABLE "marketplace_requests" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"listing_id" uuid NOT NULL,
	"org_id" uuid,
	"need" text NOT NULL,
	"from_company" text,
	"from_email" text NOT NULL,
	"country" text,
	"locale" text NOT NULL,
	"via" text NOT NULL,
	"who" text NOT NULL,
	"consent_text" text NOT NULL,
	"status" text DEFAULT 'new' NOT NULL,
	"forwarded_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "marketplace_listings" ADD CONSTRAINT "marketplace_listings_org_id_organizations_id_fk" FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "marketplace_requests" ADD CONSTRAINT "marketplace_requests_listing_id_marketplace_listings_id_fk" FOREIGN KEY ("listing_id") REFERENCES "public"."marketplace_listings"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "marketplace_requests" ADD CONSTRAINT "marketplace_requests_org_id_organizations_id_fk" FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "marketplace_listings_status_idx" ON "marketplace_listings" USING btree ("status","country");--> statement-breakpoint
CREATE INDEX "marketplace_requests_status_idx" ON "marketplace_requests" USING btree ("status","created_at");--> statement-breakpoint
CREATE INDEX "marketplace_requests_who_idx" ON "marketplace_requests" USING btree ("who","created_at");--> statement-breakpoint
-- Our own company is the first real listing (persona #0, source internal). Other companies list themselves (opt-in).
INSERT INTO "marketplace_listings" ("slug", "name", "country", "locale", "status", "source", "decided_at", "decided_by", "offers", "needs") VALUES (
	'legend-partner', 'Legend Partner', 'IT', 'en-gb', 'live', 'internal', now(), 'migration',
	'[{"en":"Missed calls answered and quotes followed up for trade businesses","it":"Chiamate perse richiamate e preventivi seguiti per le imprese artigiane","de":"Verpasste Anrufe beantwortet und Angebote nachgefasst für Handwerksbetriebe","fa":"پاسخ به تماس‌های بی‌پاسخ و پیگیری پیش‌فاکتورها برای کسب‌وکارهای فنی"},{"en":"Paperwork and deadlines handled: incentives, compliance documents, tenders","it":"Pratiche e scadenze gestite: incentivi, documenti di conformità, gare","de":"Papierkram und Fristen erledigt: Förderungen, Nachweise, Ausschreibungen","fa":"کارهای اداری و مهلت‌ها: مشوق‌ها، مدارک انطباق، مناقصه‌ها"},{"en":"Industry hubs: deadlines, incentives and tenders for your trade in one place","it":"Hub di settore: scadenze, incentivi e gare del tuo settore in un unico posto","de":"Branchen-Hubs: Fristen, Förderungen und Ausschreibungen Ihrer Branche an einem Ort","fa":"هاب صنعت: مهلت‌ها، مشوق‌ها و مناقصه‌های صنعت شما در یک جا"}]'::jsonb,
	'[{"en":"Installation and service partners for trade work","it":"Partner per installazione e assistenza","de":"Partner für Installation und Service","fa":"شریک برای نصب و خدمات فنی"},{"en":"Software and AI providers for small businesses","it":"Fornitori di software e AI per piccole imprese","de":"Software- und KI-Anbieter für kleine Unternehmen","fa":"تأمین‌کننده‌های نرم‌افزار و هوش مصنوعی برای کسب‌وکارهای کوچک"}]'::jsonb
) ON CONFLICT ("slug") DO NOTHING;
