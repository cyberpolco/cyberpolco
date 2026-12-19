"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Mail } from "lucide-react";
import SubmitButton from "@/components/ui/SubmitButton";
import TurnstileWidget from "@/components/forms/TurnstileWidget";

export default function SubscribeForm() {
  const t = useTranslations("articles.subscribe");
  const locale = useLocale();
  const [status, setStatus] = useState<"idle" | "loading" | "success" | "error">("idle");
  const [turnstileToken, setTurnstileToken] = useState("");
  const captchaRequired = Boolean(process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(e.currentTarget).entries()) as Record<string, string>;
    setStatus("loading");
    try {
      const res = await fetch("/api/articles/subscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: data.email, website: data.website, turnstileToken, locale }),
      });
      if (!res.ok) throw new Error();
      setStatus("success");
    } catch {
      setStatus("error");
    }
  }

  return (
    <div className="rounded-2xl border border-black/5 bg-brand-dark-2/5 p-6">
      <div className="flex items-center gap-2">
        <Mail size={18} className="text-brand-blue" />
        <h2 className="text-lg font-semibold text-brand-dark">{t("title")}</h2>
      </div>
      <p className="mt-1 text-sm text-brand-gray">{t("body")}</p>

      {status === "success" ? (
        <p className="mt-4 rounded-lg bg-brand-blue/10 p-3 text-sm text-brand-dark">{t("success")}</p>
      ) : (
        <form onSubmit={handleSubmit} className="mt-4 space-y-3">
          <input type="text" name="website" tabIndex={-1} autoComplete="off" className="hidden" aria-hidden="true" />
          <div className="flex flex-col gap-3 sm:flex-row">
            <label htmlFor="subscribe-email" className="sr-only">
              {t("emailLabel")}
            </label>
            <input
              id="subscribe-email"
              type="email"
              name="email"
              required
              maxLength={200}
              autoComplete="email"
              placeholder={t("emailPlaceholder")}
              className="w-full rounded-full border border-black/10 bg-white px-4 py-2.5 outline-none focus:border-brand-blue"
            />
            <SubmitButton
              pending={status === "loading"}
              pendingLabel={t("sending")}
              disabled={captchaRequired && !turnstileToken}
              className="shrink-0"
            >
              {t("submit")}
            </SubmitButton>
          </div>
          <TurnstileWidget onVerify={setTurnstileToken} onExpire={() => setTurnstileToken("")} />
          {status === "error" && <p className="text-sm text-brand-red">{t("error")}</p>}
          <p className="text-xs text-brand-gray">{t("fineprint")}</p>
        </form>
      )}
    </div>
  );
}
