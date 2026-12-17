CREATE TABLE "academy_learner_profiles" (
	"student_id" text PRIMARY KEY NOT NULL,
	"answers" jsonb NOT NULL,
	"created_at" text NOT NULL,
	"updated_at" text NOT NULL
);
--> statement-breakpoint
ALTER TABLE "academy_courses" ADD COLUMN "collects_learner_profile" boolean DEFAULT false NOT NULL;