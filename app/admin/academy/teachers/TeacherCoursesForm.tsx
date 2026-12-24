"use client";

import { useActionState } from "react";
import SubmitButton from "@/app/admin/_components/SubmitButton";
import { setTeacherCoursesAction } from "@/lib/actions/course-teachers";

export default function TeacherCoursesForm({
  teacherId,
  courses,
  taught,
}: {
  teacherId: string;
  courses: { id: string; title: string }[];
  taught: string[];
}) {
  const [state, action] = useActionState(setTeacherCoursesAction, null);
  return (
    <form action={action} className="mt-4">
      <input type="hidden" name="teacherId" value={teacherId} />
      {/* key: shows the saved choice once the page refreshes */}
      <fieldset key={[...taught].sort().join()} className="grid gap-2 sm:grid-cols-2">
        <legend className="mb-2 text-sm font-medium text-brand-dark dark:text-white">Courses they teach</legend>
        {courses.map((c) => (
          <label key={c.id} className="flex items-start gap-2 text-sm text-brand-dark dark:text-white">
            <input type="checkbox" name="courseIds" value={c.id} defaultChecked={taught.includes(c.id)} className="mt-1" />
            {c.title}
          </label>
        ))}
        {courses.length === 0 && <p className="text-sm text-brand-gray dark:text-white/60">No courses yet.</p>}
      </fieldset>
      <div className="mt-4 flex items-center gap-3">
        <SubmitButton variant="subtle" pendingLabel="Saving...">
          Save courses
        </SubmitButton>
        {state && (
          <p role="status" className={`text-sm ${state.ok ? "text-status-good" : "text-status-critical"}`}>
            {state.message}
          </p>
        )}
      </div>
    </form>
  );
}
