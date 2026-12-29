"use client";

import Link from "next/link";
import { BadgeCheck } from "lucide-react";
import { FilterBar, useListFilter } from "@/app/admin/_components/ListFilter";
import DeleteButton from "@/app/admin/_components/DeleteButton";
import { deleteEnrollmentAction } from "@/lib/actions/academy";
import type { GradeSummary } from "@/lib/academy/grades";
import type { AcademyEnrollment } from "@/lib/db/academy";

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
  loginIds,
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
  // What they log in with (cpcac…), by Student ID.
  loginIds: Record<string, string>;
  intakes: { id: string; name: string; course: string }[];
  pendingTargetIds: Set<string>;
  // Everything done, certificate not issued yet.
  readyIds: Set<string>;
  teachers: { id: string; name: string }[];
  // Teachers only see their own students, so the column would say nothing.
  showTeachers: boolean;
  canDelete: boolean;
}) {
  const intakeName = new Map(intakes.map((i) => [i.id, i.name]));
  const teacherName = new Map(teachers.map((t) => [t.id, t.name]));
  const nameOfTeacher = (e: AcademyEnrollment) => (e.teacherId ? teacherName.get(e.teacherId) : undefined);

  const items = enrollments.map((e) => ({
    id: e.id,
    text: [e.studentName, e.studentId, loginIds[e.studentId], e.email, e.phone].join(" "),
    tags: {
      course: rows[e.id]?.course ?? "",
      intake: e.intakeId ?? "none",
      teacher: nameOfTeacher(e) ? e.teacherId! : "none",
    },
  }));
  const courseTitles = [...new Set(enrollments.map((e) => rows[e.id]?.course ?? ""))].filter(Boolean).sort();
  const selects = [
    { key: "course", all: "All courses", options: courseTitles.map((c) => ({ value: c, label: c })) },
    {
      key: "intake",
      all: "All intakes",
      options: intakes.length
        ? [{ value: "none", label: "No intake" }, ...intakes.map((i) => ({ value: i.id, label: `${i.name} · ${i.course}` }))]
        : [],
    },
    {
      key: "teacher",
      all: "All teachers",
      options: showTeachers
        ? [{ value: "none", label: "No teacher yet" }, ...teachers.map((t) => ({ value: t.id, label: t.name }))]
        : [],
    },
  ];
  const filter = useListFilter(items, selects);
  const filtered = enrollments.filter((e) => filter.visible.has(e.id));
  // One group per person: each course is its own enrollment, same studentId.
  const students = new Map<string, AcademyEnrollment[]>();
  for (const e of filtered) {
    const own = students.get(e.studentId);
    if (own) own.push(e);
    else students.set(e.studentId, [e]);
  }

  return (
    <div>
      <FilterBar
        filter={filter}
        selects={selects}
        placeholder="Search by name, Student ID, login ID (cpcac...), email or phone"
        shown={filtered.length}
        total={enrollments.length}
      />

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
                          {loginIds[e.studentId] && (
                            <span className="block text-xs font-normal text-brand-gray dark:text-white/60">
                              {loginIds[e.studentId]}
                            </span>
                          )}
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
