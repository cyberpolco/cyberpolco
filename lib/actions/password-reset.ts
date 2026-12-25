"use server";

import { clearLoginAttempts } from "@/lib/auth/login-lockout";
import { hashPassword } from "@/lib/auth/password";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { parseLoginTab, tabOfUser } from "@/lib/auth/login-tabs";
import { requestPasswordReset } from "@/lib/auth/password-reset";
import { consumeResetToken, findValidResetToken } from "@/lib/db/password-resets";
import { logActivity } from "@/lib/activity/log";
import { getUserById, updateUserPassword } from "@/lib/db/users";
import { TURNSTILE_FIELD, verifyTurnstileToken } from "@/lib/turnstile";
import { reportProblem } from "@/lib/problems/report";

// Same minimum as changePasswordAction (lib/actions/auth.ts).
const MIN_PASSWORD_LENGTH = 10;

export async function requestPasswordResetAction(formData: FormData) {
  const tab = parseLoginTab(formData.get("tab"));
  const ip = getClientIp(await headers());
  const rate = await checkRateLimit(`password-reset:${ip}`, 5, 15 * 60_000);
  if (!rate.success) redirect(`/admin/forgot-password?error=rate-limit&tab=${tab}&captcha=${Date.now()}`);

  // The value differs every time, so the page mounts a fresh check.
  if (!(await verifyTurnstileToken(String(formData.get(TURNSTILE_FIELD) || ""), ip))) {
    redirect(`/admin/forgot-password?error=captcha&tab=${tab}&captcha=${Date.now()}`);
  }

  try {
    await requestPasswordReset(String(formData.get("identifier") || ""), tab);
  } catch (err) {
    // Logged, not shown — the response must look the same whether or not
    // an account matched (see requestPasswordReset).
    console.error("Password reset request failed:", err);
    await reportProblem({
      key: "password.reset_email",
      severity: "urgent",
      title: "A password reset link couldn't be sent",
      details: "Someone asked for a reset link and didn't get it. If a customer writes about it, reset their password from the Users page.",
      link: "/admin/users",
    });
  }
  redirect(`/admin/forgot-password?sent=1&tab=${tab}`);
}

export async function resetPasswordAction(formData: FormData) {
  const token = String(formData.get("token") || "");
  const newPassword = String(formData.get("newPassword") || "");
  const confirmPassword = String(formData.get("confirmPassword") || "");
  const back = `/admin/reset-password?token=${encodeURIComponent(token)}`;

  if (!(await findValidResetToken(token))) redirect("/admin/reset-password?error=expired");
  if (newPassword.length < MIN_PASSWORD_LENGTH) redirect(`${back}&error=length`);
  if (newPassword !== confirmPassword) redirect(`${back}&error=mismatch`);

  const consumed = await consumeResetToken(token);
  if (!consumed) redirect("/admin/reset-password?error=expired");

  // They chose this password themselves, so no forced change on next login.
  await updateUserPassword(consumed.userId, await hashPassword(newPassword), false);
  await clearLoginAttempts(consumed.userId);
  const user = await getUserById(consumed.userId);
  await logActivity(user ? { userId: user.id, email: user.email, role: user.role } : null, "password.reset");
  redirect(`/admin/login?reset=1${user ? `&tab=${tabOfUser(user)}` : ""}`);
}
