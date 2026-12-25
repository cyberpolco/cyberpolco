"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { useToast } from "@/components/ui/toast";
import SubmitButton from "@/components/ui/SubmitButton";
import { uploadFileToBlob } from "@/lib/blob-client-upload";
import TurnstileWidget from "./TurnstileWidget";

export default function ApplicationForm({
  jobSlug,
  jobTitle,
  locale,
}: {
  jobSlug: string;
  jobTitle: string;
  locale: "fr" | "en";
}) {
  const t = useTranslations("contact");
  const [status, setStatus] = useState<"idle" | "loading" | "success" | "error">("idle");
  const [errorMsg, setErrorMsg] = useState("");
  const [turnstileToken, setTurnstileToken] = useState("");
  const captchaRequired = Boolean(process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY);
  const { push } = useToast();

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setStatus("loading");
    setErrorMsg("");

    const form = e.currentTarget;
    const formData = new FormData(form);
    formData.set("jobSlug", jobSlug);
    formData.set("jobTitle", jobTitle);
    formData.set("turnstileToken", turnstileToken);
    formData.set("locale", locale);

    const cv = formData.get("cv");
    formData.delete("cv");

    try {
      if (!(cv instanceof File) || cv.size === 0) {
        throw new Error(locale === "fr" ? "Un CV est requis." : "A CV file is required.");
      }
      const { url, fileName } = await uploadFileToBlob("cv", cv);
      formData.set("cvUrl", url);
      formData.set("cvFileName", fileName);

      const res = await fetch("/api/apply", { method: "POST", body: formData });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed");
      setStatus("success");
      push(
        locale === "fr"
          ? "Votre candidature a bien été envoyée."
          : "Your application has been submitted.",
        { variant: "success" }
      );
      form.reset();
    } catch (err) {
      setStatus("error");
      const message = err instanceof Error ? err.message : "Error";
      setErrorMsg(message);
      push(message || t("formError"), { variant: "error" });
    }
  }

  if (status === "success") {
    return (
      <div className="rounded-2xl border border-brand-blue/20 bg-brand-blue/5 p-6 text-brand-dark">
        {locale === "fr"
          ? "Merci ! Votre candidature a bien été envoyée."
          : "Thank you! Your application has been submitted."}
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4" encType="multipart/form-data">
      {/* Honeypot */}
      <input type="text" name="website" tabIndex={-1} autoComplete="off" className="hidden" />

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="apply-firstName" className="mb-1 block text-sm font-medium text-brand-dark">
            {locale === "fr" ? "Prénom" : "First name"}
          </label>
          <input
            id="apply-firstName"
            name="firstName"
            required
            maxLength={60}
            autoComplete="given-name"
            className="w-full rounded-lg border border-black/10 px-4 py-2.5 outline-none focus:border-brand-blue"
          />
        </div>
        <div>
          <label htmlFor="apply-lastName" className="mb-1 block text-sm font-medium text-brand-dark">
            {locale === "fr" ? "Nom" : "Surname (last name)"}
          </label>
          <input
            id="apply-lastName"
            name="lastName"
            required
            maxLength={60}
            autoComplete="family-name"
            className="w-full rounded-lg border border-black/10 px-4 py-2.5 outline-none focus:border-brand-blue"
          />
        </div>
      </div>
      <div>
        <label htmlFor="apply-middleName" className="mb-1 block text-sm font-medium text-brand-dark">
          {locale === "fr" ? "Postnom (optionnel)" : "Middle name (optional)"}
        </label>
        <input
          id="apply-middleName"
          name="middleName"
          maxLength={60}
          autoComplete="additional-name"
          className="w-full rounded-lg border border-black/10 px-4 py-2.5 outline-none focus:border-brand-blue"
        />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="apply-email" className="mb-1 block text-sm font-medium text-brand-dark">
            {t("formEmail")}
          </label>
          <input
            id="apply-email"
            type="email"
            name="email"
            required
            className="w-full rounded-lg border border-black/10 px-4 py-2.5 outline-none focus:border-brand-blue"
          />
        </div>
        <div>
          <label htmlFor="apply-phone" className="mb-1 block text-sm font-medium text-brand-dark">
            {locale === "fr" ? "Téléphone" : "Phone"}
          </label>
          <input
            id="apply-phone"
            name="phone"
            required
            className="w-full rounded-lg border border-black/10 px-4 py-2.5 outline-none focus:border-brand-blue"
          />
        </div>
      </div>
      <div>
        <label htmlFor="apply-cv" className="mb-1 block text-sm font-medium text-brand-dark">
          {locale === "fr" ? "CV (PDF ou DOCX, 5 Mo max)" : "CV/Resume (PDF or DOCX, max 5MB)"}
        </label>
        <input
          id="apply-cv"
          type="file"
          name="cv"
          accept=".pdf,.docx"
          required
          className="w-full rounded-lg border border-black/10 px-4 py-2 text-sm outline-none focus:border-brand-blue"
        />
      </div>
      <div>
        <label htmlFor="apply-message" className="mb-1 block text-sm font-medium text-brand-dark">
          {locale === "fr" ? "Message (optionnel)" : "Message (optional)"}
        </label>
        <textarea
          id="apply-message"
          name="message"
          rows={4}
          className="w-full rounded-lg border border-black/10 px-4 py-2.5 outline-none focus:border-brand-blue"
        />
      </div>

      <TurnstileWidget onVerify={setTurnstileToken} onExpire={() => setTurnstileToken("")} />

      {status === "error" && (
        <p className="text-sm text-brand-red">{errorMsg || t("formError")}</p>
      )}

      <SubmitButton
        pending={status === "loading"}
        disabled={captchaRequired && !turnstileToken}
        pendingLabel={t("formSubmitting")}
        className="w-full"
      >
        {locale === "fr" ? "Envoyer ma candidature" : "Submit application"}
      </SubmitButton>
    </form>
  );
}
