CREATE TABLE IF NOT EXISTS "industries" (
	"slug" text PRIMARY KEY NOT NULL,
	"icon" text DEFAULT '🏭' NOT NULL,
	"nace" text[] NOT NULL,
	"apqc" text[] DEFAULT '{}'::text[] NOT NULL,
	"name" jsonb NOT NULL,
	"keywords" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"status" text DEFAULT 'idea' NOT NULL,
	"sort" integer DEFAULT 100 NOT NULL,
	"created_by" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "industry_sites" (
	"industry" text NOT NULL,
	"country" text NOT NULL,
	"status" text DEFAULT 'planned' NOT NULL,
	"label" jsonb NOT NULL,
	"headline" jsonb NOT NULL,
	"facts" jsonb,
	"locales" text[] DEFAULT '{en-gb,de-de,it-it,fa-ir}'::text[] NOT NULL,
	"research_every_days" integer DEFAULT 30 NOT NULL,
	"next_research_at" timestamp with time zone,
	"last_research_at" timestamp with time zone,
	"last_error" text,
	"created_by" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "industry_sites_industry_country_pk" PRIMARY KEY("industry","country")
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "llm_cache" (
	"key" text PRIMARY KEY NOT NULL,
	"agent" text NOT NULL,
	"model" text NOT NULL,
	"text" text NOT NULL,
	"hits" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"expires_at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "site_research" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"industry" text NOT NULL,
	"country" text NOT NULL,
	"version" integer NOT NULL,
	"researched_at" text NOT NULL,
	"source" text NOT NULL,
	"body" jsonb NOT NULL,
	"by" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "taxonomy_nodes" (
	"scheme" text NOT NULL,
	"code" text NOT NULL,
	"parent" text,
	"level" integer NOT NULL,
	"name" jsonb NOT NULL,
	"version" text NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "taxonomy_nodes_scheme_code_pk" PRIMARY KEY("scheme","code")
);
--> statement-breakpoint
ALTER TABLE "approvals" ADD COLUMN IF NOT EXISTS "risk" text;--> statement-breakpoint
ALTER TABLE "approvals" ADD COLUMN IF NOT EXISTS "risk_reason" text;--> statement-breakpoint
ALTER TABLE "approvals" ADD COLUMN IF NOT EXISTS "spot_check" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "approvals" ADD COLUMN IF NOT EXISTS "checked_at" timestamp with time zone;--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "industry_sites" ADD CONSTRAINT "industry_sites_industry_industries_slug_fk" FOREIGN KEY ("industry") REFERENCES "public"."industries"("slug") ON DELETE no action ON UPDATE cascade;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "site_research_version_idx" ON "site_research" USING btree ("industry","country","version");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "taxonomy_parent_idx" ON "taxonomy_nodes" USING btree ("scheme","parent");--> statement-breakpoint
-- Industries and industry × country sites that lived in code until now (src/mock/site.ts, PLANNED_SITES): now rows.
INSERT INTO "industries" ("slug","icon","nace","apqc","name","keywords","status","sort","created_by") VALUES ('glass','🪟',ARRAY['C23.12','F43.34']::text[],ARRAY['3.0','6.0']::text[],'{"fa":"شیشه و پنجره","en":"Glass & windows","it":"Vetro e serramenti","de":"Glas & Fenster"}'::jsonb,'{"all":"glass|glas|window|fenster|vetr|finestr|شیشه|پنجره|serrament|glazing|glaser"}'::jsonb,'planned',10,'system:migration-0027') ON CONFLICT ("slug") DO NOTHING;--> statement-breakpoint
INSERT INTO "industry_sites" ("industry","country","status","label","headline","facts","created_by") VALUES ('glass','DE','planned','{"en":"Glass & windows","it":"Vetro e serramenti","de":"Glas & Fenster","fa":"شیشه و پنجره"}'::jsonb,'{"en":"Every quote out the same day.","it":"Ogni preventivo inviato in giornata.","de":"Jedes Angebot am selben Tag raus.","fa":"هر پیش‌فاکتور همان روز ارسال می‌شود."}'::jsonb,'{"overview":{"fa":"حدود ۹٬۴۰۰ شرکت کوچک و متوسط شیشه‌بری و پنجره‌سازی در آلمان. فشار اصلی: کمبود نیرو، قیمت‌دهی کند، و رقابت آنلاین.","en":"About 9,400 small and mid-sized glaziers and window makers in Germany. Main pressures: labour shortage, slow quoting and online competition."},"stats":{"companies":9400,"employees":"≈ 78k","marketSize":"€11.2bn","aiAdoption":"9%"},"pains":[{"fa":"قیمت‌دهی ۲ تا ۳ روز طول می‌کشد","en":"Quotes take 2–3 days"},{"fa":"۳۰٪ تماس‌ها بی‌پاسخ می‌مانند","en":"30% of calls go unanswered"},{"fa":"پیگیری پیشنهادهای قیمت دستی است","en":"Quote follow-up is manual"}],"law":{"fa":"GEG (بهره‌وری انرژی ساختمان)، فاکتور الکترونیک B2B از ۲۰۲۵، قانون AI اتحادیه اروپا","en":"GEG energy rules, B2B e-invoicing from 2025, EU AI Act"},"sources":{"stats":"Eurostat SBS · Destatis","law":"EUR-Lex · BMWK","updated":"2026-10-21","lawUpdated":"2026-10-02"}}'::jsonb,'system:migration-0027') ON CONFLICT ("industry","country") DO NOTHING;--> statement-breakpoint
INSERT INTO "industry_sites" ("industry","country","status","label","headline","facts","created_by") VALUES ('glass','IT','planned','{"fa":"شیشه و پنجره","en":"Glass & windows"}'::jsonb,'{"fa":"بازار پراکنده با شرکت‌های خانوادگی؛ مشوق‌های بازسازی (Ecobonus) تقاضا را بالا نگه داشته است.","en":"Fragmented, family-owned market; renovation incentives (Ecobonus) keep demand high."}'::jsonb,'{"overview":{"fa":"بازار پراکنده با شرکت‌های خانوادگی؛ مشوق‌های بازسازی (Ecobonus) تقاضا را بالا نگه داشته است.","en":"Fragmented, family-owned market; renovation incentives (Ecobonus) keep demand high."},"stats":{"companies":12100,"employees":"≈ 64k","marketSize":"€8.9bn","aiAdoption":"6%"},"pains":[{"fa":"اسناد مشوق‌های دولتی وقت‌گیر است","en":"Incentive paperwork eats time"},{"fa":"قیمت‌دهی کند","en":"Slow quoting"}],"law":{"fa":"فاکتور الکترونیک SDI (اجباری)، Ecobonus، GDPR","en":"SDI e-invoicing (mandatory), Ecobonus, GDPR"},"sources":{"stats":"Eurostat SBS · ISTAT","law":"Agenzia delle Entrate · ENEA","updated":"2026-10-20","lawUpdated":"2026-08-30"}}'::jsonb,'system:migration-0027') ON CONFLICT ("industry","country") DO NOTHING;--> statement-breakpoint
INSERT INTO "industries" ("slug","icon","nace","apqc","name","keywords","status","sort","created_by") VALUES ('installers','🔧',ARRAY['F43.21','F43.22','F43.24']::text[],ARRAY['6.0','9.0','11.0']::text[],'{"fa":"نصاب‌ها و تأسیساتی‌ها","en":"Installers","it":"Impiantisti e installatori","de":"Installateure"}'::jsonb,'{"all":"install|idraul|elettric|impiant|caldai|pompa di calore|plumb|heating|electrician|sanitär|heizung|elektro|klima|تأسیسات|لوله‌کش|برق‌کار|نصاب|climatizz|termoidraul|fotovolt|installat|installer|hvac|heat pump|elektroinstall|تاسیسات"}'::jsonb,'live',20,'system:migration-0027') ON CONFLICT ("slug") DO NOTHING;--> statement-breakpoint
INSERT INTO "industry_sites" ("industry","country","status","label","headline","facts","created_by") VALUES ('installers','IT','live','{"en":"Installers","it":"Impianti","de":"Installateure","fa":"تأسیسات"}'::jsonb,'{"en":"Less paperwork, more jobs on site.","it":"Meno pratiche, più cantieri.","de":"Weniger Papierkram, mehr Baustellen.","fa":"کاغذبازی کمتر، کار بیشتر سر پروژه."}'::jsonb,'{"overview":{"fa":"برق‌کارها، لوله‌کش‌ها و تکنسین‌های گرمایش و سرمایش ایتالیا: کار زیاد، کاغذبازی مشوق‌ها و کمبود نیرو.","en":"Italy''s electricians, plumbers, heating and cooling technicians: plenty of work, heavy incentive paperwork and staff shortages.","it":"Elettricisti, idraulici, termotecnici e frigoristi in Italia: tanto lavoro, molte pratiche per gli incentivi e poco personale."},"stats":{"companies":4968,"employees":"≈ 1.03m","marketSize":"€138bn","aiAdoption":"10%"},"pains":[{"fa":"کاغذبازی مشوق‌ها","en":"Incentive paperwork","it":"Pratiche per gli incentivi"},{"fa":"کمبود تکنسین","en":"Shortage of technicians","it":"Mancano tecnici"}],"law":{"fa":"بن بازسازی ۲۰۲۶، F-gas ۲۰۲۷، Conto Termico 3.0","en":"2026 home bonus, F-gas 2027, Conto Termico 3.0","it":"Bonus casa 2026, F-gas 2027, Conto Termico 3.0"},"sources":{"stats":"Eurostat sbs_sc_ovw 2024 (F43, firms with 20–249 staff)","law":"EU DG Clima · MASE · press","updated":"2026-10-23","lawUpdated":"2026-10-23"},"kpi":{"name":"Opt-in qualificati al mese dallo scadenzario","target":40,"northStar":"Check-up prenotati da questo hub"}}'::jsonb,'system:migration-0027') ON CONFLICT ("industry","country") DO NOTHING;--> statement-breakpoint
INSERT INTO "industry_sites" ("industry","country","status","label","headline","facts","created_by") VALUES ('installers','GB','planned','{"fa":"نصاب‌ها و تأسیساتی‌ها","en":"Installers","it":"Impiantisti e installatori","de":"Installateure"}'::jsonb,'{"fa":"نامزد بعدی ایجنت انتخاب بازار. تا محتوای اولیه آماده نشود منتشر نمی‌شود.","en":"Next candidate from market selection. Not published until seed content is ready."}'::jsonb,'{"overview":{"fa":"نامزد بعدی ایجنت انتخاب بازار. تا محتوای اولیه آماده نشود منتشر نمی‌شود.","en":"Next candidate from market selection. Not published until seed content is ready."},"stats":{"companies":31000,"employees":"≈ 150k","marketSize":"£14bn","aiAdoption":"7%"},"pains":[{"fa":"زمان‌بندی بازدیدها","en":"Visit scheduling"}],"law":{"fa":"UK GDPR، MTD برای VAT","en":"UK GDPR, MTD for VAT"},"sources":{"stats":"ONS","law":"GOV.UK · ICO","updated":"2026-10-15","lawUpdated":"2026-10-15"}}'::jsonb,'system:migration-0027') ON CONFLICT ("industry","country") DO NOTHING;--> statement-breakpoint
INSERT INTO "industries" ("slug","icon","nace","apqc","name","keywords","status","sort","created_by") VALUES ('metal','⚙️',ARRAY['C25.11','C25.12','C25.53']::text[],ARRAY['3.0','11.0']::text[],'{"fa":"ساخت قطعات و سازه‌های فلزی","en":"Metal fabrication","it":"Carpenteria metallica e lavorazioni meccaniche","de":"Metallbau und Metallbearbeitung"}'::jsonb,'{"all":"metal|metall|carpenter|acciaio|steel|stahl|schwei|sald|lamier|cnc|فلز|فولاد|جوش|carpenteri|saldat|officin|torneri|fresatur|welding|sheet metal|machining|stahlbau|blech|schweiß|zerspan|جوشکاری"}'::jsonb,'live',30,'system:migration-0027') ON CONFLICT ("slug") DO NOTHING;--> statement-breakpoint
INSERT INTO "industry_sites" ("industry","country","status","label","headline","facts","created_by") VALUES ('metal','IT','live','{"en":"Metalwork","it":"Metalmeccanica","de":"Metallbau","fa":"فلزکاری"}'::jsonb,'{"en":"Quotes in hours, documents always ready.","it":"Preventivi in ore, documenti sempre pronti.","de":"Angebote in Stunden, Unterlagen immer bereit.","fa":"پیش‌فاکتور در چند ساعت، مدارک همیشه آماده."}'::jsonb,'{"overview":{"fa":"کارگاه‌های فلزکاری ایتالیا: تخصص بالا، قیمت‌دهی دستی از روی نقشه، و قوانین تازه CBAM و CPR.","en":"Italy''s metal workshops: deep specialisation, manual quoting from drawings, and new CBAM and CPR rules.","it":"Le officine metalmeccaniche italiane: grande specializzazione, preventivi a mano dai disegni e nuove regole CBAM e CPR."},"stats":{"companies":5997,"employees":"≈ 617k","marketSize":"€114bn","aiAdoption":"15%"},"pains":[{"fa":"قیمت‌دهی دستی از روی نقشه","en":"Manual quoting from drawings","it":"Preventivi a mano dai disegni"},{"fa":"نوسان قیمت فولاد","en":"Volatile steel prices","it":"Prezzi dell''acciaio instabili"}],"law":{"fa":"CBAM، CPR 2024/3110، مقررات ماشین‌آلات ۲۰۲۷، iperammortamento","en":"CBAM, CPR 2024/3110, Machinery Regulation 2027, iperammortamento","it":"CBAM, CPR 2024/3110, Regolamento Macchine 2027, iperammortamento"},"sources":{"stats":"Eurostat sbs_sc_ovw 2024 (C25, firms with 20–249 staff)","law":"EUR-Lex · MIMIT · press","updated":"2026-10-23","lawUpdated":"2026-10-23"},"kpi":{"name":"Check metallo completati con opt-in al mese","target":30,"northStar":"Check-up prenotati da questo hub"}}'::jsonb,'system:migration-0027') ON CONFLICT ("industry","country") DO NOTHING;
