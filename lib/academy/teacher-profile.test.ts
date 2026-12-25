import { describe, expect, it } from "vitest";
import { languageNames, parseTeacherProfile } from "./teacher-profile";

function form(fields: Record<string, string>, languages: string[] = []) {
  const data = new FormData();
  for (const [k, v] of Object.entries({ name: "Ada Mbuyi", countryCode: "243", localNumber: "", ...fields })) data.set(k, v);
  for (const l of languages) data.append("languages", l);
  return data;
}

describe("parseTeacherProfile", () => {
  it("tidies the name and phone, and drops unknown languages", () => {
    const result = parseTeacherProfile(form({ name: "  Ada   Mbuyi ", localNumber: "0991 234 567", sharePhone: "on" }, ["en", "xx", "fr"]));
    expect(result).toMatchObject({
      ok: true,
      name: "Ada Mbuyi",
      phone: "+243991234567",
      profile: { languages: ["fr", "en"], sharePhone: true },
    });
  });

  it("needs a name, since it goes on certificates", () => {
    expect(parseTeacherProfile(form({ name: "  " }))).toEqual({ ok: false, message: "Enter your full name." });
  });

  it("refuses a wrong phone number and a text that is too long", () => {
    expect(parseTeacherProfile(form({ localNumber: "123" })).ok).toBe(false);
    expect(parseTeacherProfile(form({ bio: "a".repeat(601) })).ok).toBe(false);
  });

  it("shares the phone only when asked, and never without a number", () => {
    expect(parseTeacherProfile(form({ localNumber: "991234567" }))).toMatchObject({ profile: { sharePhone: false } });
    expect(parseTeacherProfile(form({ sharePhone: "on" }))).toMatchObject({ phone: null, profile: { sharePhone: false } });
  });
});

it("names languages in the reader's language", () => {
  expect(languageNames(["en", "fr"], "fr")).toBe("Français, Anglais");
});
