// No server code here: the course form uses it too.

/** While typing: keeps a "-" at the end, so the next word can follow it. */
export function typedSlug(input: string): string {
  return input
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "") // é -> e
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-/, "");
}

export function courseSlug(input: string): string {
  return typedSlug(input).replace(/-$/, "");
}

/** Two courses can't share a slug: the second gets -2, and so on. */
export function freeSlug(wanted: string, taken: Set<string>): string {
  const base = wanted || "course";
  let slug = base;
  for (let n = 2; taken.has(slug); n++) slug = `${base}-${n}`;
  return slug;
}
