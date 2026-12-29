CREATE TABLE "issue_reports" (
	"id" text PRIMARY KEY NOT NULL,
	"reporter_type" text NOT NULL,
	"reporter_id" text NOT NULL,
	"subject_id" text,
	"subject_name" text DEFAULT '' NOT NULL,
	"category" text NOT NULL,
	"message" text NOT NULL,
	"status" text DEFAULT 'new' NOT NULL,
	"answer" text DEFAULT '' NOT NULL,
	"staff_note" text DEFAULT '' NOT NULL,
	"created_at" text NOT NULL,
	"updated_at" text NOT NULL,
	"resolved_at" text,
	"resolved_by" text
);
--> statement-breakpoint
CREATE INDEX "issue_reports_reporter" ON "issue_reports" USING btree ("reporter_type","reporter_id");--> statement-breakpoint
-- Resolved Get Help requests.
INSERT INTO "issue_reports" ("id", "reporter_type", "reporter_id", "subject_id", "subject_name", "category", "message", "status", "created_at", "updated_at", "resolved_at", "resolved_by")
SELECT h."id", 'client', h."client_id", h."site_id", h."site_name", 'connection', '', 'resolved', h."requested_at", h."resolved_at", h."resolved_at", h."resolved_by"
FROM "starlink_help_history" h
JOIN "starlink_clients" c ON c."id" = h."client_id";
--> statement-breakpoint
-- Get Help requests still open.
INSERT INTO "issue_reports" ("id", "reporter_type", "reporter_id", "subject_id", "subject_name", "category", "message", "status", "created_at", "updated_at")
SELECT gen_random_uuid()::text, 'client', c."id", site->>'id', coalesce(site->>'siteName', ''), 'connection', '', 'new', site->>'helpRequestedAt', site->>'helpRequestedAt'
FROM "starlink_clients" c, jsonb_array_elements(c."sites") site
WHERE site->>'helpRequestedAt' <> '';
