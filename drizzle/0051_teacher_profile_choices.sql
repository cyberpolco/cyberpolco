ALTER TABLE "academy_teacher_profiles" ALTER COLUMN "speciality" SET DEFAULT '';--> statement-breakpoint
ALTER TABLE "academy_teacher_profiles" ALTER COLUMN "availability" SET DEFAULT '';--> statement-breakpoint
ALTER TABLE "academy_teacher_profiles" ADD COLUMN "teaches" jsonb DEFAULT '[]'::jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "academy_teacher_profiles" ADD COLUMN "available_days" jsonb DEFAULT '[]'::jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "academy_teacher_profiles" ADD COLUMN "available_from" text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "academy_teacher_profiles" ADD COLUMN "available_to" text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "academy_teacher_profiles" ADD COLUMN "own_changes" jsonb DEFAULT '[]'::jsonb NOT NULL;