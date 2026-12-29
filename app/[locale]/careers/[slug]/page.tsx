import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import { Link } from "@/i18n/navigation";
import { ArrowDown, Briefcase, CalendarClock, MapPin } from "lucide-react";
import { getJobBySlug, getEffectiveJobStatus } from "@/lib/db/jobs";
import { localeAlternates } from "@/lib/seo";
import { linkPreview } from "@/lib/link-previews";
import { readJobText } from "@/lib/jobs/sections";
import JobSectionList, { JobText } from "@/components/careers/JobSectionList";
import ApplicationForm from "@/components/forms/ApplicationForm";
import { SITE_TIME_ZONE } from "@/lib/utils/date-format";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: "fr" | "en"; slug: string }>;
}): Promise<Metadata> {
  const { locale, slug } = await params;
  const job = await getJobBySlug(slug);
  const status = job ? getEffectiveJobStatus(job) : null;
  if (!job || status === "draft" || status === "scheduled") return {};

  const content = job[locale];
  return {
    title: content.title,
    description: `${content.location} · ${content.type}`,
    alternates: localeAlternates(`careers/${slug}`, locale),
    ...linkPreview("careers", locale, content.title),
  };
}

export default async function CareerDetailPage({
  params,
}: {
  params: Promise<{ locale: "fr" | "en"; slug: string }>;
}) {
  const { locale, slug } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("careers");

  const job = await getJobBySlug(slug);
  const status = job ? getEffectiveJobStatus(job) : null;
  if (!job || status === "draft" || status === "scheduled") notFound();
  const content = job[locale];
  const isClosed = status === "closed";
  const { intro, sections } = readJobText(content);
  const chip = "inline-flex items-center gap-2 rounded-full bg-black/25 px-4 py-2 text-sm font-medium text-white";

  return (
    <div className="mx-auto max-w-4xl px-5 py-20 lg:px-8">
      <Link href="/careers" className="text-sm font-semibold text-brand-red">
        ← {t("back")}
      </Link>

      <header className="brand-glow mt-6 rounded-3xl p-7 text-white sm:p-10">
        {isClosed && (
          <span className="mb-4 inline-block rounded-full bg-white px-3 py-1 text-xs font-semibold text-brand-dark">
            {t("closedBadge")}
          </span>
        )}
        <h1 className="text-3xl font-bold leading-tight sm:text-4xl">{content.title}</h1>
        <div className="mt-6 flex flex-wrap gap-2.5">
          <span className={chip}>
            <MapPin size={16} className="shrink-0" aria-hidden="true" /> {content.location}
          </span>
          <span className={chip}>
            <Briefcase size={16} className="shrink-0" aria-hidden="true" /> {content.type}
          </span>
          {!isClosed && job.closeAt && (
            <span className={chip}>
              <CalendarClock size={16} className="shrink-0" aria-hidden="true" />
              {t("closesOn", { date: new Date(job.closeAt).toLocaleDateString(locale, { dateStyle: "long", timeZone: SITE_TIME_ZONE }) })}
            </span>
          )}
        </div>
        {!isClosed && (
          <a
            href="#apply"
            className="mt-7 inline-flex items-center gap-2 rounded-full bg-white px-6 py-3 text-sm font-semibold text-brand-dark transition-transform hover:scale-[1.03]"
          >
            {t("applyTitle")} <ArrowDown size={16} aria-hidden="true" />
          </a>
        )}
      </header>

      {intro && <JobText text={intro} />}
      <div className="mt-12">
        <JobSectionList sections={sections} locale={locale} />
      </div>

      <div id="apply" className="mt-14 scroll-mt-24 rounded-3xl border border-black/10 p-6 shadow-sm sm:p-9">
        {isClosed ? (
          <p className="text-brand-gray">{t("closedBody")}</p>
        ) : (
          <>
            <h2 className="text-2xl font-bold text-brand-dark">{t("applyTitle")}</h2>
            <div className="mt-5">
              <ApplicationForm jobSlug={job.slug} jobTitle={content.title} locale={locale} />
            </div>
          </>
        )}
      </div>
    </div>
  );
}
