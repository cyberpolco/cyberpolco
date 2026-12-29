import { cardGrid } from "@/app/admin/_components/card-layout";
import { requireRole } from "@/lib/auth/rbac";
import { getPendingChanges } from "@/lib/db/pending-changes";
import { getUserById } from "@/lib/db/users";
import { approvePendingChangeAction, rejectPendingChangeAction } from "@/lib/actions/pending-changes";
import { TARGET_LABELS, getLiveRecord, getProposedRecord, diffFields } from "@/lib/pending-changes/review";
import { formatDateTime } from "@/lib/utils/date-format";
import LessonMediaList from "@/app/admin/academy/_components/LessonMediaList";
import { mediaChanges } from "@/lib/academy/lesson-media";
import { timeLimitChanges } from "@/lib/academy/timed-test";
import type { AcademyCourse } from "@/lib/db/academy";
import ExpandableDiff from "./_components/ExpandableDiff";
import SubmitButton from "@/app/admin/_components/SubmitButton";

export default async function PendingChangesPage() {
  await requireRole(["super_admin"]);

  const changes = await getPendingChanges("pending");

  const rows = await Promise.all(
    changes.map(async (change) => {
      const [live, proposer] = await Promise.all([getLiveRecord(change), getUserById(change.proposedBy)]);
      const diff = diffFields(live, getProposedRecord(change));
      const media =
        change.targetTable === "academy_course"
          ? mediaChanges(live as AcademyCourse | undefined, change.proposedData as AcademyCourse)
          : [];
      const timeLimits =
        change.targetTable === "academy_course"
          ? timeLimitChanges(live as AcademyCourse | undefined, change.proposedData as AcademyCourse)
          : [];
      return { change, live, proposerEmail: proposer?.email ?? "Unknown", diff, media, timeLimits };
    })
  );

  return (
    <div>
      <h1 className="text-2xl font-bold text-brand-dark dark:text-white">Pending changes</h1>
      <p className="mt-1 text-brand-gray dark:text-white/60">
        Edits by Technicians/Teachers/Content Editors to records they didn&apos;t create wait here for approval.
      </p>

      <div className={`mt-6 ${cardGrid}`}>
        {rows.map(({ change, proposerEmail, diff, media, timeLimits }) => (
          <div
            key={change.id}
            className="rounded-2xl border border-black/5 dark:border-white/10 bg-white dark:bg-brand-dark-2 p-6"
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="font-semibold text-brand-dark dark:text-white">
                  {TARGET_LABELS[change.targetTable]}
                </p>
                <p className="text-sm text-brand-gray dark:text-white/60">
                  Proposed by {proposerEmail} · {formatDateTime(change.proposedAt)}
                </p>
              </div>
              <div className="flex flex-col items-stretch gap-2 sm:items-end">
                <form action={approvePendingChangeAction}>
                  <input type="hidden" name="id" value={change.id} />
                  <SubmitButton
                    variant="subtle"
                    pendingLabel="Approving..."
                    className="w-full !border-none !bg-status-good/10 !text-status-good hover:!bg-status-good/20"
                  >
                    Approve
                  </SubmitButton>
                </form>
                <form action={rejectPendingChangeAction} className="flex flex-col items-stretch gap-1.5 sm:items-end">
                  <input type="hidden" name="id" value={change.id} />
                  <textarea
                    name="reviewNote"
                    placeholder="Reason for rejection (optional, shown to the submitter)"
                    rows={2}
                    className="w-full rounded-lg border border-black/10 dark:border-white/15 px-2.5 py-1.5 text-xs dark:bg-white/5 dark:text-white sm:w-56"
                  />
                  <SubmitButton
                    variant="subtle"
                    pendingLabel="Rejecting..."
                    className="!border-none !bg-status-critical/10 !text-status-critical hover:!bg-status-critical/20"
                  >
                    Reject
                  </SubmitButton>
                </form>
              </div>
            </div>

            {media.map((m) => (
              <div key={m.media.id} className="mt-4 rounded-xl border border-black/10 p-3 dark:border-white/15">
                <p className="text-sm text-brand-gray dark:text-white/60">
                  <span className="font-semibold capitalize text-brand-dark dark:text-white">
                    {m.media.kind} {m.change}
                  </span>{" "}
                  · {m.lessonTitle}
                </p>
                <LessonMediaList media={[m.media]} />
              </div>
            ))}

            <div className="mt-4 space-y-2 text-sm">
              {timeLimits.map(({ title, before, after }, i) => (
                <p key={i} className="break-words rounded-lg bg-status-warning/20 px-2 py-1">
                  <span className="font-medium text-brand-dark dark:text-white">Time limit, {title}:</span>{" "}
                  <span className="text-brand-gray line-through dark:text-white/60">{before ? `${before} min` : "none"}</span>{" "}
                  → <span className="text-brand-dark dark:text-white">{after ? `${after} min` : "none"}</span>
                </p>
              ))}
              {diff.changedFlat.map(({ key, before, after }) => (
                <p key={key} className="break-words rounded-lg bg-status-warning/20 px-2 py-1">
                  <span className="font-medium text-brand-dark dark:text-white">{key}:</span>{" "}
                  <span className="text-brand-gray dark:text-white/60 line-through">{String(before ?? "—")}</span>{" "}
                  → <span className="text-brand-dark dark:text-white">{String(after ?? "—")}</span>
                </p>
              ))}
              {diff.changedComplex.map(({ key, before, after }) => (
                <ExpandableDiff key={key} label={key} before={before} after={after} />
              ))}
              {diff.changedFlat.length === 0 && diff.changedComplex.length === 0 && (
                <p className="text-brand-gray dark:text-white/60">No visible field differences.</p>
              )}
            </div>
          </div>
        ))}

        {rows.length === 0 && (
          <div className="col-span-full rounded-2xl border border-dashed border-black/15 dark:border-white/15 p-6 text-center text-sm text-brand-gray dark:text-white/60">
            Nothing waiting on approval.
          </div>
        )}
      </div>
    </div>
  );
}
