import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { ArrowRight } from "lucide-react";
import { getServices } from "@/lib/db/services";
import { SERVICE_ICONS } from "@/lib/content/service-icons";
import { getBlock } from "@/lib/content/blocks";
import { localeAlternates } from "@/lib/seo";
import { linkPreview } from "@/lib/link-previews";

// No time-based visibility rule here (unlike articles) — a plain hourly
// ceiling is enough since saves already revalidatePath immediately.
export const revalidate = 3600;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: "fr" | "en" }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "services" });
  return {
    title: t("title"),
    description: t("subtitle"),
    alternates: localeAlternates("services", locale),
    ...linkPreview("services", locale, t("title")),
  };
}

export default async function ServicesPage({
  params,
}: {
  params: Promise<{ locale: "fr" | "en" }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("services");
  const intro = await getBlock("services.intro", locale);
  const services = await getServices();

  return (
    <div className="mx-auto max-w-7xl px-5 py-20 lg:px-8">
      <div className="max-w-2xl">
        <h1 className="text-4xl font-bold text-brand-dark">{t("title")}</h1>
        <p className="mt-4 text-lg text-brand-gray">{intro.subtitle}</p>
      </div>

      <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {services.map((service) => {
          const Icon = SERVICE_ICONS[service.icon];
          const content = service[locale];
          return (
            <Link
              key={service.slug}
              href={`/services/${service.slug}`}
              className="group flex flex-col rounded-2xl border border-black/5 p-7 transition-shadow hover:shadow-lg"
            >
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-brand-blue/10 text-brand-blue">
                <Icon size={24} />
              </div>
              <h2 className="mt-5 text-xl font-semibold text-brand-dark">{content.name}</h2>
              <p className="mt-2 text-sm text-brand-gray">{content.tagline}</p>
              <span className="mt-6 inline-flex items-center gap-1 text-sm font-semibold text-brand-red">
                {t("learnMore")}
                <ArrowRight size={16} className="transition-transform group-hover:translate-x-1" />
              </span>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
