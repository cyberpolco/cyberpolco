"use client";

import { usePortalI18n } from "./PortalI18n";

const COMPLETED_STATUSES = new Set(["COMPLETED"]);
const FAILED_STATUSES = new Set(["FAILED", "REJECTED"]);

const TONE_CLASSES = {
  good: "bg-status-good/10 text-status-good",
  warning: "bg-status-warning/15 text-status-warning",
  critical: "bg-status-critical/10 text-status-critical",
} as const;

export default function PaymentStatusChip({ status }: { status: string }) {
  const { t } = usePortalI18n();
  const tone = COMPLETED_STATUSES.has(status) ? "good" : FAILED_STATUSES.has(status) ? "critical" : "warning";

  return (
    <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${TONE_CLASSES[tone]}`}>
      {t.payment.status(status)}
    </span>
  );
}
