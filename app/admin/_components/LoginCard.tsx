"use client";

import Link from "next/link";
import { useState } from "react";
import PortalRoleTabs from "./PortalRoleTabs";
import PasswordField from "./PasswordField";
import CaptchaSubmit from "./CaptchaSubmit";
import SignInButton from "./SignInButton";
import ErrorToast from "./ErrorToast";

type RoleContent = {
  subtitle: string;
  identifierLabel: string;
  errorInvalid: string;
  errorFormat: string;
  // Signed in with the right password on another account type's tab.
  errorWrongTab?: string;
  placeholder?: string;
};

// Order matches the tabs: admin, client, student.
const ROLE_KEYS = ["admin", "client", "student"] as const;
// Same shape as lib/content/login-id-format.ts, as an HTML pattern (always
// case-sensitive there, so both cases are spelled out).
const STUDENT_LOGIN_ID_HTML_PATTERN = "[cC][pP][cC][aA][cC][0-9]{5,}@[cC][yY][bB][eE][rR][pP][oO][lL][cC][oO]\\.[cC][oO][mM]";

export default function LoginCard({
  loginAction,
  error,
  initialRole = 0,
  errorMessages,
  captcha,
  roleLabels,
  roleContent,
  password,
  showPassword,
  hidePassword,
  signIn,
  signingIn,
  notice,
  links,
}: {
  loginAction: (formData: FormData) => void;
  error?: string;
  initialRole?: number;
  errorMessages: { config?: string; "rate-limit"?: string; locked?: string; captcha?: string };
  // Set after several wrong passwords; `attempt` changes on every submit.
  captcha?: { attempt: string; failedMessage: string };
  roleLabels: [string, string, string];
  roleContent: [RoleContent, RoleContent, RoleContent];
  password: string;
  showPassword: string;
  hidePassword: string;
  signIn: string;
  signingIn: string;
  // e.g. "your password has been changed" after a reset.
  notice?: string;
  links: {
    forgotPassword: { href: string; label: string };
    newHere: string;
    register: { href: string; label: string }[];
  };
}) {
  const [role, setRole] = useState(initialRole);
  const content = roleContent[role];
  const errorMessage =
    error === "invalid"
      ? content.errorInvalid
      : error === "format"
        ? content.errorFormat
        : error === "wrong-tab"
          ? content.errorWrongTab ?? content.errorInvalid
          : errorMessages[error as "config" | "rate-limit" | "locked" | "captcha"];

  return (
    <>
      <p className="mt-1 text-center text-sm text-brand-gray">{content.subtitle}</p>

      <PortalRoleTabs
        adminLabel={roleLabels[0]}
        clientLabel={roleLabels[1]}
        studentLabel={roleLabels[2]}
        active={role}
        onChange={setRole}
      />

      {notice && <p className="mt-4 rounded-lg bg-brand-blue/10 p-3 text-center text-sm text-brand-dark">{notice}</p>}

      <form action={loginAction} className="mt-6 space-y-4">
        <input type="hidden" name="role" value={ROLE_KEYS[role]} />
        <div>
          <label htmlFor="login-identifier" className="mb-1 block text-sm font-medium text-brand-dark">
            {content.identifierLabel}
          </label>
          <input
            id="login-identifier"
            type="text"
            name="identifier"
            autoComplete="username"
            required
            placeholder={content.placeholder}
            pattern={ROLE_KEYS[role] === "student" ? STUDENT_LOGIN_ID_HTML_PATTERN : undefined}
            title={ROLE_KEYS[role] === "student" ? content.errorFormat : undefined}
            className="w-full rounded-lg border border-black/10 px-4 py-2.5 outline-none focus:border-brand-blue"
          />
        </div>
        <PasswordField label={password} showLabel={showPassword} hideLabel={hidePassword} />

        {error && errorMessage && <p className="text-sm text-brand-red">{errorMessage}</p>}
        <ErrorToast message={error ? errorMessage : undefined} />

        {captcha ? (
          <CaptchaSubmit
            key={captcha.attempt}
            label={signIn}
            pendingLabel={signingIn}
            failedMessage={captcha.failedMessage}
          />
        ) : (
          <SignInButton label={signIn} pendingLabel={signingIn} />
        )}
      </form>

      <p className="mt-4 text-center text-sm">
        <Link href={links.forgotPassword.href} className="font-medium text-brand-blue">
          {links.forgotPassword.label}
        </Link>
      </p>

      {/* Self-enrollment is for Academy students only: staff and Starlink
          clients get their accounts from us, so the tabs for them don't offer it. */}
      {ROLE_KEYS[role] === "student" && (
        <div className="mt-6 border-t border-black/5 pt-4 text-center text-sm text-brand-gray">
          <p>{links.newHere}</p>
          <div className="mt-2 flex flex-col items-center gap-1.5">
            {links.register.map((l) => (
              <Link key={l.href} href={l.href} className="font-semibold text-brand-red">
                {l.label}
              </Link>
            ))}
          </div>
        </div>
      )}
    </>
  );
}
