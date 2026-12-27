import { describe, expect, it } from "vitest";
import { ROLES } from "@/lib/auth/roles";
import { pendingAgreement, TERMS_VERSION } from "./agreement";
import { SECURITY_POLICY_VERSION } from "./security-policy";

const learner = { role: "viewer", viewerType: "academy_student" } as const;

describe("pendingAgreement", () => {
  it("asks staff and teachers for the security policy", () => {
    for (const role of ROLES.filter((r) => r !== "viewer")) {
      expect(pendingAgreement({ role })?.path).toBe("/admin/security-policy");
      expect(pendingAgreement({ role, policyVersion: SECURITY_POLICY_VERSION })).toBeNull();
      expect(pendingAgreement({ role, policyVersion: "0.9" })).not.toBeNull();
    }
  });

  it("asks learners for the terms, and Starlink clients for nothing", () => {
    expect(pendingAgreement(learner)?.path).toBe("/admin/terms");
    expect(pendingAgreement({ ...learner, policyVersion: TERMS_VERSION })).toBeNull();
    expect(pendingAgreement({ role: "viewer", viewerType: "starlink_client" })).toBeNull();
  });

  it("never takes one document for the other", () => {
    expect(pendingAgreement({ ...learner, policyVersion: SECURITY_POLICY_VERSION })).not.toBeNull();
    expect(pendingAgreement({ role: "teacher", policyVersion: TERMS_VERSION })).not.toBeNull();
  });
});
