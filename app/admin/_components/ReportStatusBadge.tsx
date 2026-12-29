import type { ReportStatus } from "@/lib/reports/rules";

const STYLES: Record<ReportStatus, string> = {
  new: "bg-brand-blue/10 text-brand-blue",
  in_progress: "bg-status-warning/15 text-status-warning",
  resolved: "bg-status-good/10 text-status-good",
};

export default function ReportStatusBadge({ status, label }: { status: ReportStatus; label: string }) {
  return (
    <span className={`shrink-0 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold ${STYLES[status]}`}>
      {label}
    </span>
  );
}
