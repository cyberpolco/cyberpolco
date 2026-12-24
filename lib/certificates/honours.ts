export type Honours = "distinction" | "high" | "highest";

export const HONOURS_LABELS: Record<Honours, { fr: string; en: string }> = {
  distinction: { fr: "Distinction", en: "Distinction" },
  high: { fr: "Grande distinction", en: "High Distinction" },
  highest: { fr: "La plus grande distinction", en: "Highest Distinction" },
};

/** Null below 70, and for courses without tests (no score). */
export function honoursFor(score: number | null): Honours | null {
  if (score === null || score < 70) return null;
  if (score >= 90) return "highest";
  return score >= 80 ? "high" : "distinction";
}
