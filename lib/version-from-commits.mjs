// Works out the version from the labels at the start of commit messages:
//   feat!: raises the first number, feat: the middle one, fix: the last one,
//   chore: (nothing a user of the site would notice) raises none of them.
// The labels are added automatically: see scripts/version-label.mjs.
// Plain JavaScript because the git hooks run it directly, without a build.

// Counting starts after this commit; older ones have no labels.
export const BASE_VERSION = "0.2.0";
export const BASE_COMMIT = "a9dc55cf8f433eceb542d7a9eceb1f6934085076";

const LABEL = /^(feat|fix|chore)(\([^)]+\))?(!)?: /;

/**
 * @param {string} subject first line of a commit message
 * @returns {"major" | "minor" | "patch" | "none" | null} null when there is no label
 */
export function bumpFor(subject) {
  const match = LABEL.exec(subject);
  if (!match) return null;
  if (match[3]) return "major";
  if (match[1] === "feat") return "minor";
  return match[1] === "fix" ? "patch" : "none";
}

/**
 * @param {string[]} subjects oldest first
 * @param {string} [base]
 */
export function versionFrom(subjects, base = BASE_VERSION) {
  let [major, minor, patch] = base.split(".").map(Number);
  for (const subject of subjects) {
    const bump = bumpFor(subject);
    if (bump === "major") [major, minor, patch] = [major + 1, 0, 0];
    else if (bump === "minor") [minor, patch] = [minor + 1, 0];
    else if (bump === "patch") patch += 1;
  }
  return `${major}.${minor}.${patch}`;
}
