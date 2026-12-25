import { describe, expect, it } from "vitest";
import { availabilityText, languageNames, parseTeacherDetails, parseTeacherProfile, type TeacherDetails } from "./teacher-profile";

const NEW: TeacherDetails = { name: null, phone: null, qualifications: "" };
const CATALOG = ["ENGL26", "CYBS26"];
const parse = (data: FormData, current = NEW, ownChanges: string[] = []) =>
  parseTeacherProfile(data, current, ownChanges, CATALOG);

function form(fields: Record<string, string>, lists: { languages?: string[]; teaches?: string[]; days?: string[] } = {}) {
  const data = new FormData();
  for (const [k, v] of Object.entries({ name: "Ada Mbuyi", countryCode: "243", localNumber: "", ...fields })) data.set(k, v);
  for (const l of lists.languages ?? []) data.append("languages", l);
  for (const c of lists.teaches ?? ["ENGL26"]) data.append("teaches", c);
  for (const d of lists.days ?? []) data.append("availableDays", d);
  return data;
}

describe("parseTeacherProfile", () => {
  it("tidies the name and phone, and drops unknown languages", () => {
    const result = parse(form({ name: "  Ada   Mbuyi ", localNumber: "0991 234 567", sharePhone: "on" }, { languages: ["en", "xx", "fr"] }));
    expect(result).toMatchObject({
      ok: true,
      name: "Ada Mbuyi",
      phone: "+243991234567",
      profile: { languages: ["fr", "en"], sharePhone: true },
    });
  });

  it("needs a name, since it goes on certificates", () => {
    expect(parse(form({ name: "  " }))).toEqual({ ok: false, message: "Enter your full name." });
  });

  it("refuses a wrong phone number and a text that is too long", () => {
    expect(parse(form({ localNumber: "123" })).ok).toBe(false);
    expect(parse(form({ bio: "a".repeat(601) })).ok).toBe(false);
  });

  it("shares the phone only when asked, and never without a number", () => {
    expect(parse(form({ localNumber: "991234567" }))).toMatchObject({ profile: { sharePhone: false } });
    expect(parse(form({ sharePhone: "on" }))).toMatchObject({ phone: null, profile: { sharePhone: false } });
  });
});

describe("courses and availability", () => {
  it("takes one or more courses, only from the catalog", () => {
    expect(parse(form({}, { teaches: ["CYBS26", "FAKE99", "ENGL26"] }))).toMatchObject({ profile: { teaches: CATALOG } });
    expect(parse(form({}, { teaches: ["FAKE99"] }))).toMatchObject({ ok: false });
  });

  it("takes days in week order, with a time", () => {
    const result = parse(form({ availableFrom: "14:00", availableTo: "18:00" }, { days: ["fri", "mon", "xx"] }));
    expect(result).toMatchObject({ profile: { availableDays: ["mon", "fri"], availableFrom: "14:00", availableTo: "18:00" } });
    expect(result.ok && availabilityText(result.profile, "fr")).toBe("Lundi, Vendredi · 14:00 – 18:00");
  });

  it("refuses days without a time, a time without days, and an end before the start", () => {
    expect(parse(form({}, { days: ["mon"] })).ok).toBe(false);
    expect(parse(form({ availableFrom: "14:00", availableTo: "18:00" })).ok).toBe(false);
    expect(parse(form({ availableFrom: "18:00", availableTo: "14:00" }, { days: ["mon"] })).ok).toBe(false);
  });
});

describe("name, phone and qualifications", () => {
  const saved: TeacherDetails = { name: "Ada Mbuyi", phone: "+243991234567", qualifications: "MA" };
  const same = { name: "Ada Mbuyi", localNumber: "991234567", qualifications: "MA" };

  it("uses up only what the teacher really changed", () => {
    expect(parse(form(same), saved, [])).toMatchObject({ changed: [], profile: { ownChanges: [] } });
    expect(parse(form({ ...same, qualifications: "PhD" }), saved, ["name"])).toMatchObject({
      changed: ["qualifications"],
      profile: { qualifications: "PhD", ownChanges: ["name", "qualifications"] },
    });
  });

  it("ignores a second change, whatever the form sends", () => {
    const all = ["name", "phone", "qualifications"];
    const sent = form({ name: "Someone Else", localNumber: "812345678", qualifications: "None", bio: "Hello", sharePhone: "on" });
    expect(parse(sent, saved, all)).toMatchObject({
      ok: true,
      name: saved.name,
      phone: saved.phone,
      changed: [],
      profile: { qualifications: "MA", bio: "Hello", sharePhone: true, ownChanges: all },
    });
  });

  it("never limits an admin", () => {
    expect(parseTeacherDetails(form({ ...same, name: "Ada M. Mbuyi" }), saved)).toMatchObject({
      details: { name: "Ada M. Mbuyi" },
      changed: ["name"],
    });
  });
});

it("names languages in the reader's language", () => {
  expect(languageNames(["en", "fr"], "fr")).toBe("Français, Anglais");
});
