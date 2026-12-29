import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { Briefcase, MapPin } from "lucide-react";
import { getOpenJobs } from "@/lib/db/jobs";
import { getBlock } from "@/lib/content/blocks";
import { localeAlternates } from "@/lib/seo";
import { linkPreview } from "@/lib/link-previews";
import { SITE_TIME_ZONE } from "@/lib/utils/date-format";

// Offers open and close at a set time, with no edit to refresh this page.
export const revalidate = 300;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: "fr" | "en" }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "careers" });
  return {
    title: t("title"),
    description: t("subtitle"),
    alternates: localeAlternates("careers", locale),
    ...linkPreview("careers", locale, t("title")),
  };
}

export default async function CareersPage({
  params,
}: {
  params: Promise<{ locale: "fr" | "en" }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("careers");
  const jobs = await getOpenJobs();
  const intro = await getBlock("careers.intro", locale);

  return (
    <div className="mx-auto max-w-4xl px-5 py-20 lg:px-8">
      <h1 className="text-4xl font-bold text-brand-dark">{t("title")}</h1>
      <p className="mt-3 text-lg text-brand-gray">{intro.subtitle}</p>

      {jobs.length === 0 ? (
        <div className="mt-14 rounded-2xl border border-dashed border-black/15 p-12 text-center">
          <Briefcase className="mx-auto text-brand-gray" size={32} />
          <h2 className="mt-4 text-xl font-semibold text-brand-dark">{t("noOpenings")}</h2>
          <p className="mt-2 text-brand-gray">{t("noOpeningsBody")}</p>
        </div>
      ) : (
        <div className="mt-12 space-y-4">
          {jobs.map((job) => (
            <Link
              key={job.id}
              href={`/careers/${job.slug}`}
              className="flex flex-col justify-between gap-2 brand-glow rounded-2xl p-6 transition-shadow hover:shadow-xl sm:flex-row sm:items-center"
            >
              <div>
                <h2 className="text-lg font-semibold text-white">{job[locale].title}</h2>
                <p className="mt-1 flex items-center gap-1 text-sm text-white/90">
                  <MapPin size={14} /> {job[locale].location} · {job[locale].type}
                </p>
                {job.closeAt && (
                  <p className="mt-1 text-xs text-white/90">
                    {t("closesOn", { date: new Date(job.closeAt).toLocaleDateString(locale, { timeZone: SITE_TIME_ZONE }) })}
                  </p>
                )}
              </div>
              <span className="shrink-0 text-sm font-semibold text-white">
                {locale === "fr" ? "Voir l'offre →" : "View role →"}
              </span>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
