CREATE TABLE "problems" (
	"id" text PRIMARY KEY NOT NULL,
	"key" text NOT NULL,
	"severity" text NOT NULL,
	"title" text NOT NULL,
	"details" text NOT NULL,
	"link" text NOT NULL,
	"count" integer DEFAULT 1 NOT NULL,
	"first_at" text NOT NULL,
	"last_at" text NOT NULL,
	"emailed_at" text,
	"resolved_at" text,
	"resolved_by" text
);
--> statement-breakpoint
CREATE UNIQUE INDEX "problems_open_key_idx" ON "problems" USING btree ("key") WHERE "problems"."resolved_at" is null;