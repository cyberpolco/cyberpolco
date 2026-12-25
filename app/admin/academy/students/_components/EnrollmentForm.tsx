"use client";

import { useState } from "react";
import { createEnrollmentAction } from "@/lib/actions/academy";
import SubmitButton from "@/app/admin/_components/SubmitButton";
import LinkedRecordSearch from "@/app/admin/_components/LinkedRecordSearch";
import type { AcademyCourse } from "@/lib/db/academy";
import { LEARNING_MODE_LABELS, offeredLearningModes } from "@/lib/academy/pricing";
import { formatUsdCents } from "@/lib/content/money";

type ExistingStudent = { studentId: string; studentName: string; email: string; phone: string };

export default function EnrollmentForm({
  courses,
  intakes,
  existingStudents,
  teachers,
  defaultStudentId,
}: {
  courses: AcademyCourse[];
  // Not the ones that ended.
  intakes: { id: string; courseId: string; label: string }[];
  existingStudents: ExistingStudent[];
  teachers: { id: string; name: string }[];
  // Preselects "Existing student" with this Student ID (from a student's page).
  defaultStudentId?: string;
}) {
  const [mode, setMode] = useState<"new" | "existing">(defaultStudentId ? "existing" : "new");
  const [courseId, setCourseId] = useState(courses[0]?.id ?? "");
  const offered = offeredLearningModes(courses.find((c) => c.id === courseId) ?? courses[0]);

  const courseIntakes = intakes.filter((i) => i.courseId === courseId);

  return (
    <form
      action={createEnrollmentAction}
      className="space-y-4 rounded-2xl border border-black/5 dark:border-white/10 bg-white dark:bg-brand-dark-2 p-6"
    >
      <div className="flex gap-2 rounded-full bg-black/5 dark:bg-white/10 p-1 text-sm font-medium">
        {(["new", "existing"] as const).map((m) => (
          <button
            key={m}
            type="button"
            onClick={() => setMode(m)}
            className={
              mode === m
                ? "flex-1 rounded-full bg-brand-blue py-1.5 text-white"
                : "flex-1 rounded-full py-1.5 text-brand-gray dark:text-white/60"
            }
          >
            {m === "new" ? "New student" : "Existing student"}
          </button>
        ))}
      </div>

      {mode === "new" ? (
        <>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-sm font-medium text-brand-dark dark:text-white">First name</label>
              <input
                name="firstName"
                required
                className="w-full rounded-lg border border-black/10 dark:border-white/15 px-4 py-2.5 dark:bg-white/5 dark:text-white"
              />
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium text-brand-dark dark:text-white">Last name</label>
              <input
                name="lastName"
                required
                className="w-full rounded-lg border border-black/10 dark:border-white/15 px-4 py-2.5 dark:bg-white/5 dark:text-white"
              />
            </div>
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium text-brand-dark dark:text-white">Email</label>
            <input
              type="email"
              name="email"
              required
              className="w-full rounded-lg border border-black/10 dark:border-white/15 px-4 py-2.5 dark:bg-white/5 dark:text-white"
            />
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium text-brand-dark dark:text-white">Phone</label>
            <input
              name="phone"
              required
              className="w-full rounded-lg border border-black/10 dark:border-white/15 px-4 py-2.5 dark:bg-white/5 dark:text-white"
            />
          </div>
        </>
      ) : (
        <div>
          <label className="mb-1 block text-sm font-medium text-brand-dark dark:text-white">Student</label>
          <LinkedRecordSearch
            name="existingStudentId"
            defaultValue={defaultStudentId}
            emptyLabel="Select a student"
            searchPlaceholder="Search students..."
            items={existingStudents.map((s) => ({
              id: s.studentId,
              primary: s.studentId,
              secondary: s.studentName,
              email: s.email,
            }))}
          />
          <p className="mt-1 text-xs text-brand-gray dark:text-white/60">
            Adds another course under this student&apos;s existing Student ID.
          </p>
        </div>
      )}

      <div>
        <label className="mb-1 block text-sm font-medium text-brand-dark dark:text-white">Course</label>
        <select
          name="courseId"
          required
          value={courseId}
          onChange={(e) => setCourseId(e.target.value)}
          className="w-full rounded-lg border border-black/10 dark:border-white/15 px-4 py-2.5 dark:bg-white/5 dark:text-white">
          {courses.map((c) => (
            <option key={c.id} value={c.id}>
              {c.en.title}
            </option>
          ))}
        </select>
      </div>

      {courseIntakes.length > 0 && (
        <div>
          <label htmlFor="enroll-intake" className="mb-1 block text-sm font-medium text-brand-dark dark:text-white">
            Intake
          </label>
          <select
            key={courseId}
            id="enroll-intake"
            name="intakeId"
            defaultValue=""
            className="w-full rounded-lg border border-black/10 dark:border-white/15 px-4 py-2.5 dark:bg-brand-dark-2 dark:text-white"
          >
            <option value="">No intake (self-paced, or decide later)</option>
            {courseIntakes.map((i) => (
              <option key={i.id} value={i.id}>
                {i.label}
              </option>
            ))}
          </select>
        </div>
      )}

      <div>
        <label htmlFor="enroll-teacher" className="mb-1 block text-sm font-medium text-brand-dark dark:text-white">
          Teacher
        </label>
        <select
          id="enroll-teacher"
          name="teacherId"
          defaultValue=""
          className="w-full rounded-lg border border-black/10 dark:border-white/15 px-4 py-2.5 dark:bg-brand-dark-2 dark:text-white"
        >
          <option value="">{mode === "new" ? "The intake's teacher, or assign later" : "The intake's teacher, or the one of their other courses"}</option>
          {teachers.map((t) => (
            <option key={t.id} value={t.id}>
              {t.name}
            </option>
          ))}
        </select>
      </div>

      {offered.length > 0 && (
        <div>
          <label className="mb-1 block text-sm font-medium text-brand-dark dark:text-white">Payment</label>
          {/* key: reset the choice when the course (and its prices) change. */}
          <select
            key={courseId}
            name="paidMode"
            defaultValue=""
            className="w-full rounded-lg border border-black/10 dark:border-white/15 px-4 py-2.5 dark:bg-white/5 dark:text-white"
          >
            <option value="">Not paid yet: the learner pays from their dashboard</option>
            {offered.map(({ mode: m, feeCents }) => (
              <option key={m} value={m}>
                Paid: {LEARNING_MODE_LABELS[m]} ({formatUsdCents(feeCents)})
              </option>
            ))}
          </select>
          <p className="mt-1 text-xs text-brand-gray dark:text-white/60">
            Marking it paid unlocks the course right away. Upload the receipt on the student&apos;s page.
          </p>
        </div>
      )}

      <SubmitButton pendingLabel="Enrolling...">Enroll student</SubmitButton>
    </form>
  );
}
