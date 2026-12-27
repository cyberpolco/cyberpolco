import type { ReactNode } from "react";

/** The logo badge as a page header: black with triangles, navy edge. */
export default function PageBanner({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle: string;
  /** Shown on the right on computers, underneath on phones. */
  children?: ReactNode;
}) {
  return (
    <header className="logo-surface flex flex-col gap-4 rounded-3xl border-4 border-brand-dark-2 p-6 text-white sm:flex-row sm:items-center sm:justify-between">
      <div className="min-w-0">
        <h1 className="text-2xl font-bold">{title}</h1>
        <p className="mt-1 text-brand-yellow">{subtitle}</p>
      </div>
      {children}
    </header>
  );
}
