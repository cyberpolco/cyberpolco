CREATE TABLE "academy_teacher_profiles" (
	"teacher_id" text PRIMARY KEY NOT NULL,
	"speciality" text NOT NULL,
	"qualifications" text NOT NULL,
	"bio" text NOT NULL,
	"languages" jsonb NOT NULL,
	"availability" text NOT NULL,
	"share_phone" boolean NOT NULL,
	"updated_at" text NOT NULL
);
