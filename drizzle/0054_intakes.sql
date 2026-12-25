CREATE TABLE "academy_intakes" (
	"id" text PRIMARY KEY NOT NULL,
	"course_id" text NOT NULL,
	"name_fr" text NOT NULL,
	"name_en" text NOT NULL,
	"start_date" text NOT NULL,
	"end_date" text NOT NULL,
	"registration_deadline" text NOT NULL,
	"max_places" integer,
	"teacher_id" text,
	"opening_dates" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"created_at" text NOT NULL,
	"created_by" text
);
--> statement-breakpoint
ALTER TABLE "academy_applications" ADD COLUMN "intake_ids" jsonb DEFAULT '{}'::jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "academy_enrollments" ADD COLUMN "intake_id" text;--> statement-breakpoint
CREATE INDEX "academy_intakes_course" ON "academy_intakes" USING btree ("course_id");