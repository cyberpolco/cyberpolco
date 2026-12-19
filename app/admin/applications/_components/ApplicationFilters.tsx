"use client";

import { useMemo, useState } from "react";
import { Search, X } from "lucide-react";
import { STAGES, type Application, type Stage } from "@/lib/types/applications";

export type ApplicationFilterState = { query: string; job: string; stage: Stage | "" };

const EMPTY: ApplicationFilterState = { query: "", job: "", stage: "" };

function normalize(s: string) {
  return s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
}

/** True when the application matches every filter that is set. */
export function matchesApplicationFilters(app: Application, f: ApplicationFilterState): boolean {
  if (f.job && app.jobTitle !== f.job) return false;
  if (f.stage && app.stage !== f.stage) return false;
  const terms = normalize(f.query).split(/\s+/).filter(Boolean);
  if (terms.length === 0) return true;
  const haystack = normalize([app.name, app.email, app.phone, app.jobTitle, app.notes ?? ""].join(" "));
  return terms.every((t) => haystack.includes(t));
}

/** Filter state plus the filtered list, shared by the board and the list. */
export function useApplicationFilters(items: Application[]) {
  const [filters, setFilters] = useState<ApplicationFilterState>(EMPTY);
  const jobs = useMemo(
    () => Array.from(new Set(items.map((a) => a.jobTitle))).sort((a, b) => a.localeCompare(b)),
    [items]
  );
  const filtered = useMemo(() => items.filter((a) => matchesApplicationFilters(a, filters)), [items, filters]);
  return { filters, setFilters, jobs, filtered };
}

const inputClass =
  "rounded-lg border border-black/10 dark:border-white/15 bg-white dark:bg-brand-dark-2 px-3 py-2 text-sm text-brand-dark dark:text-white outline-none focus:border-brand-blue";

export default function ApplicationFilters({
  filters,
  onChange,
  jobs,
  shown,
  total,
  showStage = true,
}: {
  filters: ApplicationFilterState;
  onChange: (f: ApplicationFilterState) => void;
  jobs: string[];
  shown: number;
  total: number;
  showStage?: boolean;
}) {
  const active = filters.query !== "" || filters.job !== "" || filters.stage !== "";
  return (
    <div className="mb-4 flex flex-wrap items-center gap-2">
      <div className="relative min-w-56 flex-1">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-brand-gray dark:text-white/50" />
        <input
          type="search"
          value={filters.query}
          onChange={(e) => onChange({ ...filters, query: e.target.value })}
          placeholder="Search name, email, phone, notes…"
          aria-label="Search applications"
          className={`${inputClass} w-full pl-9`}
        />
      </div>
      <select
        value={filters.job}
        onChange={(e) => onChange({ ...filters, job: e.target.value })}
        aria-label="Filter by job"
        className={inputClass}
      >
        <option value="">All jobs</option>
        {jobs.map((j) => (
          <option key={j} value={j}>
            {j}
          </option>
        ))}
      </select>
      {showStage && (
        <select
          value={filters.stage}
          onChange={(e) => onChange({ ...filters, stage: e.target.value as Stage | "" })}
          aria-label="Filter by stage"
          className={inputClass}
        >
          <option value="">All stages</option>
          {STAGES.map((s) => (
            <option key={s.value} value={s.value}>
              {s.label}
            </option>
          ))}
        </select>
      )}
      {active && (
        <button
          type="button"
          onClick={() => onChange(EMPTY)}
          className="inline-flex items-center gap-1 rounded-lg px-3 py-2 text-sm font-medium text-brand-gray hover:text-brand-dark dark:text-white/60 dark:hover:text-white"
        >
          <X className="h-4 w-4" /> Clear
        </button>
      )}
      <span className="ml-auto text-xs text-brand-gray dark:text-white/60">
        {active ? `${shown} of ${total}` : `${total}`} application{total === 1 ? "" : "s"}
      </span>
    </div>
  );
}
