import { describe, expect, it } from "vitest";
import { ROLES } from "@/lib/auth/roles";
import { mustAgreeToPolicy, SECURITY_POLICY_VERSION } from "./security-policy";

describe("mustAgreeToPolicy", () => {
  it("asks staff and teachers, never learners or clients", () => {
    expect(ROLES.filter((role) => mustAgreeToPolicy({ role }))).toEqual(ROLES.filter((r) => r !== "viewer"));
  });

  it("stops asking once the current version is agreed, and asks again for a new one", () => {
    expect(mustAgreeToPolicy({ role: "teacher", policyVersion: SECURITY_POLICY_VERSION })).toBe(false);
    expect(mustAgreeToPolicy({ role: "teacher", policyVersion: "0.9" })).toBe(true);
    expect(mustAgreeToPolicy({ role: "teacher", policyVersion: null })).toBe(true);
  });
});
