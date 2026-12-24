"use client";

import { useActionState, useState } from "react";
import SubmitButton from "@/app/admin/_components/SubmitButton";
import {
  issueCertificateAction,
  revokeCertificateAction,
  saveCertificateSettingsAction,
  setStudentTeacherAction,
  type CertificateFormState,
} from "@/lib/actions/certificates";
import type { CertificateSettings } from "@/lib/certificates/settings";

const FIELD =
  "w-full rounded-lg border border-black/10 px-3 py-2 text-sm dark:border-white/15 dark:bg-white/5 dark:text-white";
const LABEL = "mb-1 block text-sm font-medium text-brand-dark dark:text-white";

function Message({ state }: { state: CertificateFormState }) {
  if (!state) return null;
  return (
    <p role="status" className={`text-sm ${state.ok ? "text-status-good" : "text-status-critical"}`}>
      {state.message}
    </p>
  );
}

export function TeacherForm({
  enrollmentId,
  teachers,
  teacherId,
}: {
  enrollmentId: string;
  teachers: { id: string; name: string }[];
  teacherId: string | null;
}) {
  const [state, action] = useActionState(setStudentTeacherAction, null);
  return (
    <form action={action} className="space-y-2">
      <input type="hidden" name="enrollmentId" value={enrollmentId} />
      <label className={LABEL} htmlFor="certificate-teacher">
        Teacher
      </label>
      <div className="flex flex-wrap items-center gap-2">
        {/* key: shows the saved teacher once the page refreshes */}
        <select
          key={teacherId}
          id="certificate-teacher"
          name="teacherId"
          defaultValue={teacherId ?? ""}
          required
          className={`${FIELD} max-w-xs dark:bg-brand-dark-2`}
        >
          <option value="" disabled>
            Choose who teaches this student
          </option>
          {teachers.map((t) => (
            <option key={t.id} value={t.id}>
              {t.name}
            </option>
          ))}
        </select>
        <SubmitButton variant="subtle">Save teacher</SubmitButton>
      </div>
      <p className="text-xs text-brand-gray dark:text-white/60">
        Printed on the certificate. Someone missing? Their account needs a name (Users).
      </p>
      <Message state={state} />
    </form>
  );
}

export function IssueCertificateForm({
  enrollmentId,
  studentName,
  language: initialLanguage,
}: {
  enrollmentId: string;
  studentName: string;
  language: "fr" | "en";
}) {
  const [state, action] = useActionState(issueCertificateAction, null);
  const [name, setName] = useState(studentName);
  const [language, setLanguage] = useState<string>(initialLanguage);
  const preview = `/api/certificates/preview?${new URLSearchParams({ enrollment: enrollmentId, name, language })}`;

  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="enrollmentId" value={enrollmentId} />
      <label className="block">
        <span className={LABEL}>Name on the certificate</span>
        <input
          name="studentName"
          value={name}
          onChange={(e) => setName(e.target.value)}
          required
          maxLength={80}
          className={FIELD}
        />
        <span className="mt-1 block text-xs text-brand-gray dark:text-white/60">
          Check spelling and capitals: this can&apos;t be edited once issued.
        </span>
      </label>
      <label className="block">
        <span className={LABEL}>Language</span>
        <select
          name="language"
          value={language}
          onChange={(e) => setLanguage(e.target.value)}
          className={`${FIELD} max-w-xs dark:bg-brand-dark-2`}
        >
          <option value="fr">French</option>
          <option value="en">English</option>
          <option value="both">French and English (two pages)</option>
        </select>
      </label>
      <div className="flex flex-wrap items-center gap-3">
        <SubmitButton pendingLabel="Issuing...">Issue certificate</SubmitButton>
        <a
          href={preview}
          target="_blank"
          rel="noopener noreferrer"
          className="text-sm font-semibold text-brand-blue hover:underline"
        >
          Preview first
        </a>
      </div>
      <p className="text-xs text-brand-gray dark:text-white/60">The student is emailed a link to it straight away.</p>
      <Message state={state} />
    </form>
  );
}

export function RevokeCertificateForm({ certificateId }: { certificateId: string }) {
  const [state, action] = useActionState(revokeCertificateAction, null);
  return (
    <details>
      <summary className="cursor-pointer text-sm font-semibold text-brand-red">Cancel or correct</summary>
      <form action={action} className="mt-3 space-y-2">
        <input type="hidden" name="certificateId" value={certificateId} />
        <p className="text-xs text-brand-gray dark:text-white/60">
          The student loses access to this certificate, and its QR code will say it was revoked. This can&apos;t be
          undone. To correct a mistake, cancel it, then issue it again: it gets a new number.
        </p>
        <input
          name="reason"
          required
          maxLength={300}
          placeholder="Reason (only staff see this)"
          aria-label="Reason"
          className={FIELD}
        />
        <SubmitButton variant="subtle" pendingLabel="Cancelling...">
          Cancel this certificate
        </SubmitButton>
        <Message state={state} />
      </form>
    </details>
  );
}

const SETTINGS_FIELDS: { name: keyof CertificateSettings; label: string; placeholder?: string }[] = [
  { name: "companyName", label: "Official company name" },
  { name: "rccm", label: "RCCM number" },
  { name: "address", label: "Address" },
  { name: "email", label: "Email" },
  { name: "signatoryName", label: "Who signs for management", placeholder: "Full name" },
  { name: "signatoryTitleFr", label: "Their title in French", placeholder: "Cofondateur & Directeur Technique" },
  { name: "signatoryTitleEn", label: "Their title in English", placeholder: "Co-founder & Chief Technical Officer" },
];

export function CertificateSettingsForm({ settings }: { settings: CertificateSettings }) {
  const [state, action] = useActionState(saveCertificateSettingsAction, null);
  const [values, setValues] = useState(settings);
  return (
    <form action={action} className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        {SETTINGS_FIELDS.map(({ name, label, placeholder }) => (
          <label key={name} className="block">
            <span className={LABEL}>{label}</span>
            <input
              name={name}
              type={name === "email" ? "email" : "text"}
              value={values[name]}
              onChange={(e) => setValues({ ...values, [name]: e.target.value })}
              placeholder={placeholder}
              required
              maxLength={160}
              className={FIELD}
            />
          </label>
        ))}
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <SubmitButton>Save</SubmitButton>
        <a
          href="/api/certificates/preview"
          target="_blank"
          rel="noopener noreferrer"
          className="text-sm font-semibold text-brand-blue hover:underline"
        >
          See a sample with the saved details
        </a>
      </div>
      <Message state={state} />
    </form>
  );
}
