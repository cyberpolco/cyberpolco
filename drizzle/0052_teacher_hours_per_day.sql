ALTER TABLE "academy_teacher_profiles" ADD COLUMN "available_hours" jsonb DEFAULT '{}'::jsonb NOT NULL;--> statement-breakpoint
-- Keeps what was saved while one time applied to every day.
UPDATE "academy_teacher_profiles" SET "available_hours" = (
  SELECT jsonb_object_agg(d, jsonb_build_object('from', "available_from", 'to', "available_to"))
  FROM jsonb_array_elements_text("available_days") AS t(d)
) WHERE jsonb_array_length("available_days") > 0;
