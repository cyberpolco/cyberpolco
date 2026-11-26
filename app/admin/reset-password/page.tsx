import Link from "next/link";
import type { Locale } from "@/i18n/routing";
import enMessages from "@/messages/en.json";
import frMessages from "@/messages/fr.json";
import { getLoginLocale } from "@/lib/auth/login-locale";
import { findValidResetToken } from "@/lib/db/password-resets";
import { resetPasswordAction } from "@/lib/actions/password-reset";
import AuthPageBackground from "@/app/admin/_components/AuthPageBackground";
import PasswordField from "@/app/admin/_components/PasswordField";
import SubmitButton from "@/app/admin/_components/SubmitButton";

const MESSAGES: Record<Locale, { login: (typeof enMessages)["admin"]["login"]; reset: (typeof enMessages)["admin"]["passwordReset"] }> = {
  en: { login: enMessages.admin.login, reset: enMessages.admin.passwordReset },
  fr: { login: frMessages.admin.login, reset: frMessages.admin.passwordReset },
};

export default async function ResetPasswordPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string; error?: string }>;
}) {
  const { token, error } = await searchParams;
  const { login, reset: t } = MESSAGES[await getLoginLocale()];
  const valid = token ? !!(await findValidResetToken(token)) : false;

  return (
    <AuthPageBackground homeLabel={login.home}>
      <h1 className="font-display text-xl font-bold text-brand-dark">{t.resetTitle}</h1>

      {!valid || error === "expired" ? (
        <div className="mt-6">
          <p className="text-sm text-brand-red">{t.errorExpired}</p>
          <p className="mt-4 text-center text-sm">
            <Link href="/admin/forgot-password" className="font-medium text-brand-blue">
              {t.requestNew}
            </Link>
          </p>
        </div>
      ) : (
        <form action={resetPasswordAction} className="mt-6 space-y-4">
          <input type="hidden" name="token" value={token} />
          <PasswordField
            name="newPassword"
            label={t.newPassword}
            autoComplete="new-password"
            showLabel={login.showPassword}
            hideLabel={login.hidePassword}
          />
          <PasswordField
            name="confirmPassword"
            label={t.confirmPassword}
            autoComplete="new-password"
            showLabel={login.showPassword}
            hideLabel={login.hidePassword}
          />
          {error === "length" && <p className="text-sm text-brand-red">{t.errorLength}</p>}
          {error === "mismatch" && <p className="text-sm text-brand-red">{t.errorMismatch}</p>}
          <SubmitButton pendingLabel={t.saving} className="w-full">
            {t.save}
          </SubmitButton>
        </form>
      )}
    </AuthPageBackground>
  );
}
