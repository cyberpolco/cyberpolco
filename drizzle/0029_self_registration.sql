CREATE TABLE "academy_applications" (
	"id" text PRIMARY KEY NOT NULL,
	"token" text NOT NULL,
	"status" text NOT NULL,
	"first_name" text NOT NULL,
	"last_name" text NOT NULL,
	"email" text NOT NULL,
	"phone" text NOT NULL,
	"locale" text NOT NULL,
	"course_ids" jsonb NOT NULL,
	"answers" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"fee_cents" integer NOT NULL,
	"student_id" text,
	"user_id" text,
	"created_at" text NOT NULL,
	"updated_at" text NOT NULL,
	"reviewed_by" text,
	"reviewed_at" text,
	"review_note" text,
	CONSTRAINT "academy_applications_token_unique" UNIQUE("token")
);
--> statement-breakpoint
CREATE TABLE "login_id_counters" (
	"kind" text NOT NULL,
	"year" integer NOT NULL,
	"last" integer NOT NULL,
	CONSTRAINT "login_id_counters_kind_year_pk" PRIMARY KEY("kind","year")
);
--> statement-breakpoint
CREATE TABLE "password_reset_tokens" (
	"token_hash" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"expires_at" text NOT NULL,
	"used_at" text,
	"created_at" text NOT NULL
);
--> statement-breakpoint
ALTER TABLE "settings" ADD COLUMN "academy_registration_fee_cents" integer;