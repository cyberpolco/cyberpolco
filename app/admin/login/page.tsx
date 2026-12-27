import { mustAgreeToPolicy, SECURITY_POLICY_PATH } from "@/lib/policy/security-policy";
import { redirect } from "next/navigation";
import { cookies, headers } from "next/headers";
import Image from "next/image";
import { attemptLogin, isValidLoginIdentifier } from "@/lib/auth/credentials";
import { parseLoginTab, tabOfUser } from "@/lib/auth/login-tabs";
import { isLoginId } from "@/lib/content/login-id-format";
import { ensureBootstrapSuperAdmin } from "@/lib/auth/bootstrap";
import { touchLastLogin } from "@/lib/db/users";
import { createSessionToken, ADMIN_COOKIE_NAME, ADMIN_SESSION_MAX_AGE_SECONDS } from "@/lib/auth/session";
import { logActivity } from "@/lib/activity/log";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { TURNSTILE_FIELD, verifyTurnstileToken } from "@/lib/turnstile";
import type { Locale } from "@/i18n/routing";
import { getLoginLocale } from "@/lib/auth/login-locale";
import enMessages from "@/messages/en.json";
import frMessages from "@/messages/fr.json";
import AuthPageBackground from "@/app/admin/_components/AuthPageBackground";
import LoginCard from "@/app/admin/_components/LoginCard";

const LOGIN_MESSAGES: Record<Locale, (typeof enMessages)["admin"]["login"]> = {
  en: enMessages.admin.login,
  fr: frMessages.admin.login,
};


async function login(formData: FormData) {
  "use server";

  const identifier = String(formData.get("identifier") || "").trim();
  const password = String(formData.get("password") || "");

  const ip = getClientIp(await headers());
  // Generous on purpose: mobile carriers put many customers behind one IP, so
  // a low limit locks out people who never mistyped anything. Guessing at one
  // account is stopped by the per-account limit in attemptLogin instead.
  const rate = await checkRateLimit(`admin-login:${ip}`, 30, 5 * 60_000);
  if (!rate.success) {
    redirect("/admin/login?error=rate-limit");
  }

  await ensureBootstrapSuperAdmin();

  // The Student tab only takes the cpcac…@cyberpolco.com login ID; the
  // `role` field is just which tab was showing (students are held to the same
  // rule on every tab in attemptLogin).
  const role = String(formData.get("role") || "");
  if (role === "student" ? !isLoginId("ac", identifier) : !isValidLoginIdentifier(identifier)) {
    redirect(`/admin/login?error=format${role === "student" ? "&tab=student" : ""}`);
  }

  const tabParam = role === "student" ? "&tab=student" : role === "client" ? "&tab=client" : "";
  const result = await attemptLogin(identifier, password, parseLoginTab(role), () =>
    verifyTurnstileToken(String(formData.get(TURNSTILE_FIELD) || ""), ip)
  );
  if (result.status !== "ok") {
    // What was typed isn't recorded: it may be a password in the wrong box.
    if (result.status !== "captcha") {
      await logActivity(null, result.status === "locked" ? "login.locked" : "login.failed", {
        target: result.account?.email,
        targetId: result.account?.id,
      });
    }
    const showCaptcha = result.status === "captcha" || (result.status === "invalid" && result.showCaptcha);
    // The value differs every time, so the page mounts a fresh check.
    const captchaParam = showCaptcha ? `&captcha=${Date.now()}` : "";
    redirect(`/admin/login?error=${result.status}${tabParam}${captchaParam}`);
  }
  const { user } = result;

  // Each tab only signs in its own kind of account: Admin is staff only
  // (never a learner or Starlink client), Client is Starlink clients only.
  // Checked after the password, so it reveals nothing to a guesser.
  const actor = { userId: user.id, email: user.email, role: user.role };
  const wrongTab = { target: user.email, targetId: user.id, details: "Right password, wrong tab" };
  if ((role === "admin" || role === "") && user.role === "viewer") {
    await logActivity(null, "login.failed", wrongTab);
    redirect("/admin/login?error=wrong-tab");
  }
  if (role === "client" && tabOfUser(user) !== "client") {
    await logActivity(null, "login.failed", wrongTab);
    redirect("/admin/login?error=wrong-tab&tab=client");
  }

  let token: string;
  try {
    token = createSessionToken({
      userId: user.id,
      email: user.email,
      role: user.role,
      mustChangePassword: user.mustChangePassword,
      viewerType: user.viewerType,
      linkedId: user.linkedId,
      sessionVersion: user.sessionVersion,
      policyVersion: user.policyVersion,
    });
  } catch {
    redirect("/admin/login?error=config");
  }

  const cookieStore = await cookies();
  cookieStore.set(ADMIN_COOKIE_NAME, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: ADMIN_SESSION_MAX_AGE_SECONDS,
  });

  await touchLastLogin(user.id);
  await logActivity(actor, "login.success");

  if (user.mustChangePassword) redirect("/admin/change-password");
  redirect(mustAgreeToPolicy(user) ? SECURITY_POLICY_PATH : "/admin/dashboard");
}

export default async function AdminLoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; reset?: string; tab?: string; captcha?: string; ended?: string }>;
}) {
  const { error, reset, tab, captcha, ended } = await searchParams;
  const locale = await getLoginLocale();
  const t = LOGIN_MESSAGES[locale];
  const errorMessages = {
    config: t.errorConfig,
    "rate-limit": t.errorRateLimit,
    locked: t.errorLocked,
    captcha: t.errorCaptcha,
  };

  return (
    <AuthPageBackground homeLabel={t.home}>
      <div className="flex flex-col items-center text-center">
        <Image
          src="/images/logo-mark.png"
          alt="Cyber PolCo"
          width={64}
          height={64}
          className="mb-3 object-contain"
        />
        <h1 className="font-display text-xl font-bold text-brand-dark">{t.title}</h1>
      </div>

      <LoginCard
        loginAction={login}
        error={error}
        initialRole={tab === "student" ? 2 : tab === "client" ? 1 : 0}
        errorMessages={errorMessages}
        captcha={captcha ? { attempt: captcha, failedMessage: t.captchaFailed } : undefined}
        roleLabels={[t.roleAdmin, t.roleClient, t.roleStudent]}
        roleContent={[t.roles.admin, t.roles.client, t.roles.student]}
        password={t.password}
        showPassword={t.showPassword}
        hidePassword={t.hidePassword}
        signIn={t.signIn}
        signingIn={t.signingIn}
        notice={reset === "1" ? t.resetDone : ended === "1" ? t.sessionEnded : undefined}
        links={{
          forgotPassword: { href: "/admin/forgot-password", label: t.forgotPassword },
          newHere: t.newHere,
          register: [{ href: `/${locale}/academy/register`, label: t.registerCourse }],
        }}
      />
    </AuthPageBackground>
  );
}
