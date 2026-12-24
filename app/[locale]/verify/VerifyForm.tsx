import { useTranslations } from "next-intl";
import { redirect } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";

export default function VerifyForm({ locale, number = "" }: { locale: Locale; number?: string }) {
  const t = useTranslations("verify");

  async function check(formData: FormData) {
    "use server";
    const typed = String(formData.get("number") || "").trim().slice(0, 40);
    redirect({ href: typed ? `/verify/${encodeURIComponent(typed)}` : "/verify", locale });
  }

  return (
    <form action={check} className="mt-8 flex flex-col gap-3 sm:flex-row">
      <input
        name="number"
        defaultValue={number}
        required
        maxLength={40}
        aria-label={t("numberLabel")}
        placeholder="CPC-CERT-26-XXXXXX"
        className="w-full rounded-lg border border-black/10 px-4 py-3 font-mono uppercase placeholder:text-brand-gray/60"
      />
      <button type="submit" className="shrink-0 rounded-full bg-brand-red px-6 py-3 text-sm font-semibold text-white">
        {t("check")}
      </button>
    </form>
  );
}
