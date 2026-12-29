import Link from "next/link";
import { AlertTriangle } from "lucide-react";

/** Unresolved reports from this client. Each entry is a kit's name, or "" when it isn't about a kit. */
export default function HelpRequestBadge({ openReports }: { openReports: string[] }) {
  if (openReports.length === 0) return null;
  const kits = [...new Set(openReports.filter(Boolean))].join(", ");
  const label = `Unresolved reports: ${openReports.length}${kits ? ` (${kits})` : ""}`;
  return (
    <Link
      href="/admin/reports"
      title={label}
      aria-label={label}
      className="ml-2 inline-flex items-center gap-1.5 rounded-full bg-status-critical/15 px-2.5 py-1 align-middle text-sm font-bold text-status-critical hover:bg-status-critical/25"
    >
      <AlertTriangle size={18} />
      {openReports.length}
    </Link>
  );
}
