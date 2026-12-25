import { describe, expect, it } from "vitest";
import { ROLES } from "./roles";
import { tabOfUser } from "./login-tabs";

// The login page refuses the Client tab unless this says "client". So a
// teacher or learner gets in there only with a separate client account, which
// a super admin creates.
describe("tabOfUser", () => {
  it("never counts a staff account as a client", () => {
    for (const role of ROLES.filter((r) => r !== "viewer")) {
      expect(tabOfUser({ role, viewerType: null })).toBe("admin");
    }
  });

  it("never counts a learner as a client", () => {
    expect(tabOfUser({ role: "viewer", viewerType: "academy_student" })).toBe("student");
  });

  it("counts Starlink clients as clients", () => {
    expect(tabOfUser({ role: "viewer", viewerType: "starlink_client" })).toBe("client");
  });
});
