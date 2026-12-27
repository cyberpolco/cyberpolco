"use server";

import bcrypt from "bcryptjs";
import { hashPassword } from "@/lib/auth/password";
import { cookies } from "next/headers";
import { logActivity } from "@/lib/activity/log";
import { redirect } from "next/navigation";
import { getSession, leaveEndedSession } from "@/lib/auth/rbac";
import { PORTAL_LOCALE_COOKIE } from "@/lib/i18n/portal";
import { getUserById, updateUserPassword } from "@/lib/db/users";
import { mustAgreeToPolicy, SECURITY_POLICY_PATH } from "@/lib/policy/security-policy";
import {
  createSessionToken,
  ADMIN_COOKIE_NAME,
  ADMIN_SESSION_MAX_AGE_SECONDS,
} from "@/lib/auth/session";

const MIN_PASSWORD_LENGTH = 10;

export async function changePasswordAction(formData: FormData) {
  const session = await getSession();
  if (!session) return leaveEndedSession();

  const currentPassword = String(formData.get("currentPassword") || "");
  const newPassword = String(formData.get("newPassword") || "");
  const confirmPassword = String(formData.get("confirmPassword") || "");

  const user = await getUserById(session.userId);
  if (!user) return leaveEndedSession();

  const currentValid = await bcrypt.compare(currentPassword, user.passwordHash);
  if (!currentValid) {
    redirect("/admin/change-password?error=current");
  }
  if (newPassword.length < MIN_PASSWORD_LENGTH) {
    redirect("/admin/change-password?error=length");
  }
  if (newPassword !== confirmPassword) {
    redirect("/admin/change-password?error=mismatch");
  }

  const passwordHash = await hashPassword(newPassword);
  // Ends every session, so this device gets a new one below.
  const sessionVersion = await updateUserPassword(user.id, passwordHash, false);

  await logActivity(session, "password.changed");

  const token = createSessionToken({
    userId: user.id,
    email: user.email,
    role: user.role,
    mustChangePassword: false,
    viewerType: user.viewerType,
    linkedId: user.linkedId,
    sessionVersion,
    policyVersion: user.policyVersion,
  });
  const cookieStore = await cookies();
  cookieStore.set(ADMIN_COOKIE_NAME, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: ADMIN_SESSION_MAX_AGE_SECONDS,
  });

  redirect(mustAgreeToPolicy(user) ? SECURITY_POLICY_PATH : "/admin/dashboard");
}

export async function logoutAction() {
  const cookieStore = await cookies();
  cookieStore.delete(ADMIN_COOKIE_NAME);
  cookieStore.delete(PORTAL_LOCALE_COOKIE);
  redirect("/admin/login");
}
