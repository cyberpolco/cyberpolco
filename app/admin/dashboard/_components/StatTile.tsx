import Link from "next/link";
import { AlertTriangle, CheckCircle2, Clock, type LucideIcon } from "lucide-react";

const TONE_CLASS = {
  blue: "bg-brand-blue text-white",
  red: "bg-brand-red text-white",
  yellow: "bg-brand-yellow text-brand-black",
  good: "bg-status-good/15 text-status-good",
  warning: "bg-status-warning/20 text-status-warning",
  critical: "bg-status-critical/15 text-status-critical",
} as const;

type StatTone = keyof typeof TONE_CLASS;

/** Icons for payment states, so a colour never carries the meaning alone. */
export const STATUS_TONE_ICON = { good: CheckCircle2, warning: Clock, critical: AlertTriangle } as const;

/** Icon on the left, number and label on the right. */
export default function StatTile({
  label,
  value,
  icon: Icon,
  href,
  hint,
  tone = "blue",
}: {
  label: string;
  value: string | number;
  icon: LucideIcon;
  href?: string;
  hint?: string;
  tone?: StatTone;
}) {
  const body = (
    <>
      <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${TONE_CLASS[tone]}`}>
        <Icon size={20} />
      </span>
      <div className="min-w-0">
        <p className="text-xl font-bold leading-tight tabular-nums text-brand-dark dark:text-white">{value}</p>
        <p className="mt-0.5 text-xs leading-snug text-brand-gray dark:text-white/60 sm:text-sm">
          {label}
          {hint && <span className="text-brand-gray/80 dark:text-white/40"> · {hint}</span>}
        </p>
      </div>
    </>
  );
  const className =
    "flex h-full flex-col gap-2.5 rounded-2xl border border-black/5 bg-white p-4 dark:border-white/10 dark:bg-brand-dark-2 sm:flex-row sm:items-center sm:gap-3";
  return href ? (
    <Link href={href} className={`${className} transition-shadow hover:shadow-md`}>
      {body}
    </Link>
  ) : (
    <div className={className}>{body}</div>
  );
}
