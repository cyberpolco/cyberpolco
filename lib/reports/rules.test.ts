import { describe, expect, it } from "vitest";
import { checkReport, reporterTypesFor } from "./rules";

const kits = [{ id: "k1" }];
const message = "No internet since Monday";

describe("reporterTypesFor", () => {
  it("keeps student reports for super admins", () => {
    expect(reporterTypesFor("super_admin")).toEqual(["student", "client"]);
    expect(reporterTypesFor("technician")).toEqual(["client"]);
    for (const role of ["teacher", "hr_recruiter", "content_editor", "viewer"] as const) {
      expect(reporterTypesFor(role)).toEqual([]);
    }
  });
});

describe("checkReport", () => {
  it("accepts a report about their own kit", () => {
    expect(checkReport("client", { category: "connection", subjectId: "k1", message }, kits)).toBeNull();
  });

  it("refuses someone else's kit, and a category of the other kind of account", () => {
    expect(checkReport("client", { category: "payment", subjectId: "other", message }, kits)).toBe("subject");
    expect(checkReport("client", { category: "lesson", subjectId: "", message }, kits)).toBe("category");
  });

  it("needs the kit for a connection problem only, and only when there are kits", () => {
    expect(checkReport("client", { category: "connection", subjectId: "", message }, kits)).toBe("subject");
    expect(checkReport("client", { category: "connection", subjectId: "", message }, [])).toBeNull();
    expect(checkReport("client", { category: "payment", subjectId: "", message }, kits)).toBeNull();
    expect(checkReport("student", { category: "lesson", subjectId: "", message }, kits)).toBeNull();
  });

  it("limits the length", () => {
    const of = (n: number) => checkReport("student", { category: "other", subjectId: "", message: "x".repeat(n) }, []);
    expect([of(9), of(10), of(1000), of(1001)]).toEqual(["short", null, null, "long"]);
  });
});
