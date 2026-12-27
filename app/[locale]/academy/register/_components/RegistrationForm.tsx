"use client";

import { useState, useTransition } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Link, useRouter } from "@/i18n/navigation";
import { useToast } from "@/components/ui/toast";
import SubmitButton from "@/components/ui/SubmitButton";
import ProfileQuestionFields from "@/components/academy/ProfileQuestionFields";
import TurnstileWidget from "@/components/forms/TurnstileWidget";
import { submitAcademyRegistrationAction } from "@/lib/actions/registration";
import { parseRegistrationAnswers } from "@/lib/academy/registration-questions";
import { NO_INTAKE } from "@/lib/academy/intakes";
import { TERMS_VERSION } from "@/lib/policy/agreement";
import { PHONE_REGEX } from "@/lib/validation/phone";

export type RegistrationCourseOption = {
  id: string;
  title: string;
  description: string;
  priceLabel: string;
  asksProfile: boolean;
  // Null = nothing to choose. No options and not self-paced = nothing open.
  intake: { options: { id: string; label: string }[]; selfPaced: boolean } | null;
};

type FieldName = "firstName" | "lastName" | "email" | "phone" | "courseIds" | (string & {});

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Same "+243828117710" shape as the admin Pay dialog — see
// app/admin/_components/PayWithMobileMoneyButton.tsx.
function normalizePhone(value: string): string {
  const digits = value.replace(/\D/g, "");
  return digits ? `+${digits}` : "";
}

export default function RegistrationForm({
  courses,
  feeLabel,
  offerWhatsapp,
  referralCode,
  teacherCode,
}: {
  courses: RegistrationCourseOption[];
  feeLabel: string;
  offerWhatsapp: boolean;
  // From a refer-a-friend link (?ref=), already checked server-side.
  referralCode?: string;
  // From a teacher's registration link (?teacher=), already checked too.
  teacherCode?: string;
}) {
  const t = useTranslations("academyRegister");
  const locale = useLocale() as "fr" | "en";
  const router = useRouter();
  const { push } = useToast();
  const [isPending, startTransition] = useTransition();
  const [errors, setErrors] = useState<Partial<Record<FieldName, string>>>({});
  const [phone, setPhone] = useState("+243");
  const [chosenCourseIds, setChosenCourseIds] = useState<string[]>([]);
  const asksProfile = courses.some((c) => c.asksProfile && chosenCourseIds.includes(c.id));
  const [turnstileToken, setTurnstileToken] = useState("");
  const captchaRequired = Boolean(process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY);

  function clearError(field: FieldName) {
    setErrors((prev) => {
      if (!prev[field]) return prev;
      const next = { ...prev };
      delete next[field];
      return next;
    });
  }

  function validate(formData: FormData): Partial<Record<FieldName, string>> {
    const next: Partial<Record<FieldName, string>> = {};
    for (const field of ["firstName", "lastName"] as const) {
      if (!String(formData.get(field) ?? "").trim()) next[field] = t("required");
    }
    if (!EMAIL_PATTERN.test(String(formData.get("email") ?? "").trim())) next.email = t("invalidEmail");
    if (!PHONE_REGEX.test(phone)) next.phone = t("invalidPhone");
    if (formData.getAll("courseIds").length === 0) next.courseIds = t("chooseCourse");
    for (const c of courses) {
      const name = `intake_${c.id}`;
      if (c.intake && chosenCourseIds.includes(c.id) && !formData.get(name)) next[name] = t("required");
    }
    if (!formData.get("terms")) next.terms = t("termsRequired");
    const answers = parseRegistrationAnswers(formData, asksProfile ? undefined : []);
    if (!answers.ok) {
      for (const id of answers.questionIds) {
        next[id] = String(formData.get(id) ?? "").trim() ? t("invalidAnswer") : t("required");
      }
    }
    return next;
  }

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    const nextErrors = validate(formData);
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    formData.set("phone", phone);
    formData.set("locale", locale);
    formData.set("turnstileToken", turnstileToken);

    startTransition(async () => {
      const result = await submitAcademyRegistrationAction(formData);
      if (!result.ok) {
        push(t(`errors.${result.error}`), { variant: "error" });
        return;
      }
      if (result.paymentError) push(t(`errors.${result.paymentError}`), { variant: "error" });
      router.push(`/academy/register/${result.token}`);
    });
  }

  const inputClass = (field: FieldName) =>
    `w-full rounded-lg border px-4 py-2.5 outline-none focus:border-brand-blue ${
      errors[field] ? "border-brand-red" : "border-black/10"
    }`;
  const labelClass = "mb-1 block text-sm font-medium text-brand-dark";
  const errorText = (field: FieldName) =>
    errors[field] ? <p className="mt-1 text-sm text-brand-red">{errors[field]}</p> : null;

  if (courses.length === 0) {
    return <p className="text-brand-gray">{t("noCourses")}</p>;
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-5">
      {/* Honeypot field — bots that fill hidden fields trip this */}
      <input type="text" name="website" tabIndex={-1} autoComplete="off" className="hidden" />
      {referralCode && <input type="hidden" name="ref" value={referralCode} />}
      {teacherCode && <input type="hidden" name="teacher" value={teacherCode} />}

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="reg-firstName" className={labelClass}>
            {t("firstName")}
          </label>
          <input
            id="reg-firstName"
            name="firstName"
            autoComplete="given-name"
            onChange={() => clearError("firstName")}
            className={inputClass("firstName")}
          />
          {errorText("firstName")}
        </div>
        <div>
          <label htmlFor="reg-lastName" className={labelClass}>
            {t("lastName")}
          </label>
          <input
            id="reg-lastName"
            name="lastName"
            autoComplete="family-name"
            onChange={() => clearError("lastName")}
            className={inputClass("lastName")}
          />
          {errorText("lastName")}
        </div>
      </div>

      <div>
        <label htmlFor="reg-email" className={labelClass}>
          {t("email")}
        </label>
        <input
          id="reg-email"
          type="email"
          name="email"
          autoComplete="email"
          onChange={() => clearError("email")}
          className={inputClass("email")}
        />
        <p className="mt-1 text-xs text-brand-gray">{t("emailHint")}</p>
        {errorText("email")}
      </div>

      <div>
        <label htmlFor="reg-phone" className={labelClass}>
          {t("phone")}
        </label>
        <input
          id="reg-phone"
          type="tel"
          inputMode="tel"
          autoComplete="tel"
          value={phone}
          onChange={(e) => {
            setPhone(normalizePhone(e.target.value));
            clearError("phone");
          }}
          className={inputClass("phone")}
        />
        <p className="mt-1 text-xs text-brand-gray">{t("phoneHint")}</p>
        {errorText("phone")}
      </div>

      <fieldset>
        <legend className={labelClass}>{t("courses")}</legend>
        <p className="mb-3 text-xs text-brand-gray">{t("coursesHint")}</p>
        <div className="space-y-2">
          {courses.map((course) => {
            const { intake } = course;
            const closed = !!intake && intake.options.length === 0 && !intake.selfPaced;
            const intakeField = `intake_${course.id}`;
            return (
              <div
                key={course.id}
                className="rounded-lg border border-black/10 hover:border-brand-blue has-[:checked]:border-brand-blue has-[:checked]:bg-brand-blue/5"
              >
                <label
                  className={`flex items-start gap-3 p-4 ${closed ? "opacity-60" : "cursor-pointer"}`}
                >
                  <input
                    type="checkbox"
                    name="courseIds"
                    value={course.id}
                    disabled={closed}
                    onChange={(e) => {
                      const { checked } = e.currentTarget;
                      setChosenCourseIds((ids) => (checked ? [...ids, course.id] : ids.filter((id) => id !== course.id)));
                      clearError("courseIds");
                    }}
                    className="mt-1 h-4 w-4 shrink-0 accent-brand-blue"
                  />
                  <span className="min-w-0">
                    <span className="block font-semibold text-brand-dark">{course.title}</span>
                    {course.description && (
                      <span className="mt-0.5 block text-sm text-brand-gray line-clamp-2">{course.description}</span>
                    )}
                    <span className="mt-1 block text-xs font-medium text-brand-blue">{course.priceLabel}</span>
                  </span>
                </label>
                {closed && <p className="px-4 pb-4 text-sm text-brand-gray">{t("intakeNoneOpen")}</p>}
                {intake && !closed && chosenCourseIds.includes(course.id) && (
                  <div className="px-4 pb-4 sm:pl-11">
                    <label htmlFor={intakeField} className={labelClass}>
                      {t("intakeLabel")}
                    </label>
                    <select
                      id={intakeField}
                      name={intakeField}
                      defaultValue=""
                      onChange={() => clearError(intakeField)}
                      className={`${inputClass(intakeField)} bg-white`}
                    >
                      <option value="" disabled>
                        {t("intakeChoose")}
                      </option>
                      {intake.options.map((o) => (
                        <option key={o.id} value={o.id}>
                          {o.label}
                        </option>
                      ))}
                      {intake.selfPaced && <option value={NO_INTAKE}>{t("intakeSelfPaced")}</option>}
                    </select>
                    {errorText(intakeField)}
                  </div>
                )}
              </div>
            );
          })}
        </div>
        {errorText("courseIds")}
      </fieldset>

      {asksProfile && (
        <ProfileQuestionFields locale={locale} errors={errors} onAnswer={clearError} />
      )}

      {offerWhatsapp && (
        <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-black/10 p-4 transition-colors hover:border-brand-blue/40">
          <input type="checkbox" name="whatsappOptIn" className="mt-0.5 h-5 w-5 flex-none accent-brand-red" />
          <span>
            <span className="block text-sm font-medium text-brand-dark">{t("whatsappOptIn")}</span>
            <span className="mt-0.5 block text-xs text-brand-gray">{t("whatsappOptInHint")}</span>
          </span>
        </label>
      )}

      <div>
        <label
          className={`flex cursor-pointer items-start gap-3 rounded-xl border p-4 transition-colors hover:border-brand-blue/40 ${
            errors.terms ? "border-brand-red" : "border-black/10"
          }`}
        >
          <input
            type="checkbox"
            name="terms"
            value={TERMS_VERSION}
            required
            aria-invalid={!!errors.terms}
            onChange={() => clearError("terms")}
            className="mt-0.5 h-5 w-5 flex-none accent-brand-red"
          />
          <span>
            <span className="block text-sm font-medium text-brand-dark">
              {t.rich("termsAgree", {
                terms: (chunks) => (
                  <Link href="/terms" target="_blank" className="font-semibold text-brand-blue underline">
                    {chunks}
                  </Link>
                ),
                refunds: (chunks) => (
                  <Link href="/refunds" target="_blank" className="font-semibold text-brand-blue underline">
                    {chunks}
                  </Link>
                ),
              })}
            </span>
            <span className="mt-0.5 block text-xs text-brand-gray">{t("termsMinor")}</span>
          </span>
        </label>
        {errorText("terms")}
      </div>

      <p className="text-xs text-brand-gray">
        {t("privacyNotice")}{" "}
        <Link href="/privacy" target="_blank" className="font-semibold text-brand-blue underline">
          {t("privacyLink")}
        </Link>
      </p>

      <TurnstileWidget onVerify={setTurnstileToken} onExpire={() => setTurnstileToken("")} />

      <SubmitButton
        pending={isPending}
        disabled={captchaRequired && !turnstileToken}
        pendingLabel={t("submitting")}
        className="w-full sm:w-auto"
      >
        {t("submit", { fee: feeLabel })}
      </SubmitButton>
    </form>
  );
}
