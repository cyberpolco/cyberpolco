import { notFound } from "next/navigation";
import BackLink from "@/app/admin/_components/BackLink";
import CourseStepNav from "@/app/admin/academy/_components/CourseStepNav";
import LessonMaterialViewer from "@/app/admin/academy/_components/LessonMaterialViewer";
import LessonMediaList from "@/app/admin/academy/_components/LessonMediaList";
import { courseViewPath, requireCourseView } from "@/lib/academy/course-view";

export default async function LessonViewPage({ params }: { params: Promise<{ id: string; lessonId: string }> }) {
  const { id, lessonId } = await params;
  const course = await requireCourseView(id);
  const courseModule = course.modules.find((m) => m.lessons.some((l) => l.id === lessonId));
  const lesson = courseModule?.lessons.find((l) => l.id === lessonId);
  if (!courseModule || !lesson) notFound();

  return (
    // Wider on desktop when there's a document to read, like the learner's page.
    <div key={lesson.id} className={`mx-auto max-w-3xl ${lesson.materialUrl ? "lg:max-w-6xl" : ""}`}>
      <BackLink href={courseViewPath(course.slug)} label={course.en.title} />
      <p className="mt-4 text-xs font-semibold uppercase tracking-wide text-brand-blue">
        {courseModule.title} · Lesson {courseModule.lessons.indexOf(lesson) + 1} of {courseModule.lessons.length}
      </p>
      <h1 className="mt-1 text-2xl font-bold leading-snug text-brand-dark dark:text-white">{lesson.title}</h1>
      {lesson.description && (
        <p className="mt-3 max-w-3xl whitespace-pre-line leading-relaxed text-brand-gray dark:text-white/70">
          {lesson.description}
        </p>
      )}
      <LessonMediaList media={lesson.media} />

      {lesson.materialUrl && (
        <div className="mt-6 rounded-2xl border border-black/5 bg-white p-3 dark:border-white/10 dark:bg-brand-dark-2 sm:p-5">
          <LessonMaterialViewer materialUrl={lesson.materialUrl} materialFileName={lesson.materialFileName} />
        </div>
      )}
      <CourseStepNav course={course} currentId={lesson.id} />
    </div>
  );
}
