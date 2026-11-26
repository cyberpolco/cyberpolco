import NextLink from "next/link";
import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { getAcademyCourses } from "@/lib/db/academy";
import { getSettings } from "@/lib/db/settings";
import { formatUsdCents } from "@/lib/content/money";
import { courseHasFee, formatCoursePricing } from "@/lib/academy/pricing";
import { localeAlternates } from "@/lib/seo";
import RegistrationForm, { type RegistrationCourseOption } from "./_components/RegistrationForm";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: "fr" | "en" }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "academyRegister" });
  return { title: t("title"), alternates: localeAlternates("academy/register") };
}

export default async function AcademyRegisterPage({ params }: { params: Promise<{ locale: "fr" | "en" }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("academyRegister");
  const [courses, { academyRegistrationFeeCents }] = await Promise.all([getAcademyCourses(), getSettings()]);
  const feeLabel = formatUsdCents(academyRegistrationFeeCents);

  const options: RegistrationCourseOption[] = courses
    .map((c) => ({
      id: c.id,
      title: c[locale].title,
      description: c[locale].description,
      priceLabel: courseHasFee(c) ? formatCoursePricing(c) : t("free"),
    }))
    .sort((a, b) => a.title.localeCompare(b.title, locale));

  return (
    <div className="mx-auto max-w-3xl px-5 py-20 lg:px-8">
      <h1 className="text-4xl font-bold text-brand-dark">{t("title")}</h1>
      <p className="mt-3 text-lg text-brand-gray">{t("subtitle", { fee: feeLabel })}</p>
      <p className="mt-2 text-sm text-brand-gray">
        {t("existingStudentHint")}{" "}
        <NextLink href="/admin/login" className="font-semibold text-brand-red">
          {t("existingStudentLink")}
        </NextLink>
      </p>

      <div className="mt-10 rounded-2xl border border-black/5 p-7">
        <RegistrationForm courses={options} feeLabel={feeLabel} />
      </div>

      <p className="mt-6 text-sm text-brand-gray">
        <Link href="/contact" className="font-semibold text-brand-red">
          {t("contactUs")}
        </Link>
      </p>
    </div>
  );
}
