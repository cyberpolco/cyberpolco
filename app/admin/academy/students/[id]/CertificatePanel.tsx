import { CircleCheckBig, Circle } from "lucide-react";
import { IssueCertificateForm, RevokeCertificateForm } from "@/app/admin/academy/_components/CertificateForms";
import { HONOURS_LABELS, honoursFor } from "@/lib/certificates/honours";
import { teacherFor } from "@/lib/certificates/teacher";
import type { Standing } from "@/lib/academy/standing";
import type { AcademyCourse, AcademyEnrollment } from "@/lib/db/academy";
import type { Certificate } from "@/lib/db/certificates";
import type { User } from "@/lib/db/users";
import { fileHref } from "@/lib/files/href";
import { formatDateTime } from "@/lib/utils/date-format";

function testsLine(standing: Standing): string {
  const titles = (quizzes: { title: string }[]) => quizzes.map((q) => q.title || "Untitled test").join(", ");
  switch (standing.result) {
    case "none":
      return "This course has no tests: lessons are enough.";
    case "in_progress":
      return [
        standing.testsToTake.length && `Not taken yet: ${titles(standing.testsToTake)}`,
        standing.testsToGrade.length && `Waiting to be graded: ${titles(standing.testsToGrade)}`,
      ]
        .filter(Boolean)
        .join(". ");
    case "passed": {
      const honours = honoursFor(standing.score);
      return `Score ${standing.score}% (pass mark ${standing.passMark}%)${honours ? `: ${HONOURS_LABELS[honours].en}` : ""}`;
    }
    case "retake_waiting":
      return `Score ${standing.score}%, below the pass mark of ${standing.passMark}%. One retake opens ${formatDateTime(standing.retake!.opensAt)}.`;
    case "retake_open":
      return `Score ${standing.score}%, below the pass mark of ${standing.passMark}%. The student can take their one retake now.`;
    case "second_attempt":
      return `Score ${standing.score}%, below the pass mark of ${standing.passMark}%. A second attempt is still open: ${titles(standing.secondAttempts)}.`;
    case "failed":
      return `Score ${standing.score}%, below the pass mark of ${standing.passMark}%, with no attempts left. No certificate.`;
  }
}

function Requirement({ met, children }: { met: boolean; children: React.ReactNode }) {
  return (
    <li className="flex items-start gap-2 text-sm text-brand-gray dark:text-white/60">
      {met ? (
        <CircleCheckBig size={16} className="mt-0.5 shrink-0 text-status-good" />
      ) : (
        <Circle size={16} className="mt-0.5 shrink-0 text-black/20 dark:text-white/20" />
      )}
      <span>{children}</span>
    </li>
  );
}

export default function CertificatePanel({
  enrollment,
  course,
  standing,
  certificates,
  users,
  language,
  hasSignatory,
  isSuperAdmin,
}: {
  enrollment: AcademyEnrollment;
  course: AcademyCourse;
  standing: Standing;
  certificates: Certificate[];
  users: User[];
  language: "fr" | "en";
  hasSignatory: boolean;
  isSuperAdmin: boolean;
}) {
  const valid = certificates.find((c) => !c.revokedAt);
  const revoked = certificates.filter((c) => c.revokedAt);
  const uploaded = !valid && enrollment.certificateIssued;
  const teacher = teacherFor(enrollment, course, users);

  return (
    <div className="mt-6 rounded-2xl border border-black/5 bg-white p-6 dark:border-white/10 dark:bg-brand-dark-2">
      <h2 className="text-sm font-bold uppercase tracking-wide text-brand-dark dark:text-white">Certificate</h2>

      {valid && (
        <div className="mt-4 space-y-3">
          <p className="text-sm text-brand-gray dark:text-white/60">
            <a
              href={fileHref(valid.fileUrl)}
              target="_blank"
              rel="noopener noreferrer"
              className="font-mono font-semibold text-brand-blue hover:underline"
            >
              {valid.number}
            </a>{" "}
            issued {formatDateTime(valid.issuedAt)} to {valid.studentName}.
          </p>
          {isSuperAdmin && <RevokeCertificateForm certificateId={valid.id} />}
        </div>
      )}

      {uploaded && (
        <p className="mt-4 text-sm text-brand-gray dark:text-white/60">
          This student has a certificate uploaded by hand
          {enrollment.certificateFileUrl && (
            <>
              :{" "}
              <a
                href={fileHref(enrollment.certificateFileUrl)}
                target="_blank"
                rel="noopener noreferrer"
                className="font-semibold text-brand-blue hover:underline"
              >
                open it
              </a>
            </>
          )}
          .
        </p>
      )}

      {!valid && !uploaded && (
        <div className="mt-4 space-y-6">
          <ul className="space-y-2">
            <Requirement met={standing.lessonsDone}>
              {standing.lessonsDone ? "All lessons completed." : "Some lessons aren't completed yet."}
            </Requirement>
            <Requirement met={standing.result === "passed" || standing.result === "none"}>{testsLine(standing)}</Requirement>
          </ul>
          {standing.eligible && !teacher && (
            <p className="text-sm text-status-warning">
              Before the certificate, a super admin must assign this student a teacher.
            </p>
          )}
          {standing.eligible && !hasSignatory && (
            <p className="text-sm text-status-warning">
              Before the first certificate, a super admin must enter who signs them (Academy → Certificates).
            </p>
          )}
          {standing.eligible && hasSignatory && teacher && (
            <IssueCertificateForm enrollmentId={enrollment.id} studentName={enrollment.studentName} language={language} />
          )}
        </div>
      )}

      {revoked.length > 0 && (
        <ul className="mt-4 space-y-1 text-xs text-brand-gray dark:text-white/60">
          {revoked.map((c) => (
            <li key={c.id}>
              {c.number} cancelled {formatDateTime(c.revokedAt!)}: {c.revokeReason}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
