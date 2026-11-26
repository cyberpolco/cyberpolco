import { describe, it, expect } from "vitest";
import { parseRegistrationAnswers, type RegistrationQuestion } from "./registration-questions";

const QUESTIONS: RegistrationQuestion[] = [
  { id: "profession", type: "text", required: true, label: { fr: "Profession", en: "Profession" } },
  {
    id: "level",
    type: "select",
    required: false,
    label: { fr: "Niveau", en: "Level" },
    options: [
      { value: "beginner", label: { fr: "Débutant", en: "Beginner" } },
      { value: "advanced", label: { fr: "Avancé", en: "Advanced" } },
    ],
  },
];

describe("parseRegistrationAnswers", () => {
  it("keeps trimmed answers and drops empty optional ones", () => {
    expect(parseRegistrationAnswers({ profession: "  Nurse ", level: "" }, QUESTIONS)).toEqual({
      ok: true,
      answers: { profession: "Nurse" },
    });
  });

  it("rejects a missing required answer", () => {
    expect(parseRegistrationAnswers({ level: "beginner" }, QUESTIONS)).toEqual({ ok: false, questionId: "profession" });
  });

  it("rejects a select value that isn't one of its options", () => {
    expect(parseRegistrationAnswers({ profession: "Nurse", level: "expert" }, QUESTIONS)).toEqual({
      ok: false,
      questionId: "level",
    });
  });

  it("ignores fields that aren't questions", () => {
    expect(parseRegistrationAnswers({ profession: "Nurse", isAdmin: "yes" }, QUESTIONS)).toEqual({
      ok: true,
      answers: { profession: "Nurse" },
    });
  });
});
