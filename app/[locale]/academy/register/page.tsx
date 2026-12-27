import NextLink from "next/link";
import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { getAcademyCourses, getEnrollmentByStudentId } from "@/lib/db/academy";
import { getReferrerByCode } from "@/lib/db/referrals";
import { getTeacherByCode } from "@/lib/db/teacher-links";
import { getIntakes } from "@/lib/db/intakes";
import { intakeName, intakeQuestion } from "@/lib/academy/intakes";
import { formatShortDate, todayIso } from "@/lib/starlink/billing";
import { getSettings } from "@/lib/db/settings";
import { formatUsdCents } from "@/lib/content/money";
import { whatsappOffered } from "@/lib/messaging/notify";
import { courseHasFee, formatCoursePricing } from "@/lib/academy/pricing";
import { localeAlternates } from "@/lib/seo";
import { linkPreview } from "@/lib/link-previews";
import RegistrationForm, { type RegistrationCourseOption } from "./_components/RegistrationForm";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: "fr" | "en" }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "academyRegister" });
  return { title: t("title"), alternates: localeAlternates("academy/register", locale), ...linkPreview("academy", locale, t("title")) };
}

export default async function AcademyRegisterPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: "fr" | "en" }>;
  searchParams: Promise<{ ref?: string; teacher?: string }>;
}) {
  const { locale } = await params;
  const { ref, teacher: teacherParam } = await searchParams;
  setRequestLocale(locale);
  const t = await getTranslations("academyRegister");
  const [courses, { academyRegistrationFeeCents }, intakes] = await Promise.all([
    getAcademyCourses(),
    getSettings(),
    getIntakes(),
  ]);
  const feeLabel = formatUsdCents(academyRegistrationFeeCents);
  const modeLabels = { self_paced: t("catalogModeShort.self_paced"), classroom: t("catalogModeShort.classroom") };

  // Refer-a-friend link: show who invited them (first name only) and carry
  // the code through the form. An unknown code is silently ignored.
  const referralCode = typeof ref === "string" ? ref.trim().toUpperCase().slice(0, 32) : "";
  const referrerStudentId = referralCode ? await getReferrerByCode(referralCode) : undefined;
  const referrer = referrerStudentId ? await getEnrollmentByStudentId(referrerStudentId) : undefined;

  // A teacher's registration link: the learner will be assigned to them.
  const teacherCode = typeof teacherParam === "string" ? teacherParam.trim().toUpperCase().slice(0, 32) : "";
  const teacher = await getTeacherByCode(teacherCode);

  const today = todayIso();
  const intakeChoice = (course: (typeof courses)[number]): RegistrationCourseOption["intake"] => {
    const question = intakeQuestion(course, intakes, today);
    return (
      question && {
        selfPaced: question.selfPaced,
        options: question.options.map((i) => ({
          id: i.id,
          label: t("intakeDates", {
            name: intakeName(i, locale),
            start: formatShortDate(i.startDate, locale),
            end: formatShortDate(i.endDate, locale),
          }),
        })),
      }
    );
  };

  const options: RegistrationCourseOption[] = courses
    .map((c) => ({
      id: c.id,
      title: c[locale].title,
      description: c[locale].description,
      priceLabel: courseHasFee(c) ? formatCoursePricing(c, modeLabels) : t("free"),
      asksProfile: c.collectsLearnerProfile,
      intake: intakeChoice(c),
    }))
    .sort((a, b) => a.title.localeCompare(b.title, locale));

  return (
    <div className="mx-auto max-w-3xl px-5 py-20 lg:px-8">
      {referrer && (
        <p className="mb-6 rounded-2xl bg-brand-blue/10 px-5 py-4 font-medium text-brand-dark">
          {t("referredBy", { name: referrer.studentName.split(/\s+/)[0] })}
        </p>
      )}
      {teacher && (
        <p className="mb-6 rounded-2xl bg-brand-blue/10 px-5 py-4 font-medium text-brand-dark">
          {t("teacherLink", { name: teacher.name })}
        </p>
      )}
      <h1 className="text-4xl font-bold text-brand-dark">{t("title")}</h1>
      <p className="mt-3 text-lg text-brand-gray">{t("subtitle", { fee: feeLabel })}</p>
      <p className="mt-2 text-sm text-brand-gray">
        {t("existingStudentHint")}{" "}
        <NextLink href="/admin/login" className="font-semibold text-brand-red">
          {t("existingStudentLink")}
        </NextLink>
      </p>

      <div className="mt-10 rounded-2xl border border-black/5 p-7">
        <RegistrationForm
          courses={options}
          feeLabel={feeLabel}
          offerWhatsapp={await whatsappOffered("client")}
          referralCode={referrer ? referralCode : undefined}
          teacherCode={teacher ? teacherCode : undefined}
        />
      </div>

      <p className="mt-6 text-sm text-brand-gray">
        <Link href={{ pathname: "/contact", query: { topic: "academy" } }} className="font-semibold text-brand-red">
          {t("contactUs")}
        </Link>
      </p>
    </div>
  );
}
