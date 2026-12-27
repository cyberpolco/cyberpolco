"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { logActivity } from "@/lib/activity/log";
import { getSession, leaveEndedSession } from "@/lib/auth/rbac";
import { ADMIN_COOKIE_NAME, ADMIN_SESSION_MAX_AGE_SECONDS, createSessionToken } from "@/lib/auth/session";
import { recordPolicyAgreement } from "@/lib/db/users";
import { agreementFor } from "@/lib/policy/agreement";

/** Staff and teachers: the security policy. Learners: the terms of use. */
export async function agreeAction(formData: FormData) {
  const session = await getSession();
  if (!session) return leaveEndedSession();
  const agreement = agreementFor(session);
  if (session.mustChangePassword || !agreement) redirect("/admin/dashboard");
  // The version they were shown, in case a newer one came out meanwhile.
  if (formData.get("agree") !== "on" || formData.get("version") !== agreement.version) redirect(agreement.path);

  const isNew = await recordPolicyAgreement(session.userId, agreement.version);
  if (isNew) await logActivity(session, agreement.activity, { details: `Version ${agreement.version}` });

  // proxy.ts only sees the cookie, so it has to say so too.
  const token = createSessionToken({ ...session, policyVersion: agreement.version });
  (await cookies()).set(ADMIN_COOKIE_NAME, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: ADMIN_SESSION_MAX_AGE_SECONDS,
  });
  redirect("/admin/dashboard");
}
