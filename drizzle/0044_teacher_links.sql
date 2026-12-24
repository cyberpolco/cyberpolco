CREATE TABLE "academy_teacher_links" (
	"teacher_id" text PRIMARY KEY NOT NULL,
	"code" text NOT NULL,
	"created_at" text NOT NULL,
	CONSTRAINT "academy_teacher_links_code_unique" UNIQUE("code")
);
--> statement-breakpoint
ALTER TABLE "academy_applications" ADD COLUMN "teacher_id" text;