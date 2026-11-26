"use client";

import Link from "next/link";
import { useState } from "react";
import PortalRoleTabs from "./PortalRoleTabs";
import PasswordField from "./PasswordField";
import SignInButton from "./SignInButton";
import ErrorToast from "./ErrorToast";

type RoleContent = { subtitle: string; identifierLabel: string; errorInvalid: string; errorFormat: string };

export default function LoginCard({
  loginAction,
  error,
  errorMessages,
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
  errorMessages: { config?: string; "rate-limit"?: string };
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
  const [role, setRole] = useState(0);
  const content = roleContent[role];
  const errorMessage =
    error === "invalid"
      ? content.errorInvalid
      : error === "format"
        ? content.errorFormat
        : errorMessages[error as "config" | "rate-limit"];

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
            className="w-full rounded-lg border border-black/10 px-4 py-2.5 outline-none focus:border-brand-blue"
          />
        </div>
        <PasswordField label={password} showLabel={showPassword} hideLabel={hidePassword} />

        {error && errorMessage && <p className="text-sm text-brand-red">{errorMessage}</p>}
        <ErrorToast message={error ? errorMessage : undefined} />

        <SignInButton label={signIn} pendingLabel={signingIn} />
      </form>

      <p className="mt-4 text-center text-sm">
        <Link href={links.forgotPassword.href} className="font-medium text-brand-blue">
          {links.forgotPassword.label}
        </Link>
      </p>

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
    </>
  );
}
