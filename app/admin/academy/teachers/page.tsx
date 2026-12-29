import { cardGrid } from "@/app/admin/_components/card-layout";
import { requireRole } from "@/lib/auth/rbac";
import { getAcademyCourses, getAcademyEnrollments } from "@/lib/db/academy";
import { getCourseTeachers } from "@/lib/db/course-teachers";
import { getTeacherProfiles } from "@/lib/db/teacher-profiles";
import { EMPTY_TEACHER_PROFILE } from "@/lib/academy/teacher-profile";
import TeacherAbout from "@/app/admin/academy/_components/TeacherAbout";
import { getUsers } from "@/lib/db/users";
import BackLink from "@/app/admin/_components/BackLink";
import ListFilter, { FilterItem } from "@/app/admin/_components/ListFilter";
import TeacherCoursesForm from "./TeacherCoursesForm";
import TeacherDetailsForm from "./TeacherDetailsForm";

export default async function AcademyTeachersPage() {
  await requireRole(["super_admin"]);
  const [users, courses, courseTeachers, enrollments, profiles] = await Promise.all([
    getUsers(),
    getAcademyCourses(),
    getCourseTeachers(),
    getAcademyEnrollments(),
    getTeacherProfiles(),
  ]);
  const teachers = users.filter((u) => u.role === "teacher");
  const courseOptions = courses
    .map((c) => ({ id: c.id, title: c.en.title }))
    .sort((a, b) => a.title.localeCompare(b.title));
  const unassigned = new Set(enrollments.filter((e) => !e.teacherId).map((e) => e.studentId)).size;

  return (
    <div>
      <BackLink href="/admin/academy" label="Back to Academy" />
      <h1 className="mt-4 text-2xl font-bold text-brand-dark dark:text-white">Teachers</h1>
      <p className="mt-1 text-brand-gray dark:text-white/60">
        A teacher can only open the courses ticked here, and only see the students assigned to them. Their changes to a
        course still wait for your approval.
      </p>
      {unassigned > 0 && (
        <p className="mt-4 rounded-xl bg-status-warning/15 p-4 text-sm text-brand-dark dark:text-white">
          {unassigned} {unassigned === 1 ? "student has" : "students have"} a course without a teacher, so no teacher
          sees them there. Assign one from Students, using the &quot;No teacher yet&quot; filter.
        </p>
      )}

      <div className="mt-6">
        <ListFilter
          placeholder="Search by name, email, phone or qualifications"
          items={teachers.map((t) => ({
            id: t.id,
            text: [t.name, t.email, t.phone, profiles.get(t.id)?.qualifications].join(" "),
            tags: { course: courseTeachers.filter((ct) => ct.teacherId === t.id).map((ct) => ct.courseId) },
          }))}
          selects={[
            { key: "course", all: "All courses", options: courseOptions.map((c) => ({ value: c.id, label: c.title })) },
          ]}
        >
          <div className={cardGrid}>
            {teachers.map((t) => {
              const profile = profiles.get(t.id) ?? EMPTY_TEACHER_PROFILE;
              const students = new Set(enrollments.filter((e) => e.teacherId === t.id).map((e) => e.studentId)).size;
              return (
                <FilterItem
                  as="section"
                  id={t.id}
                  key={t.id}
                  className="rounded-2xl border border-black/5 bg-white p-6 dark:border-white/10 dark:bg-brand-dark-2"
                >
                  <h2 className="font-semibold text-brand-dark dark:text-white">{t.name || t.email}</h2>
                  <p className="text-sm text-brand-gray dark:text-white/60">
                    {t.name ? `${t.email} · ` : ""}
                    {students} {students === 1 ? "student" : "students"}
                  </p>
                  <TeacherAbout profile={profile} courses={courses} phone={t.phone} locale="en" />
                  <TeacherDetailsForm
                    teacherId={t.id}
                    details={{ name: t.name, phone: t.phone, qualifications: profile.qualifications }}
                  />
                  <TeacherCoursesForm
                    teacherId={t.id}
                    courses={courseOptions}
                    taught={courseTeachers.filter((ct) => ct.teacherId === t.id).map((ct) => ct.courseId)}
                  />
                </FilterItem>
              );
            })}
            {teachers.length === 0 && (
              <p className="text-sm text-brand-gray dark:text-white/60">
                No teachers yet. Give someone the Teacher role in Users first.
              </p>
            )}
          </div>
        </ListFilter>
      </div>
    </div>
  );
}
