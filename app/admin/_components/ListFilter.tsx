"use client";

import { createContext, useContext, useMemo, useState } from "react";
import { Search, X } from "lucide-react";
import { filterItems, type FilterItemData } from "@/lib/utils/search";

export type ListFilterSelect = {
  /** The items' tag it looks at. */
  key: string;
  /** The choice that shows everything, e.g. "All statuses". */
  all: string;
  options: { value: string; label: string }[];
  /** Chosen when the page opens. */
  initial?: string;
};

const inputClass =
  "max-w-full rounded-lg border border-black/10 bg-white px-3 py-2 text-sm text-brand-dark outline-none focus:border-brand-blue dark:border-white/15 dark:bg-brand-dark-2 dark:text-white";

/** The state behind a FilterBar, for lists that draw their own rows. */
export function useListFilter(items: FilterItemData[], selects: ListFilterSelect[]) {
  const [query, setQuery] = useState("");
  const [chosen, setChosen] = useState<Record<string, string>>(() =>
    Object.fromEntries(selects.map((s) => [s.key, s.initial ?? ""]))
  );
  const visible = useMemo(() => filterItems(items, query, chosen), [items, query, chosen]);
  return { query, setQuery, chosen, setChosen, visible };
}

export function FilterBar({
  filter: { query, setQuery, chosen, setChosen },
  selects,
  placeholder,
  shown,
  total,
}: {
  filter: ReturnType<typeof useListFilter>;
  selects: ListFilterSelect[];
  placeholder: string;
  shown: number;
  total: number;
}) {
  const active = query !== "" || Object.values(chosen).some(Boolean);
  return (
    <div className="flex flex-wrap items-center gap-2">
      <div className="relative w-full sm:w-auto sm:min-w-64 sm:flex-1">
        <Search
          size={16}
          className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-brand-gray dark:text-white/50"
        />
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={placeholder}
          aria-label={placeholder}
          className={`${inputClass} w-full pl-9`}
        />
      </div>
      {selects
        .filter((s) => s.options.length > 0)
        .map((s) => (
          <select
            key={s.key}
            value={chosen[s.key]}
            onChange={(e) => setChosen({ ...chosen, [s.key]: e.target.value })}
            aria-label={s.all}
            className={inputClass}
          >
            <option value="">{s.all}</option>
            {s.options.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        ))}
      {active && (
        <button
          type="button"
          onClick={() => {
            setQuery("");
            setChosen(Object.fromEntries(selects.map((s) => [s.key, ""])));
          }}
          className="inline-flex items-center gap-1 rounded-lg px-3 py-2 text-sm font-medium text-brand-gray hover:text-brand-dark dark:text-white/60 dark:hover:text-white"
        >
          <X size={16} /> Clear
        </button>
      )}
      <span aria-live="polite" className="ml-auto text-xs text-brand-gray dark:text-white/60">
        {shown === total ? total : `${shown} of ${total}`}
      </span>
    </div>
  );
}

const VisibleIds = createContext<Set<string> | null>(null);

/**
 * Search and filters above a list drawn on the server: wrap the list in this
 * and each row or card in a FilterItem. `items` reaches the browser, so only
 * put in it what the page shows anyway.
 */
export default function ListFilter({
  items,
  selects = [],
  placeholder,
  children,
}: {
  items: FilterItemData[];
  selects?: ListFilterSelect[];
  placeholder: string;
  children: React.ReactNode;
}) {
  const filter = useListFilter(items, selects);
  if (items.length === 0) return children;
  return (
    <VisibleIds value={filter.visible}>
      <div className="mb-4">
        <FilterBar
          filter={filter}
          selects={selects}
          placeholder={placeholder}
          shown={filter.visible.size}
          total={items.length}
        />
      </div>
      {children}
      {filter.visible.size === 0 && (
        <p className="mt-4 text-center text-sm text-brand-gray dark:text-white/60">Nothing matches.</p>
      )}
    </VisibleIds>
  );
}

/** Hidden rather than removed: it may hold a form someone is filling in. */
export function FilterItem({
  id,
  as: Tag,
  className,
  children,
}: {
  id: string;
  as: "tr" | "div" | "section" | "li";
  className?: string;
  children: React.ReactNode;
}) {
  const visible = useContext(VisibleIds);
  return (
    <Tag hidden={visible ? !visible.has(id) : false} className={className}>
      {children}
    </Tag>
  );
}
