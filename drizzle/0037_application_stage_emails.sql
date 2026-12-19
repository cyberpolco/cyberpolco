ALTER TABLE "applications" ADD COLUMN "locale" text DEFAULT 'fr' NOT NULL;--> statement-breakpoint
ALTER TABLE "applications" ADD COLUMN "stage_details" jsonb;