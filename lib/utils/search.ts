function normalize(s: string) {
  return s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
}

/** The words to look for, without capitals or accents. */
export function searchWords(query: string): string[] {
  return normalize(query).split(/\s+/).filter(Boolean);
}

/** True when the text has every word of the query, in any order, ignoring capitals and accents. */
export function matchesSearch(query: string, text: string): boolean {
  const haystack = normalize(text);
  return searchWords(query).every((word) => haystack.includes(word));
}

export type FilterItemData = {
  id: string;
  /** What the search box looks in. */
  text: string;
  /** Value for each filter, by its key. A list matches any of its values. */
  tags?: Record<string, string | string[]>;
};

/** The ids matching the search and every filter that is set ("" = not set). */
export function filterItems(items: FilterItemData[], query: string, chosen: Record<string, string>): Set<string> {
  const set = Object.entries(chosen).filter(([, value]) => value);
  return new Set(
    items
      .filter((item) => set.every(([key, value]) => [item.tags?.[key] ?? []].flat().includes(value)))
      .filter((item) => matchesSearch(query, item.text))
      .map((item) => item.id)
  );
}
