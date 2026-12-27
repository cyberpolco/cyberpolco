import { cardGrid } from "@/app/admin/_components/card-layout";
import Link from "next/link";
import { requireRole } from "@/lib/auth/rbac";
import { getAcademyApplications, type AcademyApplicationStatus } from "@/lib/db/academy-applications";
import { getAcademyCourses, getAcademyEnrollments } from "@/lib/db/academy";
import { getReferralsForAdmin, getReferralCodeOwners, type ReferralStatus } from "@/lib/db/referrals";
import { REFERRAL_PAY_PERCENT } from "@/lib/academy/pricing";
import { getIntakes } from "@/lib/db/intakes";
import { getUsers } from "@/lib/db/users";
import { getSettings } from "@/lib/db/settings";
import { formatDateTime } from "@/lib/utils/date-format";
import { formatUsdCents } from "@/lib/content/money";
import { describeAnswers } from "@/lib/academy/registration-questions";
import AnswersList from "@/app/admin/academy/_components/AnswersList";
import BackLink from "@/app/admin/_components/BackLink";
import SubmitButton from "@/app/admin/_components/SubmitButton";
import {
  approveAcademyApplicationAction,
  rejectAcademyApplicationAction,
  resendAcademyCredentialsAction,
  updateAcademyRegistrationFeeAction,
  migrateStudentLoginIdsAction,
} from "@/lib/actions/academy-applications";
import { needsStudentLoginId } from "@/lib/academy/login-migration";

const STATUS_META: Record<AcademyApplicationStatus, { label: string; className: string }> = {
  pending_payment: { label: "Awaiting payment", className: "bg-status-warning/15 text-status-warning" },
  payment_failed: { label: "Payment failed", className: "bg-brand-red/10 text-brand-red" },
  paid: { label: "Paid — needs attention", className: "bg-brand-red/10 text-brand-red" },
  completed: { label: "Completed", className: "bg-green-600/10 text-green-700 dark:text-green-400" },
  rejected: { label: "Rejected", className: "bg-black/5 text-brand-gray dark:bg-white/10 dark:text-white/60" },
};

// "paid" means the payment went through but activation errored partway —
// approving it re-runs activation from where it stopped.
const APPROVABLE = new Set<AcademyApplicationStatus>(["pending_payment", "payment_failed", "paid"]);
const REJECTABLE = new Set<AcademyApplicationStatus>(["pending_payment", "payment_failed", "paid"]);

type Filter = "attention" | "all" | AcademyApplicationStatus;
const FILTERS: { value: Filter; label: string }[] = [
  { value: "attention", label: "Needs review" },
  { value: "all", label: "All" },
  { value: "pending_payment", label: "Awaiting payment" },
  { value: "completed", label: "Completed" },
  { value: "rejected", label: "Rejected" },
];
const ATTENTION = new Set<AcademyApplicationStatus>(["payment_failed", "paid"]);

const REFERRAL_STATUS: Record<ReferralStatus, { label: string; className: string }> = {
  available: { label: "Discount ready", className: "bg-status-good/15 text-status-good" },
  in_use: { label: "Payment in progress", className: "bg-status-warning/15 text-status-warning" },
  redeemed: { label: "Discount used", className: "bg-brand-blue/10 text-brand-blue" },
  not_granted: {
    label: "No discount (one was already unused)",
    className: "bg-black/5 text-brand-gray dark:bg-white/10 dark:text-white/60",
  },
};

const NOTICES: Record<string, string> = {
  approved: "Application approved — the account was created and login details emailed.",
  resent: "New temporary password emailed.",
  fee: "Registration fee updated.",
};
const ERRORS: Record<string, string> = {
  "not-approvable": "That application can't be approved (it may already be completed or rejected).",
  "not-rejectable": "That application can't be rejected.",
  "not-resendable": "That application has no account yet.",
  fee: "Enter a registration fee greater than zero, e.g. 5 or 5.00.",
};

export default async function AcademyApplicationsPage({
  searchParams,
}: {
  searchParams: Promise<{
    status?: string;
    approved?: string;
    resent?: string;
    fee?: string;
    error?: string;
    migrated?: string;
    notEmailed?: string;
  }>;
}) {
  await requireRole(["super_admin"]);
  const params = await searchParams;
  const showReferrals = params.status === "referrals";
  const filter = (FILTERS.some((f) => f.value === params.status) ? params.status : "attention") as Filter;

  const [applications, courses, users, settings, referrals, codeOwners, enrollments, intakes] = await Promise.all([
    getAcademyApplications(),
    getAcademyCourses(),
    getUsers(),
    getSettings(),
    getReferralsForAdmin(),
    getReferralCodeOwners(),
    getAcademyEnrollments(),
    getIntakes(),
  ]);
  const intakeName = new Map(intakes.map((i) => [i.id, i.nameEn]));
  const studentName = new Map(enrollments.map((e) => [e.studentId, e.studentName]));
  const courseIdByEnrollment = new Map(enrollments.map((e) => [e.id, e.courseId]));
  const referralByApplication = new Map(referrals.map((r) => [r.referredApplicationId, r]));
  const who = (studentId: string) => `${studentName.get(studentId) ?? "Unknown"} (${studentId})`;
  const courseTitle = new Map(courses.map((c) => [c.id, c.en.title]));
  const loginIdByUserId = new Map(users.map((u) => [u.id, u.email]));

  const visible = applications.filter((a) =>
    filter === "all" ? true : filter === "attention" ? ATTENTION.has(a.status) : a.status === filter
  );
  const notice = Object.keys(NOTICES).find((k) => params[k as keyof typeof params] === "1");
  const error = params.error ? ERRORS[params.error] : undefined;
  const studentsWithoutLoginId = users.filter(needsStudentLoginId);

  return (
    <div>
      <BackLink href="/admin/academy" label="Back to Academy" />

      {notice && (
        <div className="mt-4 rounded-xl bg-brand-blue/10 p-4 text-sm text-brand-dark dark:text-white">{NOTICES[notice]}</div>
      )}
      {error && <div className="mt-4 rounded-xl bg-brand-red/10 p-4 text-sm text-brand-red">{error}</div>}

      <h1 className="mt-4 text-2xl font-bold text-brand-dark dark:text-white">Applications</h1>
      <p className="mt-1 text-brand-gray dark:text-white/60">
        Public registrations from <span className="font-mono text-xs">/academy/register</span>. A completed payment
        creates the account automatically; approve by hand when someone paid another way.
      </p>

      <div className="mt-6 rounded-2xl border border-black/5 dark:border-white/10 bg-white dark:bg-brand-dark-2 p-6">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-brand-blue">Registration fee (USD, one-time)</h2>
        <form action={updateAcademyRegistrationFeeAction} className="mt-4 flex flex-wrap items-end gap-4">
          <div className="flex items-center gap-1.5">
            <span className="text-brand-gray dark:text-white/60">$</span>
            <input
              name="fee"
              type="number"
              min={0.01}
              step="0.01"
              defaultValue={(settings.academyRegistrationFeeCents / 100).toFixed(2)}
              className="w-24 rounded-lg border border-black/10 dark:border-white/15 px-3 py-2 text-sm dark:bg-white/5 dark:text-white"
            />
          </div>
          <SubmitButton variant="subtle" pendingLabel="Saving...">
            Save fee
          </SubmitButton>
        </form>
        <p className="mt-2 text-xs text-brand-gray dark:text-white/60">
          Applies to new registrations only — anyone who already submitted the form keeps the fee they were quoted.
        </p>
      </div>

      {params.migrated && (
        <div className="mt-6 rounded-xl bg-brand-blue/10 p-4 text-sm text-brand-dark dark:text-white">
          {params.migrated} student{params.migrated === "1" ? "" : "s"} given a login ID.
          {params.notEmailed && (
            <span className="text-brand-red">
              {" "}
              Couldn&apos;t email: {params.notEmailed.split(",").join(", ")} — check their personal email, then send them
              their ID by hand.
            </span>
          )}
        </div>
      )}

      {studentsWithoutLoginId.length > 0 && (
        <div className="mt-6 rounded-2xl border border-status-warning/40 bg-white dark:bg-brand-dark-2 p-6">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-status-warning">Student login IDs</h2>
          <p className="mt-2 text-sm text-brand-dark dark:text-white">
            {studentsWithoutLoginId.length} existing student{studentsWithoutLoginId.length === 1 ? "" : "s"} can&apos;t
            sign in until they have a <span className="font-mono text-xs">cpcac…@cyberpolco.com</span> login ID —
            students can no longer sign in with their Student ID or personal email.
          </p>
          <p className="mt-1 text-xs text-brand-gray dark:text-white/60">
            Each gets the next ID for the year they joined, keeps their password, and is emailed the new ID at their
            personal email (template &quot;Academy — new login ID for an existing student&quot;).
          </p>
          <form action={migrateStudentLoginIdsAction} className="mt-4">
            <SubmitButton pendingLabel="Assigning...">
              Assign login IDs &amp; email {studentsWithoutLoginId.length} student
              {studentsWithoutLoginId.length === 1 ? "" : "s"}
            </SubmitButton>
          </form>
        </div>
      )}

      <div className="mt-6 flex flex-wrap gap-2">
        {FILTERS.map((f) => (
          <Link
            key={f.value}
            href={`/admin/academy/applications?status=${f.value}`}
            className={`rounded-full px-3 py-1 text-xs font-semibold ${
              filter === f.value
                ? "bg-brand-blue text-white"
                : "border border-black/10 text-brand-gray hover:border-brand-blue dark:border-white/15 dark:text-white/60"
            }`}
          >
            {f.label}
          </Link>
        ))}
        <Link
          href="/admin/academy/applications?status=referrals"
          className={`rounded-full px-3 py-1 text-xs font-semibold ${
            showReferrals
              ? "bg-brand-blue text-white"
              : "border border-black/10 text-brand-gray hover:border-brand-blue dark:border-white/15 dark:text-white/60"
          }`}
        >
          Referrals ({referrals.length})
        </Link>
      </div>

      {showReferrals && (
        <div className="mt-4 overflow-hidden rounded-2xl border border-black/5 bg-white dark:border-white/10 dark:bg-brand-dark-2">
          <p className="border-b border-black/5 px-5 py-3 text-xs text-brand-gray dark:border-white/10 dark:text-white/60">
            A referral counts once the friend&apos;s account is created. The referrer then pays {REFERRAL_PAY_PERCENT}% of
            their next mobile money course payment; discounts earned earlier keep the percentage shown. A
            learner holds at most one unused discount, and a failed payment keeps it.
          </p>
          {referrals.length === 0 ? (
            <p className="px-5 py-8 text-center text-sm text-brand-gray dark:text-white/60">No referrals yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-brand-dark-2/5 text-xs uppercase tracking-wide text-brand-gray dark:bg-white/5 dark:text-white/60">
                  <tr>
                    <th className="px-5 py-3">Date</th>
                    <th className="px-5 py-3">Referrer</th>
                    <th className="px-5 py-3">Friend who joined</th>
                    <th className="px-5 py-3">Discount</th>
                  </tr>
                </thead>
                <tbody>
                  {referrals.map((r) => {
                    const meta = REFERRAL_STATUS[r.status];
                    const redeemedCourse = r.redeemedEnrollmentId
                      ? courseTitle.get(courseIdByEnrollment.get(r.redeemedEnrollmentId) ?? "")
                      : undefined;
                    return (
                      <tr key={r.id} className="border-t border-black/5 align-top dark:border-white/10">
                        <td className="whitespace-nowrap px-5 py-3 text-brand-gray dark:text-white/60">
                          {formatDateTime(r.createdAt)}
                        </td>
                        <td className="px-5 py-3 text-brand-dark dark:text-white">{who(r.referrerStudentId)}</td>
                        <td className="px-5 py-3 text-brand-dark dark:text-white">{who(r.referredStudentId)}</td>
                        <td className="px-5 py-3">
                          <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${meta.className}`}>
                            {meta.label}
                          </span>
                          {r.rewardGranted && (
                            <span className="ml-2 text-xs text-brand-gray dark:text-white/60">pays {r.payPercent}%</span>
                          )}
                          {r.status === "redeemed" && (
                            <p className="mt-1 text-xs text-brand-gray dark:text-white/60">
                              {redeemedCourse ?? "Course"} · {r.redeemedAt ? formatDateTime(r.redeemedAt) : ""}
                            </p>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      <div className={showReferrals ? "hidden" : `mt-4 ${cardGrid}`}>
        {visible.length === 0 && (
          <div className="col-span-full rounded-2xl border border-black/5 dark:border-white/10 bg-white dark:bg-brand-dark-2 px-5 py-8 text-center text-sm text-brand-gray dark:text-white/60">
            No applications here.
          </div>
        )}
        {visible.map((a) => {
          const meta = STATUS_META[a.status];
          const loginId = a.userId ? loginIdByUserId.get(a.userId) : undefined;
          return (
            <div
              key={a.id}
              className="rounded-2xl border border-black/5 dark:border-white/10 bg-white dark:bg-brand-dark-2 p-5"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-semibold text-brand-dark dark:text-white">
                    {a.firstName} {a.lastName}
                  </p>
                  <p className="text-sm text-brand-gray dark:text-white/60 break-all">
                    {a.email} · {a.phone} · {a.locale.toUpperCase()}
                  </p>
                  <p className="mt-1 text-xs text-brand-gray dark:text-white/60">
                    {formatDateTime(a.createdAt)} · Fee {formatUsdCents(a.feeCents)}
                  </p>
                </div>
                <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${meta.className}`}>{meta.label}</span>
              </div>

              {a.referralCode && (
                <p className="mt-2 text-sm text-brand-dark dark:text-white">
                  <span className="text-brand-gray dark:text-white/60">Referred by: </span>
                  {codeOwners.get(a.referralCode) ? who(codeOwners.get(a.referralCode)!) : a.referralCode}
                  {referralByApplication.get(a.id) && (
                    <span
                      className={`ml-2 rounded-full px-2 py-0.5 text-xs font-semibold ${
                        REFERRAL_STATUS[referralByApplication.get(a.id)!.status].className
                      }`}
                    >
                      {REFERRAL_STATUS[referralByApplication.get(a.id)!.status].label}
                    </span>
                  )}
                </p>
              )}
              {a.teacherId && (
                <p className="mt-2 text-sm text-brand-dark dark:text-white">
                  <span className="text-brand-gray dark:text-white/60">Teacher&apos;s link: </span>
                  {users.find((u) => u.id === a.teacherId)?.name ?? "(account removed)"}
                </p>
              )}
              <p className="mt-3 text-sm text-brand-dark dark:text-white">
                <span className="text-brand-gray dark:text-white/60">Courses: </span>
                {a.courseIds
                  .map((id) => {
                    const title = courseTitle.get(id) ?? "(deleted course)";
                    const intake = intakeName.get(a.intakeIds[id]);
                    return intake ? `${title} (${intake})` : title;
                  })
                  .join(", ")}
              </p>
              {Object.keys(a.answers).length > 0 && (
                <AnswersList answers={describeAnswers(a.answers, "en", "super_admin")} />
              )}
              {(loginId || a.studentId) && (
                <p className="mt-2 text-sm text-brand-dark dark:text-white">
                  {loginId && <span className="font-mono">{loginId}</span>}
                  {a.studentId && <span className="ml-2 text-xs text-brand-gray dark:text-white/60">({a.studentId})</span>}
                </p>
              )}
              {a.reviewedAt && (
                <p className="mt-2 text-xs text-brand-gray dark:text-white/60">
                  Reviewed {formatDateTime(a.reviewedAt)}
                  {a.reviewNote ? ` — ${a.reviewNote}` : ""}
                </p>
              )}

              {(APPROVABLE.has(a.status) || a.status === "completed") && (
                <div className="mt-4 flex flex-wrap items-end gap-3 border-t border-black/5 pt-4 dark:border-white/10">
                  {APPROVABLE.has(a.status) && (
                    <form action={approveAcademyApplicationAction} className="flex flex-wrap items-end gap-3">
                      <input type="hidden" name="id" value={a.id} />
                      <input
                        name="note"
                        placeholder="Note (e.g. paid cash on 26 Nov)"
                        className="w-64 max-w-full rounded-lg border border-black/10 dark:border-white/15 px-3 py-2 text-sm dark:bg-white/5 dark:text-white"
                      />
                      <SubmitButton variant="subtle" pendingLabel="Saving..." formAction={approveAcademyApplicationAction}>
                        Approve &amp; create account
                      </SubmitButton>
                      {REJECTABLE.has(a.status) && (
                        <SubmitButton variant="compact" pendingLabel="Saving..." formAction={rejectAcademyApplicationAction}>
                          Reject
                        </SubmitButton>
                      )}
                    </form>
                  )}
                  {a.status === "completed" && (
                    <form action={resendAcademyCredentialsAction}>
                      <input type="hidden" name="id" value={a.id} />
                      <SubmitButton variant="compact" pendingLabel="Sending...">
                        Resend login details
                      </SubmitButton>
                    </form>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
