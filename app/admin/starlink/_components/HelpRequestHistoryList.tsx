import ReportStatusBadge from "@/app/admin/_components/ReportStatusBadge";
import type { IssueReport } from "@/lib/db/reports";
import { PORTAL_MESSAGES } from "@/lib/i18n/portal-messages";
import { formatDateTime } from "@/lib/utils/date-format";

const { categories, statuses } = PORTAL_MESSAGES.en.reports;

export default function HelpRequestHistoryList({
  reports,
  resolvedByName,
}: {
  reports: IssueReport[];
  resolvedByName: Record<string, string>;
}) {
  if (reports.length === 0) {
    return (
      <p className="mt-4 rounded-xl border border-dashed border-black/15 dark:border-white/15 p-4 text-center text-sm text-brand-gray dark:text-white/60">
        This client hasn&apos;t reported any issue yet.
      </p>
    );
  }

  return (
    <div className="mt-4 space-y-2">
      <p className="text-xs font-semibold uppercase tracking-wide text-brand-gray dark:text-white/60">
        Reported issues
      </p>
      <ul className="divide-y divide-black/5 dark:divide-white/10 rounded-xl border border-black/5 dark:border-white/10">
        {reports.map((r) => {
          const resolver = r.resolvedBy ? resolvedByName[r.resolvedBy] : undefined;
          return (
            <li key={r.id} className="flex items-center justify-between gap-3 p-3 text-sm">
              <div className="min-w-0">
                <p className="font-medium text-brand-dark dark:text-white">
                  {[categories[r.category], r.subjectName].filter(Boolean).join(" · ")}
                </p>
                {r.message && <p className="break-words text-brand-gray dark:text-white/70">{r.message}</p>}
                <p className="text-xs text-brand-gray dark:text-white/60">
                  Reported {formatDateTime(r.createdAt)}
                  {r.resolvedAt && ` · Resolved ${formatDateTime(r.resolvedAt)}`}
                  {resolver ? ` by ${resolver}` : ""}
                </p>
              </div>
              <ReportStatusBadge status={r.status} label={statuses[r.status]} />
            </li>
          );
        })}
      </ul>
    </div>
  );
}
