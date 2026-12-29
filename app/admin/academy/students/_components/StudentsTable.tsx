"use client";

import { useState } from "react";
import Link from "next/link";
import { Search, BadgeCheck } from "lucide-react";
import DeleteButton from "@/app/admin/_components/DeleteButton";
import { deleteEnrollmentAction } from "@/lib/actions/academy";
import { isValidStudentId } from "@/lib/content/academy-options";
import type { GradeSummary } from "@/lib/academy/grades";
import type { AcademyEnrollment } from "@/lib/db/academy";

// Length of a fully-formed CPCYYFDDLNNN id — used to decide when a partial
// search query has "enough" characters to judge as invalid rather than just
// incomplete.
const STUDENT_ID_LENGTH = 12;

function GradeCell({ grade }: { grade: GradeSummary | null }) {
  if (!grade) return <span className="text-brand-gray dark:text-white/60">—</span>;
  const tone =
    grade.score === null || grade.passed === false
      ? "text-status-warning"
      : grade.passed
        ? "text-status-good"
        : "text-brand-dark dark:text-white";
  return (
    <>
      <span className={`whitespace-nowrap font-semibold ${tone}`}>{grade.score === null ? "To grade" : `${grade.score}%`}</span>
      <span className="block text-xs text-brand-gray dark:text-white/60">{grade.label}</span>
    </>
  );
}

export default function StudentsTable({
  enrollments,
  rows,
  intakes,
  pendingTargetIds,
  readyIds,
  teachers,
  showTeachers,
  canDelete,
}: {
  enrollments: AcademyEnrollment[];
  // By enrollment id. Never pass whole courses here: they hold test answers.
  rows: Record<string, { course: string; progress: number; grade: GradeSummary | null }>;
  intakes: { id: string; name: string; course: string }[];
  pendingTargetIds: Set<string>;
  // Everything done, certificate not issued yet.
  readyIds: Set<string>;
  teachers: { id: string; name: string }[];
  // Teachers only see their own students, so the column would say nothing.
  showTeachers: boolean;
  canDelete: boolean;
}) {
  const [query, setQuery] = useState("");
  // "" = everyone, "none" = no teacher, otherwise a teacher's id.
  const [teacherFilter, setTeacherFilter] = useState("");
  // Same values, for intakes.
  const [intakeFilter, setIntakeFilter] = useState("");
  const intakeName = new Map(intakes.map((i) => [i.id, i.name]));
  const teacherName = new Map(teachers.map((t) => [t.id, t.name]));
  const nameOfTeacher = (e: AcademyEnrollment) => (e.teacherId ? teacherName.get(e.teacherId) : undefined);

  const q = query.trim().toUpperCase();
  const filtered = enrollments.filter(
    (e) =>
      e.studentId.toUpperCase().includes(q) &&
      (!intakeFilter || (intakeFilter === "none" ? !e.intakeId : e.intakeId === intakeFilter)) &&
      (!teacherFilter || (teacherFilter === "none" ? !nameOfTeacher(e) : e.teacherId === teacherFilter))
  );
  // One group per person: each course is its own enrollment, same studentId.
  const students = new Map<string, AcademyEnrollment[]>();
  for (const e of filtered) {
    const own = students.get(e.studentId);
    if (own) own.push(e);
    else students.set(e.studentId, [e]);
  }
  const showFormatHint = q.length >= STUDENT_ID_LENGTH && !isValidStudentId(q);

  return (
    <div>
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative w-full max-w-xs">
          <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-brand-gray dark:text-white/40" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by Student ID..."
            className="w-full rounded-full border border-black/10 dark:border-white/15 py-2 pl-9 pr-4 text-sm dark:bg-white/5 dark:text-white"
          />
        </div>
        {intakes.length > 0 && (
          <select
            aria-label="Filter by intake"
            value={intakeFilter}
            onChange={(e) => setIntakeFilter(e.target.value)}
            className="max-w-full rounded-full border border-black/10 px-4 py-2 text-sm dark:border-white/15 dark:bg-brand-dark-2 dark:text-white"
          >
            <option value="">All intakes</option>
            <option value="none">No intake</option>
            {intakes.map((i) => (
              <option key={i.id} value={i.id}>
                {i.name} · {i.course}
              </option>
            ))}
          </select>
        )}
        {showTeachers && (
          <select
            aria-label="Filter by teacher"
            value={teacherFilter}
            onChange={(e) => setTeacherFilter(e.target.value)}
            className="rounded-full border border-black/10 px-4 py-2 text-sm dark:border-white/15 dark:bg-brand-dark-2 dark:text-white"
          >
            <option value="">All teachers</option>
            <option value="none">No teacher yet</option>
            {teachers.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </select>
        )}
      </div>
      {showFormatHint && (
        <p className="mt-1 text-xs text-brand-red">Doesn&apos;t match the Student ID format: CPCYYFDDLNNN (e.g. CPC26J18M003)</p>
      )}

      <div className="mt-4 overflow-hidden rounded-2xl border border-black/5 dark:border-white/10 bg-white dark:bg-brand-dark-2">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-brand-dark-2/5 dark:bg-white/5 text-xs uppercase tracking-wide text-brand-gray dark:text-white/60">
              <tr>
                <th className="px-5 py-3">Student ID</th>
                <th className="px-5 py-3">Name</th>
                <th className="px-5 py-3">Course</th>
                {showTeachers && <th className="px-5 py-3">Teacher</th>}
                <th className="px-5 py-3">Progress</th>
                <th className="px-5 py-3">Grade</th>
                <th className="px-5 py-3">Certificate</th>
                <th className="px-5 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {[...students.values()].flatMap((own) => own.map((e, index) => {
                const row = rows[e.id];
                return (
                  <tr key={e.id} className="border-t border-black/5 dark:border-white/10">
                    {index === 0 && (
                      <>
                        <td rowSpan={own.length} className="px-5 py-3 align-top font-medium text-brand-dark dark:text-white">
                          {e.studentId}
                        </td>
                        <td rowSpan={own.length} className="px-5 py-3 align-top text-brand-gray dark:text-white/60">
                          {e.studentName}
                        </td>
                      </>
                    )}
                    <td className="px-5 py-3 text-brand-gray dark:text-white/60">
                      {row?.course}
                      {pendingTargetIds.has(e.id) && (
                        <span className="ml-2 rounded-full bg-status-warning/15 px-2 py-0.5 text-xs font-semibold text-status-warning">
                          Pending review
                        </span>
                      )}
                      {e.intakeId && <span className="block text-xs">{intakeName.get(e.intakeId)}</span>}
                    </td>
                    {showTeachers && (
                      <td className="px-5 py-3 text-brand-gray dark:text-white/60">
                        {nameOfTeacher(e) ?? <span className="text-status-warning">Not assigned</span>}
                      </td>
                    )}
                    <td className="px-5 py-3 text-brand-gray dark:text-white/60">{row?.progress ?? 0}%</td>
                    <td className="px-5 py-3">
                      <GradeCell grade={row?.grade ?? null} />
                    </td>
                    <td className="px-5 py-3">
                      {e.certificateIssued && <BadgeCheck size={16} className="text-brand-blue" />}
                      {readyIds.has(e.id) && (
                        <span className="whitespace-nowrap rounded-full bg-status-good/15 px-2 py-0.5 text-xs font-semibold text-status-good">
                          Ready to issue
                        </span>
                      )}
                    </td>
                    <td className="px-5 py-3">
                      <div className="flex justify-end gap-3">
                        <Link href={`/admin/academy/students/${e.id}`} className="text-brand-blue">
                          View
                        </Link>
                        {canDelete && (
                          <DeleteButton
                            action={deleteEnrollmentAction}
                            id={e.id}
                            confirmTitle="Remove this enrollment?"
                            confirmBody={`${e.studentName}'s enrollment in ${row?.course ?? "this course"} will be permanently removed.`}
                          />
                        )}
                      </div>
                    </td>
                  </tr>
                );
              }))}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={showTeachers ? 8 : 7} className="px-5 py-8 text-center text-brand-gray dark:text-white/60">
                    {enrollments.length === 0 ? (showTeachers ? "No students enrolled yet." : "No students assigned to you yet.") : "No students match."}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
