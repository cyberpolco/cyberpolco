import PasswordField from "@/app/admin/_components/PasswordField";
import SubmitButton from "@/app/admin/_components/SubmitButton";
import { changePasswordAction } from "@/lib/actions/auth";
import type { PortalMessages } from "@/lib/i18n/portal-messages";

export default function ChangePasswordForm({ error, t }: { error?: string; t: PortalMessages["auth"] }) {
  const toggle = { showLabel: t.showPassword, hideLabel: t.hidePassword };
  return (
    <form action={changePasswordAction} className="space-y-4">
      <PasswordField
        name="currentPassword"
        label={t.currentPassword}
        autoComplete="current-password"
        {...toggle}
      />
      <PasswordField name="newPassword" label={t.newPassword} autoComplete="new-password" {...toggle} />
      <PasswordField
        name="confirmPassword"
        label={t.confirmPassword}
        autoComplete="new-password"
        {...toggle}
      />

      {error === "current" && (
        <p className="text-sm text-brand-red">{t.errorCurrent}</p>
      )}
      {error === "length" && (
        <p className="text-sm text-brand-red">{t.errorLength}</p>
      )}
      {error === "mismatch" && (
        <p className="text-sm text-brand-red">{t.errorMismatch}</p>
      )}

      <SubmitButton pendingLabel={t.changing} className="w-full">
        {t.change}
      </SubmitButton>
    </form>
  );
}
