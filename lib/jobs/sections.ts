// The parts of a job offer, in the order they're shown. No runtime import of
// the database here: the admin form (a client component) uses this too.

export const JOB_SECTIONS = [
  "whoWeAre",
  "role",
  "benefits",
  "lookingFor",
  "requirements",
  "contract",
  "process",
  "howToApply",
] as const;
export type JobSection = (typeof JOB_SECTIONS)[number];
export type JobSections = Partial<Record<JobSection, string>>;

export const JOB_SECTION_TITLES: Record<"fr" | "en", Record<JobSection, string>> = {
  fr: {
    whoWeAre: "Qui sommes-nous",
    role: "Le poste",
    benefits: "Les avantages",
    lookingFor: "Profil recherché",
    requirements: "Exigences",
    contract: "Le contrat",
    process: "Processus de sélection",
    howToApply: "Comment postuler",
  },
  en: {
    whoWeAre: "Who we are",
    role: "The role",
    benefits: "The benefits",
    lookingFor: "Who we are looking for",
    requirements: "Requirements",
    contract: "The contract",
    process: "Selection process",
    howToApply: "How to apply",
  },
};

// Other titles used in offers written as one text, before there were sections.
const OLD_TITLES: Record<string, JobSection> = {
  "ce que vous gagnez": "benefits",
  "what you earn": "benefits",
  "équipement exigé": "requirements",
  "equipment required": "requirements",
  "le processus de sélection": "process",
};

const SECTION_BY_TITLE = new Map<string, JobSection>([
  ...Object.values(JOB_SECTION_TITLES).flatMap((titles) =>
    JOB_SECTIONS.map((key): [string, JobSection] => [titles[key].toLowerCase(), key])
  ),
  ...Object.entries(OLD_TITLES),
]);

type StoredText = { description?: string; sections?: JobSections };

/**
 * An offer's sections. One saved before they existed is split at its titles;
 * text above the first title comes back as `intro`.
 */
export function readJobText(content: StoredText): { intro: string; sections: JobSections } {
  if (content.sections) return { intro: content.description ?? "", sections: content.sections };

  const intro: string[] = [];
  const found = new Map<JobSection, string[]>();
  let current = intro;
  for (const line of (content.description ?? "").replace(/\r\n?/g, "\n").split("\n")) {
    // "EQUIPMENT REQUIRED (AT YOUR OWN COST)": the note stays, as a first line.
    const [, title, note] = /^\s*(.+?)\s*(?:\((.+)\))?\s*[:?]?\s*$/.exec(line) ?? [];
    const key = title && SECTION_BY_TITLE.get(title.toLowerCase());
    if (!key) {
      current.push(line);
      continue;
    }
    current = found.get(key) ?? [];
    found.set(key, current);
    if (note) current.push(`${note[0].toUpperCase()}${note.slice(1).toLowerCase()}.`);
  }
  const sections: JobSections = {};
  for (const [key, lines] of found) sections[key] = lines.join("\n").trim();
  return { intro: intro.join("\n").trim(), sections };
}

export type JobTextBlock = { type: "text"; text: string } | { type: "bullets" | "steps"; items: string[] };

/** "- " lines become bullets and "1. " lines numbered steps; the rest is text. */
export function jobTextBlocks(text: string): JobTextBlock[] {
  const blocks: JobTextBlock[] = [];
  for (const raw of text.replace(/\r\n?/g, "\n").split("\n")) {
    const line = raw.trim();
    if (!line) continue;
    const bullet = /^[-•*]\s+(.+)$/.exec(line);
    const step = /^\d+[.)]\s+(.+)$/.exec(line);
    if (!bullet && !step) {
      blocks.push({ type: "text", text: line });
      continue;
    }
    const type = bullet ? "bullets" : "steps";
    const item = (bullet ?? step)![1];
    const last = blocks.at(-1);
    if (last?.type === type) last.items.push(item);
    else blocks.push({ type, items: [item] });
  }
  return blocks;
}
