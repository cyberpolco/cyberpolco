"use client";

import { useRef } from "react";
import PasswordField from "@/app/admin/_components/PasswordField";
import NumberFields from "@/app/admin/_components/NumberFields";
import SubmitButton from "@/app/admin/_components/SubmitButton";
import ViewerLinkFields from "@/app/admin/users/_components/ViewerLinkFields";
import { createUserAction, updateUserAction } from "@/lib/actions/users";
import { splitPhone } from "@/lib/validation/phone";
import type { PublicUser } from "@/lib/db/users";
import type { StarlinkClientOption } from "@/lib/db/starlink";
import type { AcademyEnrollment } from "@/lib/db/academy";

const ERROR_MESSAGES: Record<string, string> = {
  length: "Temporary password must be at least 10 characters.",
  duplicate: "That email already has an account of this kind. One email can have one staff account and one client account.",
  "last-super-admin": "You can't remove the last remaining Super Admin.",
  "viewer-link": "Select the student or client this account belongs to.",
  phone: "Invalid phone number.",
  numbers: "Mobile money, SMS and WhatsApp numbers must be complete, e.g. +243991234567.",
  "not-on-whatsapp": "That WhatsApp number isn't on WhatsApp.",
};

const NUMBER_LABELS = {
  momoPhone: "Mobile money",
  momoPhoneHint: "Clients and students: filled in first when they pay. They can change it at each payment.",
  smsPhone: "SMS",
  smsPhoneHint: "For urgent messages by SMS.",
  whatsappPhone: "WhatsApp",
  whatsappPhoneHint: "They still have to turn WhatsApp notifications on themselves.",
};

export default function UserForm({
  user,
  error,
  starlinkClients,
  academyEnrollments,
}: {
  user?: PublicUser;
  error?: string;
  starlinkClients: StarlinkClientOption[];
  academyEnrollments: AcademyEnrollment[];
}) {
  const action = user ? updateUserAction : createUserAction;
  const emailInputRef = useRef<HTMLInputElement>(null);
  const nameInputRef = useRef<HTMLInputElement>(null);
  const { countryCode, localNumber } = splitPhone(user?.phone ?? null);

  return (
    <form action={action} className="space-y-4 rounded-2xl border border-black/5 dark:border-white/10 bg-white dark:bg-brand-dark-2 p-6">
      {user && <input type="hidden" name="id" value={user.id} />}

      <div>
        <label className="mb-1 block text-sm font-medium text-brand-dark dark:text-white">Full name</label>
        <input
          ref={nameInputRef}
          type="text"
          name="name"
          defaultValue={user?.name ?? ""}
          placeholder="Optional — shown in the admin header once set"
          className="w-full rounded-lg border border-black/10 dark:border-white/15 px-4 py-2.5 outline-none focus:border-brand-blue dark:bg-white/5 dark:text-white"
        />
      </div>

      <div>
        <label className="mb-1 block text-sm font-medium text-brand-dark dark:text-white">Email</label>
        <input
          ref={emailInputRef}
          type="email"
          name="email"
          defaultValue={user?.email}
          required
          className="w-full rounded-lg border border-black/10 dark:border-white/15 px-4 py-2.5 outline-none focus:border-brand-blue dark:bg-white/5 dark:text-white"
        />
      </div>

      <div>
        <label className="mb-1 block text-sm font-medium text-brand-dark dark:text-white">Phone number</label>
        <div className="flex gap-2">
          <input
            type="text"
            name="countryCode"
            defaultValue={countryCode}
            inputMode="numeric"
            className="w-20 rounded-lg border border-black/10 dark:border-white/15 px-3 py-2.5 outline-none focus:border-brand-blue dark:bg-white/5 dark:text-white"
          />
          <input
            type="text"
            name="localNumber"
            defaultValue={localNumber}
            placeholder="991234567"
            inputMode="numeric"
            className="w-full rounded-lg border border-black/10 dark:border-white/15 px-4 py-2.5 outline-none focus:border-brand-blue dark:bg-white/5 dark:text-white"
          />
        </div>
        <p className="mt-1 text-xs text-brand-gray dark:text-white/60">
          9 digits, without the leading 0. {user ? "Leave it empty to keep the current number. " : ""}
          Clients and students: the number in their client or student record is used instead.
        </p>
      </div>

      <fieldset className="space-y-4 rounded-xl border border-black/10 p-4 dark:border-white/15">
        <legend className="px-1 text-sm font-semibold text-brand-dark dark:text-white">Other numbers (optional)</legend>
        <p className="text-xs text-brand-gray dark:text-white/60">
          With the country code. Leave a box empty to use the main number.
        </p>
        <NumberFields numbers={user} main={user?.phone} labels={NUMBER_LABELS} />
      </fieldset>

      <ViewerLinkFields
        defaultRole={user?.role ?? "viewer"}
        defaultViewerType={user?.viewerType}
        defaultLinkedId={user?.linkedId}
        starlinkClients={starlinkClients}
        academyEnrollments={academyEnrollments}
        onLinkedEmailChange={(email) => {
          if (emailInputRef.current) emailInputRef.current.value = email;
        }}
        onLinkedNameChange={(name) => {
          if (nameInputRef.current) nameInputRef.current.value = name;
        }}
      />

      <PasswordField
        name="tempPassword"
        label={user ? "Set new temporary password" : "Temporary password"}
        required={!user}
        hint={
          user
            ? "Leave blank to keep the current password. Setting one forces a password change on next login."
            : "The user must change this password the first time they log in."
        }
      />

      {error && ERROR_MESSAGES[error] && (
        <p className="text-sm text-brand-red">{ERROR_MESSAGES[error]}</p>
      )}

      <SubmitButton pendingLabel={user ? "Saving..." : "Creating..."}>
        {user ? "Save changes" : "Create user"}
      </SubmitButton>
    </form>
  );
}
