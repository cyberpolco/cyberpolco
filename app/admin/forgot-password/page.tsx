import Link from "next/link";
import type { Locale } from "@/i18n/routing";
import enMessages from "@/messages/en.json";
import frMessages from "@/messages/fr.json";
import { parseLoginTab } from "@/lib/auth/login-tabs";
import { getLoginLocale } from "@/lib/auth/login-locale";
import { requestPasswordResetAction } from "@/lib/actions/password-reset";
import AuthPageBackground from "@/app/admin/_components/AuthPageBackground";
import CaptchaSubmit from "@/app/admin/_components/CaptchaSubmit";

const MESSAGES: Record<Locale, { login: (typeof enMessages)["admin"]["login"]; reset: (typeof enMessages)["admin"]["passwordReset"] }> = {
  en: { login: enMessages.admin.login, reset: enMessages.admin.passwordReset },
  fr: { login: frMessages.admin.login, reset: frMessages.admin.passwordReset },
};

export default async function ForgotPasswordPage({
  searchParams,
}: {
  searchParams: Promise<{ sent?: string; error?: string; captcha?: string; tab?: string }>;
}) {
  const { sent, error, captcha, tab: tabParam } = await searchParams;
  const tab = parseLoginTab(tabParam);
  const { login, reset: t } = MESSAGES[await getLoginLocale()];

  return (
    <AuthPageBackground homeLabel={login.home}>
      <h1 className="font-display text-xl font-bold text-brand-dark">{t.forgotTitle}</h1>
      <p className="mt-1 text-sm text-brand-gray">{t.forgotSubtitle}</p>

      {sent === "1" ? (
        <p className="mt-6 rounded-lg bg-brand-blue/10 p-3 text-sm text-brand-dark">{t.sent}</p>
      ) : (
        <form action={requestPasswordResetAction} className="mt-6 space-y-4">
          <input type="hidden" name="tab" value={tab} />
          <div>
            <label htmlFor="reset-identifier" className="mb-1 block text-sm font-medium text-brand-dark">
              {t.identifierLabel}
            </label>
            <input
              id="reset-identifier"
              name="identifier"
              autoComplete="username"
              required
              className="w-full rounded-lg border border-black/10 px-4 py-2.5 outline-none focus:border-brand-blue"
            />
          </div>
          {error === "rate-limit" && <p className="text-sm text-brand-red">{t.errorRateLimit}</p>}
          {error === "captcha" && <p className="text-sm text-brand-red">{login.errorCaptcha}</p>}
          <CaptchaSubmit
            key={captcha ?? "first"}
            label={t.send}
            pendingLabel={t.sending}
            failedMessage={login.captchaFailed}
          />
        </form>
      )}

      <p className="mt-6 text-center text-sm">
        <Link href={`/admin/login?tab=${tab}`} className="font-medium text-brand-blue">
          {t.backToLogin}
        </Link>
      </p>
    </AuthPageBackground>
  );
}
