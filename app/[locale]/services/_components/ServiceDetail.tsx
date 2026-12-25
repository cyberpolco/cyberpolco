import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { CheckCircle2 } from "lucide-react";
import { getServiceBySlug } from "@/lib/db/services";
import { SERVICE_ICONS } from "@/lib/content/service-icons";
import ServiceIllustration from "@/components/services/ServiceIllustration";
import { topicForService } from "@/lib/inquiries-topic";
import { notFound } from "next/navigation";

export default async function ServiceDetail({
  slug,
  locale,
}: {
  slug: string;
  locale: "fr" | "en";
}) {
  const service = await getServiceBySlug(slug);
  if (!service) notFound();

  const t = await getTranslations("services");
  const tRegister = await getTranslations("academyRegister");
  const content = service[locale];
  const Icon = SERVICE_ICONS[service.icon];

  const contactHref = {
    pathname: "/contact",
    query: { topic: topicForService(slug), subject: content.name },
  } as const;
  const contactLabel = locale === "fr" ? "Contactez notre équipe" : "Contact our team";

  return (
    <>
      {/* Same dark ground as the site header, so the illustration has no box of its own */}
      <section className="relative overflow-hidden bg-brand-dark text-white">
        <div className="hero-grid pointer-events-none absolute inset-0" />
        <div className="pointer-events-none absolute -left-32 bottom-0 h-80 w-80 rounded-full bg-brand-red/15 blur-3xl" />
        <div className="relative mx-auto grid max-w-7xl items-center gap-10 px-5 pb-16 pt-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)] lg:gap-14 lg:px-8 lg:py-16">
          <div className="sv-enter">
            <Link
              href="/services"
              className="text-sm font-semibold text-white/70 transition-colors hover:text-white"
            >
              ← {t("title")}
            </Link>
            <h1 className="mt-6 text-balance text-4xl font-bold leading-tight sm:text-5xl">{content.name}</h1>
            <p className="mt-5 max-w-xl text-lg text-white/75 sm:text-xl">{content.tagline}</p>
            <Link
              href={contactHref}
              className="mt-8 inline-block rounded-full bg-brand-red px-6 py-3 text-sm font-semibold text-white transition-transform hover:scale-[1.03]"
            >
              {contactLabel}
            </Link>
          </div>
          <ServiceIllustration slug={slug} Icon={Icon} className="mx-auto max-w-xl lg:max-w-none" />
        </div>
      </section>

      <div className="mx-auto max-w-7xl px-5 py-16 lg:px-8 lg:py-20">
        <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)] lg:gap-14">
          <p
            className="text-lg leading-relaxed text-brand-gray"
            style={{ textAlign: content.descriptionAlign || "left" }}
          >
            {content.description}
          </p>
          <ul className="divide-y divide-black/10 border-y border-black/10">
            {content.bullets.map((bullet) => (
              <li key={bullet} className="flex items-start gap-4 py-4">
                <CheckCircle2 className="mt-0.5 shrink-0 text-brand-blue" size={22} />
                <span className="font-medium text-brand-dark">{bullet}</span>
              </li>
            ))}
          </ul>
        </div>

        {slug === "trainings" && (
          <div className="mt-14 flex flex-col items-start gap-5 rounded-2xl border border-brand-blue/20 bg-brand-blue/5 p-8 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-lg font-semibold text-brand-dark">{tRegister("trainingsCtaBody")}</p>
            <Link
              href="/academy/register"
              className="shrink-0 rounded-full bg-brand-blue px-6 py-3 text-sm font-semibold text-white"
            >
              {tRegister("trainingsCta")}
            </Link>
          </div>
        )}

        <div className="mt-14 flex flex-col items-start gap-5 rounded-2xl bg-brand-dark-2 p-8 text-white sm:flex-row sm:items-center sm:justify-between">
          <p className="text-lg font-semibold">
            {locale === "fr" ? "Parlons de votre besoin." : "Let's talk about what you need."}
          </p>
          <Link
            href={contactHref}
            className="shrink-0 rounded-full bg-brand-red px-6 py-3 text-sm font-semibold text-white"
          >
            {contactLabel}
          </Link>
        </div>
      </div>
    </>
  );
}
