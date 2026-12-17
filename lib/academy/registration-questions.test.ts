import { describe, it, expect } from "vitest";
import { describeAnswers, parseRegistrationAnswers } from "./registration-questions";

const ADULT = {
  englishLevel: "beginner",
  goal: "work",
  languages: ["french", "lingala"],
  preferredTime: "evening",
  ageGroup: "26_40",
};
const MINOR = {
  ...ADULT,
  ageGroup: "13_17",
  guardianName: "Marie K.",
  guardianPhone: "0991234567",
  guardianConsent: "yes",
};

function form(values: Record<string, string | string[]>): FormData {
  const fd = new FormData();
  for (const [k, v] of Object.entries(values)) for (const one of [v].flat()) fd.append(k, one);
  return fd;
}

describe("parseRegistrationAnswers", () => {
  it("keeps several languages, trims text and drops empty optional answers", () => {
    expect(parseRegistrationAnswers(form({ ...ADULT, city: " Likasi ", occupation: "" }))).toEqual({
      ok: true,
      answers: { ...ADULT, languages: "french,lingala", city: "Likasi" },
    });
  });

  it("requires at least one language", () => {
    expect(parseRegistrationAnswers(form({ ...ADULT, languages: [] }))).toEqual({
      ok: false,
      questionIds: ["languages"],
    });
  });

  it("rejects values that aren't one of the options", () => {
    expect(parseRegistrationAnswers(form({ ...ADULT, goal: "x", languages: ["french", "y"] }))).toEqual({
      ok: false,
      questionIds: ["goal", "languages"],
    });
  });

  it("requires guardian details and consent for minors only", () => {
    expect(parseRegistrationAnswers(form({ ...ADULT, ageGroup: "under_13" }))).toEqual({
      ok: false,
      questionIds: ["guardianName", "guardianPhone", "guardianConsent"],
    });
    const minor = parseRegistrationAnswers(form(MINOR));
    expect(minor.ok && minor.answers.guardianPhone).toBe("+243991234567");
  });

  it("drops guardian details sent for an adult, and unknown fields", () => {
    const result = parseRegistrationAnswers(form({ ...MINOR, ageGroup: "18_25", isAdmin: "yes" }));
    expect(result.ok && Object.keys(result.answers).sort()).toEqual(Object.keys(ADULT).sort());
  });

  it("rejects an invalid guardian phone", () => {
    expect(parseRegistrationAnswers(form({ ...MINOR, guardianPhone: "12" }))).toEqual({
      ok: false,
      questionIds: ["guardianPhone"],
    });
  });
});

describe("describeAnswers", () => {
  const stored = { ...MINOR, languages: "french,lingala", city: "Likasi", occupation: "student", heardFrom: "friend" };
  const ids = (audience: "super_admin" | "teacher" | "learner") =>
    describeAnswers(stored, "en", audience).map((a) => a.id);

  it("shows teachers only what they need to teach", () => {
    expect(ids("teacher")).toEqual(["englishLevel", "goal", "languages", "preferredTime", "ageGroup"]);
  });

  it("hides internal answers from learners and nothing from super admins", () => {
    expect(ids("learner")).not.toContain("heardFrom");
    expect(ids("learner")).not.toContain("guardianConsent");
    expect(ids("super_admin").sort()).toEqual(Object.keys(stored).sort());
  });

  it("translates labels and values", () => {
    expect(describeAnswers({ languages: "french,english" }, "fr", "teacher")).toEqual([
      { id: "languages", label: "Langues parlées", value: "Français, Anglais" },
    ]);
  });
});
