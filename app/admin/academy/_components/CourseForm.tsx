"use client";

import { useRef, useState } from "react";
import { Plus, Trash2, FileText, UploadCloud } from "lucide-react";
import { upsertAcademyCourseAction } from "@/lib/actions/academy";
import SubmitButton from "@/app/admin/_components/SubmitButton";
import BlobFileField from "@/app/admin/_components/BlobFileField";
import { COURSE_ID_PREFIX_PATTERN } from "@/lib/content/academy-options";
import { formatUsdCents } from "@/lib/content/money";
import { LEARNING_MODE_LABELS, CLASSROOM_TIMETABLE_NOTE } from "@/lib/academy/pricing";
import { courseSlug, typedSlug } from "@/lib/academy/course-slug";
import LessonMediaEditor from "./LessonMediaEditor";
import QuizEditor from "./QuizEditor";
import { DEFAULT_PASS_MARK } from "@/lib/academy/standing";
import type { AcademyCourse, LearningMode, Lesson, Module } from "@/lib/db/academy";
import { fileHref } from "@/lib/files/href";
import { toDatetimeLocalValue, siteDay } from "@/lib/utils/date-format";

type LessonRow = {
  key: string;
  lesson?: Lesson;
  materialUrl: string;
  materialFileName: string;
};
type ModuleRow = { key: string; module?: Module; lessonRows: LessonRow[] };

// Field names match what upsertAcademyCourseAction reads.
const PRICE_FIELDS: { name: string; mode: LearningMode; cents: (c?: AcademyCourse) => number | null }[] = [
  { name: "selfPacedFeeUsd", mode: "self_paced", cents: (c) => c?.selfPacedFeeCents ?? null },
  { name: "classroomFeeUsd", mode: "classroom", cents: (c) => c?.classroomFeeCents ?? null },
];

export default function CourseForm({
  course,
  hasIntakes = false,
  isSuperAdmin,
}: {
  course?: AcademyCourse;
  /** Classroom learners then follow the intake's dates, not the ones here. */
  hasIntakes?: boolean;
  isSuperAdmin: boolean;
}) {
  const creationYY = siteDay().slice(2, 4);
  const moduleCounter = useRef(0);
  const lessonCounter = useRef(0);

  const [slug, setSlug] = useState(course?.slug ?? "");
  // A new course's slug follows the English title until someone edits it; a
  // saved one only changes when edited.
  const [slugEdited, setSlugEdited] = useState(Boolean(course?.slug));

  const [modules, setModules] = useState<ModuleRow[]>(() =>
    (course?.modules ?? []).map((m) => ({
      key: m.id,
      module: m,
      lessonRows: m.lessons.map((l) => ({
        key: l.id,
        lesson: l,
        materialUrl: l.materialUrl ?? "",
        materialFileName: l.materialFileName ?? "",
      })),
    }))
  );

  function addModule() {
    moduleCounter.current += 1;
    setModules((m) => [...m, { key: `new-module-${moduleCounter.current}`, lessonRows: [] }]);
  }

  function removeModule(key: string) {
    setModules((m) => m.filter((row) => row.key !== key));
  }

  function addLesson(moduleKey: string) {
    lessonCounter.current += 1;
    setModules((m) =>
      m.map((row) =>
        row.key === moduleKey
          ? {
              ...row,
              lessonRows: [
                ...row.lessonRows,
                { key: `new-lesson-${lessonCounter.current}`, materialUrl: "", materialFileName: "" },
              ],
            }
          : row
      )
    );
  }

  function removeLesson(moduleKey: string, lessonKey: string) {
    setModules((m) =>
      m.map((row) =>
        row.key === moduleKey
          ? { ...row, lessonRows: row.lessonRows.filter((l) => l.key !== lessonKey) }
          : row
      )
    );
  }

  function updateLessonMaterial(
    moduleKey: string,
    lessonKey: string,
    update: Partial<Pick<LessonRow, "materialUrl" | "materialFileName">>
  ) {
    setModules((m) =>
      m.map((row) =>
        row.key === moduleKey
          ? {
              ...row,
              lessonRows: row.lessonRows.map((l) => (l.key === lessonKey ? { ...l, ...update } : l)),
            }
          : row
      )
    );
  }

  return (
    <form action={upsertAcademyCourseAction} className="space-y-8">
      {course && <input type="hidden" name="id" value={course.id} />}
      {course && <input type="hidden" name="createdAt" value={course.createdAt} />}
      <input type="hidden" name="moduleCount" value={modules.length} />

      <label className="block max-w-xl">
        <span className="mb-1 block text-sm font-medium text-brand-dark dark:text-white">Slug</span>
        <input
          name="slug"
          value={slug}
          onChange={(e) => {
            setSlug(typedSlug(e.target.value));
            // Emptied: back to following the title.
            setSlugEdited(e.target.value !== "");
          }}
          className="w-full rounded-lg border border-black/10 dark:border-white/15 px-4 py-2.5 dark:bg-white/5 dark:text-white"
        />
        <span className="mt-1 block text-xs text-brand-gray dark:text-white/60">
          Filled in from the English title. Edit it to choose your own, or leave it blank to use the title. If another
          course already has it, a number is added.
        </span>
      </label>

      <div>
        <label className="mb-1 block text-sm font-medium text-brand-dark dark:text-white">Course ID</label>
        {course?.courseId ? (
          <span className="inline-block rounded-full bg-brand-blue/10 px-3 py-1 font-mono text-sm font-semibold text-brand-blue">
            {course.courseId}
          </span>
        ) : isSuperAdmin ? (
          <>
            <div className="flex items-center gap-2">
              <input
                name="courseIdPrefix"
                maxLength={4}
                required
                pattern={COURSE_ID_PREFIX_PATTERN.source}
                title="3 uppercase letters + a letter or digit, e.g. CYBR or CYB1"
                placeholder="CYBR"
                onInput={(e) => {
                  e.currentTarget.value = e.currentTarget.value.toUpperCase();
                }}
                className="w-32 rounded-lg border border-black/10 dark:border-white/15 px-4 py-2.5 uppercase dark:bg-white/5 dark:text-white"
              />
              <span className="text-sm text-brand-gray dark:text-white/60">+ {creationYY} (added automatically)</span>
            </div>
            <p className="mt-1 text-xs text-brand-gray dark:text-white/60">
              3 letters + a letter or digit — the creation year is appended automatically and can&apos;t be changed later.
            </p>
          </>
        ) : (
          <p className="text-sm text-brand-gray dark:text-white/60">Not yet assigned — a super admin needs to set it.</p>
        )}
      </div>

      <div>
        <p className="mb-1 block text-sm font-medium text-brand-dark dark:text-white">Pricing options (USD)</p>
        {isSuperAdmin ? (
          <>
            <div className="grid gap-4 sm:grid-cols-2">
              {PRICE_FIELDS.map(({ name, mode, cents }) => (
                <label key={name} className="block">
                  <span className="text-sm text-brand-dark dark:text-white">{LEARNING_MODE_LABELS[mode]}</span>
                  <div className="mt-1 flex items-center gap-2">
                    <span className="text-brand-gray dark:text-white/60">$</span>
                    <input
                      name={name}
                      type="number"
                      min={0}
                      step="0.01"
                      defaultValue={cents(course) != null ? (cents(course)! / 100).toFixed(2) : ""}
                      placeholder="0.00"
                      className="w-32 rounded-lg border border-black/10 dark:border-white/15 px-4 py-2.5 dark:bg-white/5 dark:text-white"
                    />
                  </div>
                  {mode === "classroom" && (
                    <span className="mt-1 block text-xs text-brand-gray dark:text-white/60">
                      {CLASSROOM_TIMETABLE_NOTE}
                    </span>
                  )}
                </label>
              ))}
            </div>
            <p className="mt-2 text-xs text-brand-gray dark:text-white/60">
              Leave an option blank to not offer it, or both blank for a free course. Students pick an option and
              pay before they can open lesson materials.
            </p>
          </>
        ) : (
          <ul className="space-y-1 text-sm text-brand-gray dark:text-white/60">
            {PRICE_FIELDS.map(({ name, mode, cents }) => (
              <li key={name}>
                {LEARNING_MODE_LABELS[mode]}: {cents(course) ? formatUsdCents(cents(course)!) : "Not offered"}
              </li>
            ))}
            <li className="text-xs">Only a super admin can change pricing.</li>
          </ul>
        )}
      </div>

      {isSuperAdmin && (
        <label className="flex items-start gap-3">
          <input
            type="checkbox"
            name="collectsLearnerProfile"
            defaultChecked={course?.collectsLearnerProfile}
            className="mt-1 h-4 w-4 shrink-0 accent-brand-blue"
          />
          <span>
            <span className="block text-sm font-medium text-brand-dark dark:text-white">
              Ask learner profile questions (English class)
            </span>
            <span className="block text-xs text-brand-gray dark:text-white/60">
              Level, goal, languages, class time, age group and guardian contact for minors, asked before joining.
            </span>
          </span>
        </label>
      )}

      <div className="grid gap-8 md:grid-cols-2">
        <fieldset className="space-y-4 rounded-2xl border border-black/5 dark:border-white/10 p-5">
          <legend className="px-1 text-sm font-semibold text-brand-blue">Français</legend>
          <div>
            <label className="mb-1 block text-sm font-medium text-brand-dark dark:text-white">Titre</label>
            <input
              name="title_fr"
              defaultValue={course?.fr.title}
              required
              className="w-full rounded-lg border border-black/10 dark:border-white/15 px-4 py-2.5 dark:bg-white/5 dark:text-white"
            />
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium text-brand-dark dark:text-white">Description</label>
            <textarea
              name="description_fr"
              defaultValue={course?.fr.description}
              rows={3}
              required
              className="w-full rounded-lg border border-black/10 dark:border-white/15 px-4 py-2.5 dark:bg-white/5 dark:text-white"
            />
          </div>
        </fieldset>

        <fieldset className="space-y-4 rounded-2xl border border-black/5 dark:border-white/10 p-5">
          <legend className="px-1 text-sm font-semibold text-brand-blue">English</legend>
          <div>
            <label className="mb-1 block text-sm font-medium text-brand-dark dark:text-white">Title</label>
            <input
              name="title_en"
              defaultValue={course?.en.title}
              onChange={(e) => {
                if (!slugEdited) setSlug(courseSlug(e.target.value));
              }}
              required
              className="w-full rounded-lg border border-black/10 dark:border-white/15 px-4 py-2.5 dark:bg-white/5 dark:text-white"
            />
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium text-brand-dark dark:text-white">Description</label>
            <textarea
              name="description_en"
              defaultValue={course?.en.description}
              rows={3}
              required
              className="w-full rounded-lg border border-black/10 dark:border-white/15 px-4 py-2.5 dark:bg-white/5 dark:text-white"
            />
          </div>
        </fieldset>
      </div>

      <div>
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-brand-blue">Modules</h2>
          <button
            type="button"
            onClick={addModule}
            className="flex items-center gap-1.5 text-sm font-semibold text-brand-blue"
          >
            <Plus size={16} /> Add module
          </button>
        </div>

        <div className="mt-4 space-y-6">
          {modules.map((row, i) => (
            <div key={row.key} className="rounded-2xl border border-black/5 dark:border-white/10 bg-white dark:bg-brand-dark-2 p-5">
              <input type="hidden" name={`module_${i}_id`} value={row.module?.id ?? ""} />
              <input type="hidden" name={`module_${i}_lessonCount`} value={row.lessonRows.length} />

              <div className="flex items-center gap-3">
                <input
                  name={`module_${i}_title`}
                  defaultValue={row.module?.title}
                  placeholder="Module title"
                  required
                  className="flex-1 rounded-lg border border-black/10 dark:border-white/15 px-4 py-2.5 font-medium dark:bg-white/5 dark:text-white"
                />
                <button
                  type="button"
                  onClick={() => removeModule(row.key)}
                  className="text-brand-red"
                  aria-label="Remove module"
                >
                  <Trash2 size={16} />
                </button>
              </div>

              <div className="mt-4 space-y-3 border-l-2 border-black/5 dark:border-white/10 pl-4">
                {row.lessonRows.map((lrow, j) => (
                  <div key={lrow.key} className="rounded-xl border border-black/5 dark:border-white/10 p-3">
                    <input
                      type="hidden"
                      name={`module_${i}_lesson_${j}_id`}
                      value={lrow.lesson?.id ?? ""}
                    />
                    <input
                      type="hidden"
                      name={`module_${i}_lesson_${j}_materialFileName`}
                      value={lrow.materialFileName}
                    />
                    <div className="flex items-center gap-2">
                      <input
                        name={`module_${i}_lesson_${j}_title`}
                        defaultValue={lrow.lesson?.title}
                        placeholder="Lesson title"
                        required
                        className="flex-1 rounded-lg border border-black/10 dark:border-white/15 px-3 py-2 text-sm dark:bg-white/5 dark:text-white"
                      />
                      <button
                        type="button"
                        onClick={() => removeLesson(row.key, lrow.key)}
                        className="text-brand-red"
                        aria-label="Remove lesson"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                    <textarea
                      name={`module_${i}_lesson_${j}_description`}
                      defaultValue={lrow.lesson?.description}
                      placeholder="Description"
                      rows={2}
                      className="mt-2 w-full rounded-lg border border-black/10 dark:border-white/15 px-3 py-2 text-sm dark:bg-white/5 dark:text-white"
                    />
                    <div className="mt-2 rounded-lg border border-brand-blue/30 dark:border-brand-blue/40 bg-brand-blue/5 dark:bg-brand-blue/10 p-2.5">
                      {lrow.materialFileName && (
                        <a
                          href={lrow.materialUrl ? fileHref(lrow.materialUrl) : undefined}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="mb-1 inline-flex items-center gap-1 text-xs text-brand-blue hover:underline"
                        >
                          <FileText size={12} /> Current: {lrow.materialFileName}
                        </a>
                      )}
                      <label className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-brand-blue">
                        <UploadCloud size={14} />
                        Upload material (PDF or PowerPoint)
                      </label>
                      <BlobFileField
                        kind="lesson-material"
                        name={`module_${i}_lesson_${j}_materialUrl`}
                        accept=".pdf,.ppt,.pptx,application/pdf,application/vnd.ms-powerpoint,application/vnd.openxmlformats-officedocument.presentationml.presentation"
                        value={lrow.materialUrl}
                        onChange={(url) => updateLessonMaterial(row.key, lrow.key, { materialUrl: url })}
                        onFileNameChange={(fileName) =>
                          updateLessonMaterial(row.key, lrow.key, { materialFileName: fileName })
                        }
                        className="mt-1 w-full text-xs text-brand-gray dark:text-white/60"
                      />
                    </div>
                    <LessonMediaEditor namePrefix={`module_${i}_lesson_${j}`} media={lrow.lesson?.media} />
                    <label className="mt-2 flex flex-wrap items-center gap-2 text-xs text-brand-gray dark:text-white/60">
                      Classroom availability (Kinshasa time)
                      <input
                        type="datetime-local"
                        name={`module_${i}_lesson_${j}_availableAt`}
                        defaultValue={toDatetimeLocalValue(lrow.lesson?.availableAt ?? null)}
                        className="rounded-lg border border-black/10 dark:border-white/15 px-2 py-1 text-xs dark:bg-white/5 dark:text-white"
                      />
                      <span>Blank = open now. Self-paced students always have every lesson unless set per student.</span>
                    </label>
                  </div>
                ))}
                <button
                  type="button"
                  onClick={() => addLesson(row.key)}
                  className="flex items-center gap-1 text-sm font-medium text-brand-blue"
                >
                  <Plus size={14} /> Add lesson
                </button>
              </div>

              <div className="mt-4">
                <QuizEditor namePrefix={`module_${i}_test`} label="Module Test" quiz={row.module?.test} choosesAttempts hasIntakes={hasIntakes} />
              </div>
            </div>
          ))}
          {modules.length === 0 && (
            <p className="rounded-xl border border-dashed border-black/15 dark:border-white/15 p-6 text-center text-sm text-brand-gray dark:text-white/60">
              No modules yet. Add one above.
            </p>
          )}
        </div>
      </div>

      <div>
        <h2 className="mb-4 text-sm font-semibold uppercase tracking-wide text-brand-blue">Final Exam</h2>
        <QuizEditor namePrefix="finalExam" label="Final Exam" quiz={course?.finalExam} hasIntakes={hasIntakes} />
      </div>

      <div>
        <h2 className="mb-4 text-sm font-semibold uppercase tracking-wide text-brand-blue">Certificate</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block">
            <span className="text-sm font-medium text-brand-dark dark:text-white">Pass mark (%)</span>
            <input
              name="passMark"
              type="number"
              min={1}
              max={100}
              step={1}
              defaultValue={course?.passMark ?? ""}
              placeholder={String(DEFAULT_PASS_MARK)}
              className="mt-1 block w-32 rounded-lg border border-black/10 dark:border-white/15 px-4 py-2.5 dark:bg-white/5 dark:text-white"
            />
            <span className="mt-1 block text-xs text-brand-gray dark:text-white/60">
              Blank = {DEFAULT_PASS_MARK}%. Module tests count 40% and the final exam 60%. Without tests, completing
              every lesson is enough.
            </span>
          </label>
          <label className="block">
            <span className="text-sm font-medium text-brand-dark dark:text-white">Course length (hours)</span>
            <input
              name="durationHours"
              type="number"
              min={1}
              max={2000}
              step={1}
              defaultValue={course?.durationHours ?? ""}
              className="mt-1 block w-32 rounded-lg border border-black/10 dark:border-white/15 px-4 py-2.5 dark:bg-white/5 dark:text-white"
            />
            <span className="mt-1 block text-xs text-brand-gray dark:text-white/60">
              Printed on the certificate. Blank = not printed.
            </span>
          </label>
        </div>
      </div>

      <SubmitButton pendingLabel={course ? "Saving..." : "Creating..."}>
        {course ? "Save changes" : "Create course"}
      </SubmitButton>
    </form>
  );
}
