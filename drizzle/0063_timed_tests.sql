CREATE TABLE "academy_quiz_attempts" (
	"id" text PRIMARY KEY NOT NULL,
	"enrollment_id" text NOT NULL,
	"quiz_id" text NOT NULL,
	"attempt" integer NOT NULL,
	"started_at" text NOT NULL,
	"expires_at" text NOT NULL,
	"answers" jsonb NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX "academy_quiz_attempt_once" ON "academy_quiz_attempts" USING btree ("enrollment_id","quiz_id","attempt");