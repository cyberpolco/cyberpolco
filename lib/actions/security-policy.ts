"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { logActivity } from "@/lib/activity/log";
import { getSession, leaveEndedSession } from "@/lib/auth/rbac";
import { ADMIN_COOKIE_NAME, ADMIN_SESSION_MAX_AGE_SECONDS, createSessionToken } from "@/lib/auth/session";
import { recordPolicyAgreement } from "@/lib/db/users";
import { isPolicyRole, SECURITY_POLICY_PATH, SECURITY_POLICY_VERSION } from "@/lib/policy/security-policy";

export async function agreeToSecurityPolicyAction(formData: FormData) {
  const session = await getSession();
  if (!session) return leaveEndedSession();
  if (session.mustChangePassword || !isPolicyRole(session.role)) redirect("/admin/dashboard");
  // The version they were shown, in case a newer one came out meanwhile.
  if (formData.get("agree") !== "on" || formData.get("version") !== SECURITY_POLICY_VERSION) {
    redirect(SECURITY_POLICY_PATH);
  }

  const isNew = await recordPolicyAgreement(session.userId, SECURITY_POLICY_VERSION);
  if (isNew) await logActivity(session, "policy.agreed", { details: `Version ${SECURITY_POLICY_VERSION}` });

  // proxy.ts only sees the cookie, so it has to say so too.
  const token = createSessionToken({ ...session, policyVersion: SECURITY_POLICY_VERSION });
  (await cookies()).set(ADMIN_COOKIE_NAME, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: ADMIN_SESSION_MAX_AGE_SECONDS,
  });
  redirect("/admin/dashboard");
}
