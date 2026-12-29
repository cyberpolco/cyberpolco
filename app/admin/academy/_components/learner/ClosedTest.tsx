import { CalendarX2 } from "lucide-react";
import { getPortalI18n } from "@/lib/i18n/portal";
import { formatDateTime } from "@/lib/utils/date-format";

/** A test that closed before the student took it. It stays "not taken" until reopened. */
export default async function ClosedTest({ label, title, closedAt }: { label?: string; title?: string; closedAt: string }) {
  const { t } = await getPortalI18n();
  return (
    <section className="mt-4 flex items-start gap-3 rounded-2xl border border-black/5 bg-white p-4 dark:border-white/10 dark:bg-brand-dark-2">
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-status-critical/10 text-status-critical">
        <CalendarX2 size={18} aria-hidden="true" />
      </span>
      <div className="min-w-0 flex-1">
        {label && (
          <p className="text-xs font-semibold uppercase tracking-wide text-brand-gray dark:text-white/50">{label}</p>
        )}
        {title && <p className="font-medium leading-snug text-brand-dark dark:text-white">{title}</p>}
        <p className="mt-0.5 text-sm font-semibold text-status-critical">{t.quiz.closed(formatDateTime(closedAt))}</p>
        <p className="mt-0.5 text-sm text-brand-gray dark:text-white/60">{t.quiz.closedHelp}</p>
      </div>
    </section>
  );
}
