import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { legalContent } from "@/lib/content/legal";
import { localeAlternates } from "@/lib/seo";
import LegalDocument from "@/components/legal/LegalDocument";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: "fr" | "en" }>;
}): Promise<Metadata> {
  const { locale } = await params;
  return {
    title: legalContent.refunds[locale].title,
    alternates: localeAlternates("refunds", locale),
  };
}

export default async function Page({ params }: { params: Promise<{ locale: "fr" | "en" }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("legal");

  return (
    <LegalDocument
      content={legalContent.refunds[locale]}
      lastUpdatedLabel={t("lastUpdated")}
      contentsLabel={t("contents")}
    />
  );
}
