// Extra questions on the public Academy registration form, beyond the fixed
// identity/contact/course fields. Adding one here is all it takes: the form
// renders it, the action validates it, and the answer is stored under its id
// in academyApplications.answers (jsonb — no migration needed). Ids must
// stay stable once used, since stored answers are keyed by them.
export type RegistrationQuestion =
  | {
      id: string;
      type: "text" | "textarea";
      required: boolean;
      label: { fr: string; en: string };
    }
  | {
      id: string;
      type: "select";
      required: boolean;
      label: { fr: string; en: string };
      options: { value: string; label: { fr: string; en: string } }[];
    };

export const ACADEMY_REGISTRATION_QUESTIONS: RegistrationQuestion[] = [];

const MAX_ANSWER_LENGTH = 2000;

// Returns the cleaned answers, or the id of the first question that failed.
export function parseRegistrationAnswers(
  raw: Record<string, unknown>,
  questions: RegistrationQuestion[] = ACADEMY_REGISTRATION_QUESTIONS
): { ok: true; answers: Record<string, string> } | { ok: false; questionId: string } {
  const answers: Record<string, string> = {};
  for (const q of questions) {
    const value = typeof raw[q.id] === "string" ? (raw[q.id] as string).trim() : "";
    if (!value) {
      if (q.required) return { ok: false, questionId: q.id };
      continue;
    }
    if (value.length > MAX_ANSWER_LENGTH) return { ok: false, questionId: q.id };
    if (q.type === "select" && !q.options.some((o) => o.value === value)) return { ok: false, questionId: q.id };
    answers[q.id] = value;
  }
  return { ok: true, answers };
}
