import { getTranslations } from "next-intl/server";
import { BookOpen, Clock } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { getAcademyCourses } from "@/lib/db/academy";
import { getSettings } from "@/lib/db/settings";
import { offeredLearningModes } from "@/lib/academy/pricing";
import { formatUsdCents } from "@/lib/content/money";

/** The Academy's courses as managed at /admin/academy/courses, then the way to register. */
export default async function CourseCatalog({ locale }: { locale: "fr" | "en" }) {
  const [t, allCourses, { academyRegistrationFeeCents }] = await Promise.all([
    getTranslations("academyRegister"),
    getAcademyCourses(),
    getSettings(),
  ]);
  const courses = allCourses.sort((a, b) => a[locale].title.localeCompare(b[locale].title, locale));

  return (
    <section className="mt-16 lg:mt-20">
      {courses.length > 0 && (
        <>
          <h2 className="text-3xl font-bold text-brand-dark">
            {t("catalogTitle")}
          </h2>
          <p className="mt-2 max-w-2xl text-brand-gray">{t("catalogSubtitle")}</p>

          <ul className="mt-8 grid gap-6 md:grid-cols-2">
            {courses.map((course) => {
              const prices = offeredLearningModes(course);
              return (
                <li key={course.id} className="flex flex-col rounded-2xl border border-black/10 p-7">
                  <h3 className="text-xl font-semibold text-brand-dark">{course[locale].title}</h3>
                  {course[locale].description && (
                    <p className="mt-2 text-brand-gray">{course[locale].description}</p>
                  )}
                  {(course.modules.length > 0 || course.durationHours) && (
                    <p className="mt-4 flex flex-wrap gap-x-5 gap-y-1 text-sm text-brand-gray">
                      {course.modules.length > 0 && (
                        <span className="inline-flex items-center gap-1.5">
                          <BookOpen size={16} className="text-brand-blue" aria-hidden="true" />
                          {t("catalogModules", { count: course.modules.length })}
                        </span>
                      )}
                      {course.durationHours && (
                        <span className="inline-flex items-center gap-1.5">
                          <Clock size={16} className="text-brand-blue" aria-hidden="true" />
                          {t("catalogHours", { count: course.durationHours })}
                        </span>
                      )}
                    </p>
                  )}
                  <div className="mt-auto pt-6">
                    <dl className="space-y-2 border-t border-black/10 pt-5">
                      {prices.length === 0 ? (
                        <div className="flex items-baseline justify-between gap-4">
                          <dt className="text-sm text-brand-gray">{t("catalogPrice")}</dt>
                          <dd className="text-2xl font-bold text-brand-dark">{t("free")}</dd>
                        </div>
                      ) : (
                        prices.map(({ mode, feeCents }) => (
                          <div key={mode} className="flex items-baseline justify-between gap-4">
                            <dt className="text-sm text-brand-gray">{t(`catalogMode.${mode}`)}</dt>
                            <dd className="text-2xl font-bold text-brand-dark">{formatUsdCents(feeCents)}</dd>
                          </div>
                        ))
                      )}
                    </dl>
                  </div>
                </li>
              );
            })}
          </ul>
        </>
      )}

      <div className="mt-8 flex flex-col items-start gap-5 rounded-2xl border border-brand-blue/20 bg-brand-blue/5 p-8 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-lg font-semibold text-brand-dark">{t("trainingsCtaBody")}</p>
          <p className="mt-1 text-sm text-brand-gray">
            {t("catalogFeeNote", { fee: formatUsdCents(academyRegistrationFeeCents) })}
          </p>
        </div>
        <Link
          href="/academy/register"
          className="shrink-0 rounded-full bg-brand-blue px-6 py-3 text-sm font-semibold text-white"
        >
          {t("trainingsCta")}
        </Link>
      </div>
    </section>
  );
}
