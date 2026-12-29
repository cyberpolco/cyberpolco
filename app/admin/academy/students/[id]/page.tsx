import Link from "next/link";
import { notFound } from "next/navigation";
import { markEnrollmentPaidAction } from "@/lib/actions/academy";
import SubmitButton from "@/app/admin/_components/SubmitButton";
import { getAcademyEnrollmentById, getQuizSubmissionsForEnrollment } from "@/lib/db/academy";
import { getCourseForEnrollment } from "@/lib/academy/enrollment-course";
import { getStartedQuizIds } from "@/lib/db/quiz-attempts";
import { handInExpired } from "@/lib/academy/hand-in";
import { getIntakes } from "@/lib/db/intakes";
import { formatShortDate } from "@/lib/starlink/billing";
import { getRegistrationLocale } from "@/lib/db/academy-applications";
import { getCertificatesForEnrollment } from "@/lib/db/certificates";
import { getSettings } from "@/lib/db/settings";
import { courseStanding } from "@/lib/academy/standing";
import { getReceiptsForReference } from "@/lib/db/receipts";
import { progressPercent } from "@/lib/academy/progress";
import { getLearnerProfile } from "@/lib/db/learner-profiles";
import { describeAnswers } from "@/lib/academy/registration-questions";
import AnswersList from "@/app/admin/academy/_components/AnswersList";
import { getUsers } from "@/lib/db/users";
import { canOpenCourse, canOpenStudent } from "@/lib/academy/teacher-access";
import { requireRole } from "@/lib/auth/rbac";
import BackLink from "@/app/admin/_components/BackLink";
import ResetLinkedPasswordButton from "@/app/admin/_components/ResetLinkedPasswordButton";
import ReceiptsList from "@/app/admin/_components/ReceiptsList";
import ReceiptUploadForm from "@/app/admin/_components/ReceiptUploadForm";
import { TeacherForm } from "@/app/admin/academy/_components/CertificateForms";
import { possibleTeachers, teacherFor } from "@/lib/certificates/teacher";
import CertificatePanel from "./CertificatePanel";
import GradesPanel from "./GradesPanel";
import StudentLessonList from "./StudentLessonList";
import IntakeSelect from "./IntakeSelect";
import LessonAvailabilityForm, { type AvailabilityRow } from "./LessonAvailabilityForm";
import { lessonAvailability } from "@/lib/academy/availability";
import { formatDateTime } from "@/lib/utils/date-format";
import { courseHasFee, LEARNING_MODE_LABELS, offeredLearningModes } from "@/lib/academy/pricing";
import { formatUsdCents } from "@/lib/content/money";

export default async function StudentDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const session = await requireRole(["super_admin", "teacher"]);

  const { id } = await params;
  const enrollment = await getAcademyEnrollmentById(id);
  if (!enrollment || !canOpenStudent(session, enrollment)) notFound();

  const course = await getCourseForEnrollment(enrollment);
  const percent = progressPercent(enrollment, course);

  // Teachers see the profile only from a course that asks for it, and only
  // the answers they need to teach; a super_admin sees everything.
  const isSuperAdmin = session.role === "super_admin";
  // Not for teachers: receipts show the full amount paid, not their share.
  const receipts = isSuperAdmin ? await getReceiptsForReference("academy_fee", enrollment.id) : null;
  const profile =
    isSuperAdmin || course?.collectsLearnerProfile ? await getLearnerProfile(enrollment.studentId) : undefined;
  const profileAnswers = describeAnswers(profile ?? {}, "en", isSuperAdmin ? "super_admin" : "teacher");

  // "Default" for this student: self-paced = every lesson open, otherwise
  // the class schedule — see lib/academy/availability.ts.
  const now = new Date();
  const isSelfPaced = enrollment.learningMode === "self_paced";
  const availabilityModules = (course?.modules ?? []).map((m) => ({
    id: m.id,
    title: m.title,
    rows: m.lessons.map((l): AvailabilityRow => {
      const defaultLabel = isSelfPaced
        ? "open (self-paced)"
        : l.availableAt && new Date(l.availableAt) > now
          ? `class schedule, opens ${formatDateTime(l.availableAt)}`
          : "open (class schedule)";
      const hasOverride = Object.hasOwn(enrollment.lessonAvailability, l.id);
      const override = enrollment.lessonAvailability[l.id] ?? null;
      const current = lessonAvailability(enrollment, l, now);
      return {
        lessonId: l.id,
        title: l.title,
        defaultLabel,
        initialMode: !hasOverride ? "default" : override === null ? "locked" : current.available ? "open" : "scheduled",
        initialAt: override,
      };
    }),
  }));

  await handInExpired(enrollment.id);
  const [users, submissions, certificates, registrationLocale, settings, allIntakes, started] = await Promise.all([
    getUsers(),
    getQuizSubmissionsForEnrollment(enrollment.id, course),
    getCertificatesForEnrollment(enrollment.id),
    getRegistrationLocale(enrollment.studentId),
    getSettings(),
    getIntakes(),
    getStartedQuizIds(enrollment.id),
  ]);
  const intakes = allIntakes
    .filter((i) => i.courseId === enrollment.courseId)
    .map((i) => ({
      id: i.id,
      label: `${i.nameEn} (${formatShortDate(i.startDate, "en")} to ${formatShortDate(i.endDate, "en")})`,
    }));
  const standing = course && courseStanding(enrollment, course, submissions, now);
  const hasLinkedAccount = users.some((u) => u.linkedId === enrollment.id);
  const teachers = possibleTeachers(users);
  const assignedTeacher = teachers.find((u) => u.id === enrollment.teacherId);
  // Without an assigned teacher, certificates name the course's creator.
  const defaultTeacher = course && !enrollment.teacherId ? teacherFor(enrollment, course, users) : undefined;
  // Being assigned a student doesn't open the course: that right is separate.
  const mayOpenCourse = await canOpenCourse(session, enrollment.courseId);
  const teacherLacksCourse =
    assignedTeacher &&
    !(await canOpenCourse({ userId: assignedTeacher.id, role: assignedTeacher.role }, enrollment.courseId));
  const paidByUser = enrollment.feePaidBy ? users.find((u) => u.id === enrollment.feePaidBy) : undefined;
  // The account may have been deleted since — still say it was done by hand.
  const paidByLabel = paidByUser ? paidByUser.name || paidByUser.email : "an admin (account since removed)";

  return (
    <div>
      <BackLink href="/admin/academy/students" label="Back to Students" />

      <h1 className="mt-4 text-2xl font-bold text-brand-dark dark:text-white">{enrollment.studentName}</h1>
      <p className="mt-1 text-brand-gray dark:text-white/60">
        {enrollment.studentId} · {course?.en.title ?? "Unknown course"}
      </p>
      {session.role === "super_admin" && (
        <Link
          href={`/admin/academy/students/new?student=${encodeURIComponent(enrollment.studentId)}`}
          className="mt-2 inline-block text-sm font-semibold text-brand-blue hover:underline"
        >
          + Enroll in another course
        </Link>
      )}

      {/* Password reset stays super_admin-only — see the identical comment
          in app/admin/starlink/[id]/edit/page.tsx. */}
      {hasLinkedAccount && session.role === "super_admin" && (
        <div className="mt-6">
          <ResetLinkedPasswordButton linkedId={enrollment.id} />
        </div>
      )}

      {/* On computers: the course on the left, the person's details on the right. */}
      <div className="grid gap-x-5 *:min-w-0 xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <div className="xl:order-2">
          <div className="mt-6 rounded-2xl border border-black/5 dark:border-white/10 bg-white dark:bg-brand-dark-2 p-6">
            <h2 className="text-sm font-bold uppercase tracking-wide text-brand-dark dark:text-white">Teacher</h2>
            <p className="mb-3 mt-2 text-sm text-brand-gray dark:text-white/60">
              {assignedTeacher
                ? assignedTeacher.name
                : `Not assigned yet.${defaultTeacher ? ` Certificates would name ${defaultTeacher.name}, who created the course.` : ""}`}
            </p>
            {teacherLacksCourse && (
              <p className="mb-3 text-sm text-status-warning">
                {isSuperAdmin ? (
                  <>
                    {assignedTeacher.name} can&apos;t open this course or grade its tests yet.{" "}
                    <Link href="/admin/academy/teachers" className="font-semibold underline">
                      Give access
                    </Link>
                  </>
                ) : (
                  "You can't open this course or grade its tests yet. Ask a super admin for access."
                )}
              </p>
            )}
            {isSuperAdmin && (
              <TeacherForm
                enrollmentId={enrollment.id}
                teachers={teachers.map((u) => ({ id: u.id, name: u.name! }))}
                teacherId={assignedTeacher?.id ?? null}
              />
            )}
          </div>

          {intakes.length > 0 && (
            <div className="mt-6 rounded-2xl border border-black/5 dark:border-white/10 bg-white dark:bg-brand-dark-2 p-6">
              <h2 className="text-sm font-bold uppercase tracking-wide text-brand-dark dark:text-white">Intake</h2>
              <div className="mt-2">
                {isSelfPaced && enrollment.feePaid ? (
                  <p className="text-sm text-brand-gray dark:text-white/60">Self-paced: no intake needed.</p>
                ) : isSuperAdmin ? (
                  <IntakeSelect enrollmentId={enrollment.id} intakeId={enrollment.intakeId} intakes={intakes} />
                ) : (
                  <p className="text-sm text-brand-gray dark:text-white/60">
                    {intakes.find((i) => i.id === enrollment.intakeId)?.label ?? "Not in an intake."}
                  </p>
                )}
              </div>
            </div>
          )}

          {profileAnswers.length > 0 && (
            <div className="mt-6 rounded-2xl border border-black/5 dark:border-white/10 bg-white dark:bg-brand-dark-2 p-6">
              <h2 className="text-sm font-bold uppercase tracking-wide text-brand-dark dark:text-white">Learner profile</h2>
              <AnswersList answers={profileAnswers} />
            </div>
          )}

          {course && standing && (
            <CertificatePanel
              enrollment={enrollment}
              course={course}
              standing={standing}
              certificates={certificates}
              users={users}
              language={registrationLocale ?? "fr"}
              hasSignatory={!!settings.certificateSettings.signatoryName}
              isSuperAdmin={isSuperAdmin}
            />
          )}

          {receipts && (
            <div className="mt-6 rounded-2xl border border-black/5 dark:border-white/10 bg-white dark:bg-brand-dark-2 p-6">
              <h2 className="text-sm font-bold uppercase tracking-wide text-brand-dark dark:text-white">Receipts</h2>
              <ReceiptsList receipts={receipts} />
              {/* Mobile money payments get their receipt automatically. */}
              {enrollment.feePaid && enrollment.feePaidBy && (
                <ReceiptUploadForm referenceType="academy_fee" referenceId={enrollment.id} />
              )}
            </div>
          )}
        </div>
        <div>
          <div className="mt-6 rounded-2xl border border-black/5 dark:border-white/10 bg-white dark:bg-brand-dark-2 p-6">
            {courseHasFee(course) && (
              <div className="mb-4 flex items-center justify-between text-sm">
                <span className="font-medium text-brand-dark dark:text-white">Enrollment fee</span>
                <span
                  className={
                    enrollment.feePaid
                      ? "rounded-full bg-status-good/15 px-2.5 py-0.5 text-xs font-semibold text-status-good"
                      : "rounded-full bg-status-warning/15 px-2.5 py-0.5 text-xs font-semibold text-status-warning"
                  }
                >
                  {enrollment.feePaid ? "Paid" : "Unpaid"}
                </span>
              </div>
            )}
            {course && courseHasFee(course) && !enrollment.feePaid && session.role === "super_admin" && (
              <form
                action={markEnrollmentPaidAction}
                className="mb-4 flex flex-wrap items-center gap-2 rounded-xl bg-black/[0.03] p-3 text-sm dark:bg-white/5"
              >
                <input type="hidden" name="enrollmentId" value={enrollment.id} />
                <span className="text-brand-gray dark:text-white/60">Paid outside mobile money?</span>
                <select
                  name="learningMode"
                  defaultValue={enrollment.learningMode ?? offeredLearningModes(course)[0]?.mode}
                  className="rounded-lg border border-black/10 px-3 py-1.5 dark:border-white/15 dark:bg-white/5 dark:text-white"
                >
                  {offeredLearningModes(course).map(({ mode, feeCents }) => (
                    <option key={mode} value={mode}>
                      {LEARNING_MODE_LABELS[mode]} ({formatUsdCents(feeCents)})
                    </option>
                  ))}
                </select>
                <SubmitButton variant="subtle" pendingLabel="Saving...">
                  Mark as paid
                </SubmitButton>
              </form>
            )}
            {courseHasFee(course) && enrollment.feePaid && (enrollment.feePaidBy || enrollment.feePaidAt) && (
              <p className="-mt-3 mb-4 text-right text-xs text-brand-gray dark:text-white/60">
                {enrollment.feePaidBy ? `Marked paid by ${paidByLabel}` : "Paid"}
                {enrollment.feePaidAt && ` on ${formatDateTime(enrollment.feePaidAt)}`}
              </p>
            )}
            {courseHasFee(course) && enrollment.learningMode && (
              <div className="mb-4 flex items-center justify-between text-sm">
                <span className="font-medium text-brand-dark dark:text-white">Learning option</span>
                <span className="text-brand-gray dark:text-white/60">
                  {LEARNING_MODE_LABELS[enrollment.learningMode]}
                  {!enrollment.feePaid && " (chosen, not yet paid)"}
                </span>
              </div>
            )}

            <div className="flex items-center justify-between text-sm">
              <span className="font-medium text-brand-dark dark:text-white">Progress</span>
              <span className="text-brand-gray dark:text-white/60">{percent}%</span>
            </div>
            <div className="mt-2 h-2 overflow-hidden rounded-full bg-black/5 dark:bg-white/10">
              <div className="h-full rounded-full bg-brand-blue" style={{ width: `${percent}%` }} />
            </div>

            <StudentLessonList
              modules={(course?.modules ?? []).map((m) =>
                mayOpenCourse ? m : { ...m, lessons: m.lessons.map((l) => ({ ...l, materialUrl: null, media: undefined })) }
              )}
              completedLessonIds={enrollment.completedLessonIds}
            />
          </div>

          {course && standing && (
            <GradesPanel
              enrollmentId={enrollment.id}
              course={course}
              submissions={submissions}
              standing={standing}
              started={started}
              noClosingReason={
                isSelfPaced
                  ? "this student is self-paced"
                  : enrollment.intakeId
                    ? "none is set in this student's intake"
                    : "this student isn't in an intake"
              }
              now={now}
            />
          )}

          <div className="mt-6 rounded-2xl border border-black/5 dark:border-white/10 bg-white dark:bg-brand-dark-2 p-6">
            <h2 className="text-sm font-bold uppercase tracking-wide text-brand-dark dark:text-white">
              Lesson availability
            </h2>
            <p className="mt-1 text-sm text-brand-gray dark:text-white/60">
              {isSelfPaced
                ? "Self-paced: every lesson is open by default. Override individual lessons for this student below."
                : "Follows the dates of the student's intake by default, or the course's own dates without one. Override individual lessons for this student below."}
            </p>
            <LessonAvailabilityForm enrollmentId={enrollment.id} modules={availabilityModules} />
          </div>
        </div>
      </div>
    </div>
  );
}
