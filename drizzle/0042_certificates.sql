CREATE TABLE "academy_certificates" (
	"id" text PRIMARY KEY NOT NULL,
	"number" text NOT NULL,
	"enrollment_id" text NOT NULL,
	"student_id" text NOT NULL,
	"student_name" text NOT NULL,
	"course_title_fr" text NOT NULL,
	"course_title_en" text NOT NULL,
	"language" text NOT NULL,
	"score_percent" integer,
	"file_url" text NOT NULL,
	"issued_at" text NOT NULL,
	"issued_by" text NOT NULL,
	"revoked_at" text,
	"revoked_by" text,
	"revoke_reason" text,
	CONSTRAINT "academy_certificates_number_unique" UNIQUE("number")
);
--> statement-breakpoint
ALTER TABLE "academy_courses" ADD COLUMN "pass_mark" integer;--> statement-breakpoint
ALTER TABLE "academy_courses" ADD COLUMN "duration_hours" integer;--> statement-breakpoint
ALTER TABLE "academy_enrollments" ADD COLUMN "teacher_id" text;--> statement-breakpoint
ALTER TABLE "academy_quiz_submissions" ADD COLUMN "attempt" integer DEFAULT 1 NOT NULL;--> statement-breakpoint
ALTER TABLE "settings" ADD COLUMN "certificate_settings" jsonb;--> statement-breakpoint
CREATE UNIQUE INDEX "academy_certificates_one_valid" ON "academy_certificates" USING btree ("enrollment_id") WHERE "academy_certificates"."revoked_at" is null;--> statement-breakpoint
CREATE UNIQUE INDEX "academy_quiz_retake_once" ON "academy_quiz_submissions" USING btree ("enrollment_id","quiz_id") WHERE "academy_quiz_submissions"."attempt" = 2;