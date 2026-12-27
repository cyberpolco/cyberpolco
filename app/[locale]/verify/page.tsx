import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import type { Locale } from "@/i18n/routing";
import VerifyForm from "./VerifyForm";
import { linkPreview } from "@/lib/link-previews";

type Props = { params: Promise<{ locale: Locale }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "verify" });
  return { title: t("title"), robots: { index: false, follow: false }, ...linkPreview("verify", locale, t("title")) };
}

export default async function VerifyPage({ params }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("verify");

  return (
    <div className="mx-auto max-w-2xl px-5 py-20 lg:px-8">
      <h1 className="text-3xl font-bold text-brand-dark">{t("title")}</h1>
      <p className="mt-3 text-brand-gray">{t("intro")}</p>
      <VerifyForm locale={locale} />
    </div>
  );
}
