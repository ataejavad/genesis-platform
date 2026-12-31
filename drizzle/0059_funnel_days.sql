CREATE TABLE "funnel_days" (
	"day" text NOT NULL,
	"step" text NOT NULL,
	"n" integer DEFAULT 0 NOT NULL,
	CONSTRAINT "funnel_days_day_step_pk" PRIMARY KEY("day","step")
);
