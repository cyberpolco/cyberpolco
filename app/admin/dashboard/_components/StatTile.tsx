import Link from "next/link";
import type { LucideIcon } from "lucide-react";

const TONE_CLASS = {
  neutral: "text-brand-blue",
  good: "text-status-good",
  warning: "text-status-warning",
  critical: "text-status-critical",
} as const;

export default function StatTile({
  label,
  value,
  icon: Icon,
  href,
  hint,
  tone = "neutral",
}: {
  label: string;
  value: string | number;
  icon: LucideIcon;
  href?: string;
  hint?: string;
  tone?: keyof typeof TONE_CLASS;
}) {
  const body = (
    <>
      <Icon className={TONE_CLASS[tone]} size={20} />
      <p className="mt-3 text-2xl font-bold tabular-nums text-brand-dark dark:text-white">{value}</p>
      <p className="mt-0.5 text-sm text-brand-gray dark:text-white/60">{label}</p>
      {hint && <p className="mt-1 text-xs text-brand-gray/80 dark:text-white/40">{hint}</p>}
    </>
  );
  const className =
    "block rounded-2xl border border-black/5 dark:border-white/10 bg-white dark:bg-brand-dark-2 p-5";
  return href ? (
    <Link href={href} className={`${className} transition-shadow hover:shadow-md`}>
      {body}
    </Link>
  ) : (
    <div className={className}>{body}</div>
  );
}
