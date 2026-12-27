import { describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { SECURITY_POLICY_VERSION } from "@/lib/policy/security-policy";
import { TERMS_VERSION } from "@/lib/policy/agreement";
import type { SessionPayload } from "@/lib/auth/session";

process.env.ADMIN_SESSION_SECRET = "test-secret";
vi.mock("next-intl/middleware", () => ({ default: () => () => new Response() }));
vi.mock("@/i18n/routing", () => ({ routing: {} }));

const { createSessionToken } = await import("@/lib/auth/session");
const { default: proxy } = await import("./proxy");

function visit(path: string, session: Partial<SessionPayload>, method = "GET") {
  const token = createSessionToken({
    userId: "u1",
    email: "a@example.com",
    role: "hr_recruiter",
    mustChangePassword: false,
    sessionVersion: 1,
    ...session,
  });
  const request = new NextRequest(`https://example.com${path}`, {
    method,
    headers: { cookie: `cp_admin_session=${token}` },
  });
  const location = proxy(request).headers.get("location");
  return location && new URL(location).pathname;
}

describe("security policy step", () => {
  it("holds staff and teachers there until they agree", () => {
    for (const role of ["super_admin", "hr_recruiter", "content_editor", "technician", "teacher"] as const) {
      expect(visit("/admin/dashboard", { role })).toBe("/admin/security-policy");
      expect(visit("/admin/security-policy", { role })).toBeNull();
      expect(visit("/admin/dashboard", { role, policyVersion: SECURITY_POLICY_VERSION })).toBeNull();
    }
  });

  it("comes after the password change", () => {
    expect(visit("/admin/security-policy", { mustChangePassword: true })).toBe("/admin/change-password");
    expect(visit("/admin/change-password", { mustChangePassword: true })).toBeNull();
  });

  it("holds learners at the terms, and Starlink clients nowhere", () => {
    const learner = { role: "viewer", viewerType: "academy_student" } as const;
    expect(visit("/admin/dashboard", learner)).toBe("/admin/terms");
    expect(visit("/admin/terms", learner)).toBeNull();
    expect(visit("/admin/dashboard", { ...learner, policyVersion: TERMS_VERSION })).toBeNull();
    expect(visit("/admin/dashboard", { role: "viewer", viewerType: "starlink_client" })).toBeNull();
  });

  it("doesn't lose a form being saved, and leaves viewers alone", () => {
    expect(visit("/admin/jobs/new", {}, "POST")).toBeNull();
    expect(visit("/admin/dashboard", { role: "viewer" })).toBeNull();
    expect(visit("/admin/security-policy", { role: "viewer" })).toBe("/admin/dashboard");
  });
});
