ALTER TABLE "inquiries" ADD COLUMN "topic" text DEFAULT 'general' NOT NULL;--> statement-breakpoint
-- Messages sent before the form asked: only those naming the Academy count as Academy.
UPDATE "inquiries" SET "topic" = 'academy' WHERE ("subject" || ' ' || "message") ~* '(academy|acad[eéÉ]mie|frenglify)';
