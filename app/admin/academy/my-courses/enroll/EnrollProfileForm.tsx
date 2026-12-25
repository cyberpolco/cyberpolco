"use client";

import { useState } from "react";
import { selfEnrollAction } from "@/lib/actions/academy";
import { parseRegistrationAnswers } from "@/lib/academy/registration-questions";
import ProfileQuestionFields from "@/components/academy/ProfileQuestionFields";
import SubmitButton from "@/app/admin/_components/SubmitButton";

export default function EnrollProfileForm({
  courseId,
  intakeId,
  locale,
  text,
}: {
  courseId: string;
  // Picked on My Courses, checked again when this is sent.
  intakeId: string;
  locale: "fr" | "en";
  text: {
    required: string;
    invalid: string;
    privacy: string;
    privacyLink: string;
    submit: string;
    submitting: string;
  };
}) {
  const [errors, setErrors] = useState<Partial<Record<string, string>>>({});

  return (
    <form
      action={selfEnrollAction}
      noValidate
      onSubmit={(e) => {
        const formData = new FormData(e.currentTarget);
        const result = parseRegistrationAnswers(formData);
        if (result.ok) return;
        e.preventDefault();
        setErrors(
          Object.fromEntries(
            result.questionIds.map((id) => [id, String(formData.get(id) ?? "").trim() ? text.invalid : text.required])
          )
        );
      }}
      className="mt-6 space-y-5"
    >
      <input type="hidden" name="courseId" value={courseId} />
      <input type="hidden" name="intakeId" value={intakeId} />
      <ProfileQuestionFields
        locale={locale}
        errors={errors}
        onAnswer={(id) => setErrors((prev) => ({ ...prev, [id]: undefined }))}
      />
      <p className="text-xs text-brand-gray dark:text-white/60">
        {text.privacy}{" "}
        <a href={`/${locale}/privacy`} target="_blank" className="font-semibold text-brand-blue underline">
          {text.privacyLink}
        </a>
      </p>
      <SubmitButton pendingLabel={text.submitting}>{text.submit}</SubmitButton>
    </form>
  );
}
