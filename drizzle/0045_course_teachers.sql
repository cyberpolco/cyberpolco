CREATE TABLE "academy_course_teachers" (
	"course_id" text NOT NULL,
	"teacher_id" text NOT NULL,
	CONSTRAINT "academy_course_teachers_course_id_teacher_id_pk" PRIMARY KEY("course_id","teacher_id")
);
