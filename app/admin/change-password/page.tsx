import AuthPageBackground from "@/app/admin/_components/AuthPageBackground";
import ChangePasswordForm from "./_components/ChangePasswordForm";
import { getLoginLocale } from "@/lib/auth/login-locale";
import { PORTAL_MESSAGES } from "@/lib/i18n/portal-messages";

export default async function ChangePasswordPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;
  // A sign-in step like the login page, so it follows the same language.
  const t = PORTAL_MESSAGES[await getLoginLocale()].auth;

  return (
    <AuthPageBackground homeLabel={t.home}>
      <h1 className="font-display text-xl font-bold text-brand-dark">{t.setPasswordTitle}</h1>
      <p className="mt-1 text-sm text-brand-gray">
        {t.setPasswordBody}
      </p>

      <div className="mt-6">
        <ChangePasswordForm error={error} t={t} />
      </div>
    </AuthPageBackground>
  );
}
