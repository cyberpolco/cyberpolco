import type { ReactNode } from "react";

// Shared by the learner's and the teacher's profile pages, so they look alike.

export const profileCard =
  "rounded-2xl border border-black/5 bg-white p-4 dark:border-white/10 dark:bg-brand-dark-2";

/** Round initials, name and a line under it. */
export function ProfileHeader({ name, line }: { name: string; line: string }) {
  const initials = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join("");
  return (
    <div className="logo-surface mt-5 flex items-center gap-4 rounded-3xl border-4 border-brand-dark-2 p-5">
      <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-brand-red text-xl font-bold text-white">
        {initials}
      </span>
      <div className="min-w-0">
        <p className="truncate text-lg font-semibold text-white">{name}</p>
        <p className="text-sm text-brand-yellow">{line}</p>
      </div>
    </div>
  );
}

/** The details, next to each other when there's room, with thin lines between them. */
export function ProfileRows({ children, className }: { children: ReactNode; className: string }) {
  return (
    <dl
      className={`flex flex-wrap gap-px overflow-hidden rounded-2xl border border-black/5 bg-[#f1f1f2] dark:border-white/10 dark:bg-[#444966] ${className}`}
    >
      {children}
    </dl>
  );
}

// Label above value, so long emails wrap instead of overflowing on phones.
export function ProfileRow({ icon, label, value }: { icon: ReactNode; label: string; value: string }) {
  return (
    <div className="flex min-w-0 grow basis-72 items-start gap-3 bg-white px-4 py-3 dark:bg-brand-dark-2">
      <span className="mt-0.5 text-brand-blue">{icon}</span>
      <div className="min-w-0">
        <dt className="text-xs text-brand-gray dark:text-white/60">{label}</dt>
        <dd className="break-words font-medium text-brand-dark dark:text-white">{value}</dd>
      </div>
    </div>
  );
}
