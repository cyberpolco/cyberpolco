"use client";

import { useState, useTransition } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Lock, HandHeart, Loader2 } from "lucide-react";
import { Link, useRouter } from "@/i18n/navigation";
import { useToast } from "@/components/ui/toast";
import TurnstileWidget from "@/components/forms/TurnstileWidget";
import { submitDonationAction } from "@/lib/actions/donations";
import { PHONE_REGEX } from "@/lib/validation/phone";
import { DEFAULT_PRESET, DONATION_LIMITS, DONATION_PRESETS } from "@/lib/donations/limits";

type FieldName = "amount" | "firstName" | "lastName" | "email" | "phone";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MIN = DONATION_LIMITS.minCents / 100;
const MAX = DONATION_LIMITS.maxCents / 100;

// Same "+243828117710" shape as every other mobile money field.
function normalizePhone(value: string): string {
  const digits = value.replace(/\D/g, "");
  return digits ? `+${digits}` : "";
}

function usd(value: number, locale: string): string {
  return new Intl.NumberFormat(locale === "fr" ? "fr-FR" : "en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: Number.isInteger(value) ? 0 : 2,
  }).format(value);
}

export default function DonationForm({ offerWhatsapp }: { offerWhatsapp: boolean }) {
  const t = useTranslations("donate");
  const locale = useLocale() as "fr" | "en";
  const router = useRouter();
  const { push } = useToast();
  const [isPending, startTransition] = useTransition();

  const [preset, setPreset] = useState<number | "other">(DEFAULT_PRESET);
  const [custom, setCustom] = useState("");
  const [phone, setPhone] = useState("+243");
  const [messageLength, setMessageLength] = useState(0);
  const [errors, setErrors] = useState<Partial<Record<FieldName, string>>>({});
  const [turnstileToken, setTurnstileToken] = useState("");
  const captchaRequired = Boolean(process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY);

  const amount = preset === "other" ? Number(custom.replace(",", ".")) : preset;
  const amountValid = Number.isFinite(amount) && amount >= MIN && amount <= MAX && Math.round(amount * 100) === amount * 100;

  function clearError(field: FieldName) {
    setErrors((prev) => {
      if (!prev[field]) return prev;
      const next = { ...prev };
      delete next[field];
      return next;
    });
  }

  function validate(formData: FormData) {
    const next: Partial<Record<FieldName, string>> = {};
    if (!amountValid) next.amount = t("invalidAmount");
    for (const field of ["firstName", "lastName"] as const) {
      if (!String(formData.get(field) ?? "").trim()) next[field] = t("required");
    }
    if (!EMAIL_PATTERN.test(String(formData.get("email") ?? "").trim())) next.email = t("invalidEmail");
    if (!PHONE_REGEX.test(phone)) next.phone = t("invalidPhone");
    return next;
  }

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    const nextErrors = validate(formData);
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) {
      document.getElementById(`donate-${Object.keys(nextErrors)[0]}`)?.focus();
      return;
    }

    formData.set("amount", String(amount));
    formData.set("phone", phone);
    formData.set("locale", locale);
    formData.set("turnstileToken", turnstileToken);

    startTransition(async () => {
      const result = await submitDonationAction(formData);
      if (!result.ok) {
        push(t(`errors.${result.error}`), { variant: "error" });
        return;
      }
      if (result.paymentError) push(t(`errors.${result.paymentError}`), { variant: "error" });
      router.push(`/donate/${result.token}`);
    });
  }

  const inputClass = (field?: FieldName) =>
    `w-full rounded-xl border bg-white px-4 py-3 text-brand-dark outline-none transition-colors focus:border-brand-blue focus:ring-2 focus:ring-brand-blue/15 ${
      field && errors[field] ? "border-brand-red" : "border-black/10"
    }`;
  const labelClass = "mb-1.5 block text-sm font-medium text-brand-dark";
  const hintClass = "mt-1.5 text-xs text-brand-gray";
  const errorText = (field: FieldName) =>
    errors[field] ? (
      <p role="alert" className="mt-1.5 text-sm text-brand-red">
        {errors[field]}
      </p>
    ) : null;

  const chip = (active: boolean) =>
    `rounded-xl border-2 px-3 py-3 text-center text-base font-bold transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-blue/40 ${
      active
        ? "border-brand-red bg-brand-red text-white shadow-md shadow-brand-red/20"
        : "border-black/10 bg-white text-brand-dark hover:border-brand-red/40"
    }`;

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-7">
      {/* Honeypot — bots that fill hidden fields trip this */}
      <input type="text" name="website" tabIndex={-1} autoComplete="off" className="hidden" aria-hidden="true" />

      <fieldset>
        <legend className="text-sm font-semibold uppercase tracking-wide text-brand-blue">{t("amountLegend")}</legend>
        <div className="mt-3 grid grid-cols-3 gap-2.5 sm:grid-cols-6" role="radiogroup" aria-label={t("amountLegend")}>
          {DONATION_PRESETS.map((value) => (
            <button
              key={value}
              type="button"
              role="radio"
              aria-checked={preset === value}
              onClick={() => {
                setPreset(value);
                clearError("amount");
              }}
              className={chip(preset === value)}
            >
              {usd(value, locale)}
            </button>
          ))}
          <button
            type="button"
            role="radio"
            aria-checked={preset === "other"}
            onClick={() => {
              setPreset("other");
              setTimeout(() => document.getElementById("donate-amount")?.focus(), 0);
            }}
            className={chip(preset === "other")}
          >
            {t("otherAmount")}
          </button>
        </div>

        {preset === "other" && (
          <div className="mt-3">
            <label htmlFor="donate-amount" className="sr-only">
              {t("customAmountLabel")}
            </label>
            <div className="relative">
              <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-lg font-bold text-brand-gray">
                $
              </span>
              <input
                id="donate-amount"
                inputMode="decimal"
                value={custom}
                placeholder="20"
                onChange={(e) => {
                  setCustom(e.target.value.replace(/[^\d.,]/g, ""));
                  clearError("amount");
                }}
                className={`${inputClass("amount")} pl-9 text-lg font-bold`}
              />
            </div>
          </div>
        )}
        {errorText("amount")}
      </fieldset>

      <fieldset className="space-y-4">
        <legend className="text-sm font-semibold uppercase tracking-wide text-brand-blue">{t("detailsLegend")}</legend>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="donate-firstName" className={labelClass}>
              {t("firstName")}
            </label>
            <input
              id="donate-firstName"
              name="firstName"
              autoComplete="given-name"
              maxLength={100}
              onChange={() => clearError("firstName")}
              className={inputClass("firstName")}
            />
            {errorText("firstName")}
          </div>
          <div>
            <label htmlFor="donate-lastName" className={labelClass}>
              {t("lastName")}
            </label>
            <input
              id="donate-lastName"
              name="lastName"
              autoComplete="family-name"
              maxLength={100}
              onChange={() => clearError("lastName")}
              className={inputClass("lastName")}
            />
            {errorText("lastName")}
          </div>
        </div>

        <div>
          <label htmlFor="donate-email" className={labelClass}>
            {t("email")}
          </label>
          <input
            id="donate-email"
            name="email"
            type="email"
            autoComplete="email"
            maxLength={200}
            onChange={() => clearError("email")}
            className={inputClass("email")}
          />
          {errorText("email") ?? <p className={hintClass}>{t("emailHint")}</p>}
        </div>

        <div>
          <label htmlFor="donate-phone" className={labelClass}>
            {t("phone")}
          </label>
          <input
            id="donate-phone"
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            value={phone}
            placeholder="+243828117710"
            onChange={(e) => {
              setPhone(normalizePhone(e.target.value));
              clearError("phone");
            }}
            className={inputClass("phone")}
          />
          {errorText("phone") ?? <p className={hintClass}>{t("phoneHint")}</p>}
        </div>

        <div>
          <label htmlFor="donate-message" className={labelClass}>
            {t("message")}
          </label>
          <textarea
            id="donate-message"
            name="message"
            rows={3}
            maxLength={DONATION_LIMITS.messageMaxLength}
            onChange={(e) => setMessageLength(e.target.value.length)}
            className={inputClass()}
          />
          <p className={`${hintClass} flex justify-between gap-3`}>
            <span>{t("messageHint")}</span>
            <span className="tabular-nums">
              {messageLength}/{DONATION_LIMITS.messageMaxLength}
            </span>
          </p>
        </div>

        <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-black/10 p-4 transition-colors hover:border-brand-blue/40">
          <input type="checkbox" name="showOnWall" className="mt-0.5 h-5 w-5 flex-none accent-brand-red" />
          <span>
            <span className="block text-sm font-medium text-brand-dark">{t("showOnWall")}</span>
            <span className="mt-0.5 block text-xs text-brand-gray">{t("showOnWallHint")}</span>
          </span>
        </label>
        {offerWhatsapp && (
          <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-black/10 p-4 transition-colors hover:border-brand-blue/40">
            <input type="checkbox" name="whatsappOptIn" className="mt-0.5 h-5 w-5 flex-none accent-brand-red" />
            <span>
              <span className="block text-sm font-medium text-brand-dark">{t("whatsappOptIn")}</span>
              <span className="mt-0.5 block text-xs text-brand-gray">{t("whatsappOptInHint")}</span>
            </span>
          </label>
        )}
      </fieldset>

      <TurnstileWidget onVerify={setTurnstileToken} onExpire={() => setTurnstileToken("")} />

      <div>
        <button
          type="submit"
          disabled={isPending || (captchaRequired && !turnstileToken)}
          className="flex w-full items-center justify-center gap-2 rounded-full bg-brand-red px-6 py-4 text-base font-semibold text-white shadow-lg shadow-brand-red/25 transition-all hover:-translate-y-0.5 hover:shadow-xl disabled:translate-y-0 disabled:opacity-60"
        >
          {isPending ? <Loader2 size={20} className="animate-spin" /> : <HandHeart size={20} />}
          {isPending ? t("submitting") : t("submit", { amount: amountValid ? usd(amount, locale) : "" })}
        </button>
        <p className="mt-3 flex items-center justify-center gap-1.5 text-center text-xs text-brand-gray">
          <Lock size={12} /> {t("secureNote")}
        </p>
        <p className="mt-1 text-center text-xs text-brand-gray">
          {t("legalNote")}{" "}
          <Link href="/refunds" target="_blank" className="font-semibold text-brand-blue underline">
            {t("refundLink")}
          </Link>
          {" · "}
          <Link href="/privacy" target="_blank" className="font-semibold text-brand-blue underline">
            {t("privacyLink")}
          </Link>
        </p>
      </div>
    </form>
  );
}
