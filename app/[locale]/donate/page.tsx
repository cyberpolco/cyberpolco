import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import {
  ChevronDown,
  GraduationCap,
  HandCoins,
  HandHeart,
  Heart,
  Lock,
  MailCheck,
  Megaphone,
  Mail,
  ShieldCheck,
  Smartphone,
} from "lucide-react";
import { Link } from "@/i18n/navigation";
import DonationForm from "@/components/donate/DonationForm";
import { getBlock } from "@/lib/content/blocks";
import { getSupportersWall } from "@/lib/db/donations";
import { whatsappOffered } from "@/lib/messaging/notify";
import { localeAlternates } from "@/lib/seo";
import { linkPreview } from "@/lib/link-previews";
import { SITE_TIME_ZONE } from "@/lib/utils/date-format";

// Wall entries appear without waiting for a redeploy.
export const revalidate = 60;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: "fr" | "en" }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "donate" });
  return { title: t("metaTitle"), description: t("metaDescription"), alternates: localeAlternates("donate", locale), ...linkPreview("donate", locale, t("metaTitle")) };
}

const FAQ_KEYS = [1, 2, 3, 4, 5, 6] as const;

export default async function DonatePage({ params }: { params: Promise<{ locale: "fr" | "en" }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const [t, hero, impact, wall] = await Promise.all([
    getTranslations("donate"),
    getBlock("donate.hero", locale),
    getBlock("donate.impact", locale),
    getSupportersWall(),
  ]);
  const offerWhatsapp = await whatsappOffered("client");

  const trust = [
    { icon: ShieldCheck, label: t("trustSecure") },
    { icon: Smartphone, label: t("operatorsNote") },
    { icon: Mail, label: t("trustReceipt") },
  ];
  const steps = [
    { icon: HandCoins, title: t("step1Title"), body: t("step1Body") },
    { icon: Smartphone, title: t("step2Title"), body: t("step2Body") },
    { icon: MailCheck, title: t("step3Title"), body: t("step3Body") },
  ];
  const impactCards = [
    { icon: Megaphone, title: impact.item1Title, body: impact.item1Body, tone: "bg-brand-blue/10 text-brand-blue" },
    { icon: GraduationCap, title: impact.item2Title, body: impact.item2Body, tone: "bg-brand-yellow/20 text-brand-dark" },
    { icon: ShieldCheck, title: impact.item3Title, body: impact.item3Body, tone: "bg-brand-red/10 text-brand-red" },
  ];
  const monthFormat = new Intl.DateTimeFormat(locale === "fr" ? "fr-FR" : "en-GB", { month: "long", year: "numeric", timeZone: SITE_TIME_ZONE });

  return (
    <div>
      {/* Hero */}
      <section className="relative overflow-hidden bg-brand-dark pb-36 pt-20 text-white">
        <div className="pointer-events-none absolute -right-24 -top-24 h-96 w-96 rounded-full bg-brand-red/20 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-32 -left-20 h-96 w-96 rounded-full bg-brand-blue/20 blur-3xl" />
        <div className="relative mx-auto max-w-6xl px-5 lg:px-8">
          <span className="inline-flex items-center gap-2 rounded-full bg-white/10 px-4 py-1.5 text-sm font-semibold">
            <HandHeart size={16} className="text-brand-red" /> {hero.eyebrow}
          </span>
          <h1 className="mt-5 max-w-3xl text-4xl font-bold leading-tight sm:text-5xl">{hero.title}</h1>
          <p className="mt-5 max-w-2xl text-lg text-white/75">{hero.subtitle}</p>
          <ul className="mt-8 flex flex-wrap gap-x-6 gap-y-3 text-sm text-white/80">
            {trust.map(({ icon: Icon, label }) => (
              <li key={label} className="flex items-center gap-2">
                <Icon size={16} className="text-brand-yellow" /> {label}
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* Form + how it works */}
      <section className="relative mx-auto -mt-24 max-w-6xl px-5 lg:px-8">
        <div className="grid gap-8 lg:grid-cols-5">
          <div id="donate-form" className="rounded-3xl border border-black/5 bg-white p-6 shadow-xl sm:p-8 lg:col-span-3">
            <h2 className="text-2xl font-bold text-brand-dark">{t("formTitle")}</h2>
            <p className="mt-1 text-sm text-brand-gray">{t("formSubtitle")}</p>
            <div className="mt-7">
              <DonationForm offerWhatsapp={offerWhatsapp} />
            </div>
          </div>

          <aside className="space-y-6 lg:col-span-2 lg:pt-28">
            <div className="rounded-3xl border border-black/5 bg-white p-6 sm:p-7">
              <h2 className="text-lg font-bold text-brand-dark">{t("howTitle")}</h2>
              <ol className="mt-5 space-y-5">
                {steps.map(({ icon: Icon, title, body }, i) => (
                  <li key={title} className="flex gap-4">
                    <span className="relative flex h-11 w-11 flex-none items-center justify-center rounded-2xl bg-brand-red/10 text-brand-red">
                      <Icon size={20} />
                      <span className="absolute -right-1.5 -top-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-brand-dark text-[11px] font-bold text-white">
                        {i + 1}
                      </span>
                    </span>
                    <span>
                      <span className="block font-semibold text-brand-dark">{title}</span>
                      <span className="mt-0.5 block text-sm text-brand-gray">{body}</span>
                    </span>
                  </li>
                ))}
              </ol>
            </div>
            <div className="flex items-start gap-3 rounded-3xl bg-brand-blue/5 p-6 text-sm text-brand-dark">
              <Lock size={18} className="mt-0.5 flex-none text-brand-blue" />
              <p>{t("faq1a")}</p>
            </div>
          </aside>
        </div>
      </section>

      {/* Impact */}
      <section className="mx-auto max-w-6xl px-5 py-20 lg:px-8">
        <h2 className="text-center text-3xl font-bold text-brand-dark">{impact.title}</h2>
        <div className="mt-10 grid gap-6 sm:grid-cols-3">
          {impactCards.map(({ icon: Icon, title, body, tone }) => (
            <div
              key={title}
              className="rounded-3xl border border-black/5 p-7 transition-all duration-300 hover:-translate-y-1 hover:shadow-lg"
            >
              <span className={`flex h-12 w-12 items-center justify-center rounded-2xl ${tone}`}>
                <Icon size={24} />
              </span>
              <h3 className="mt-5 text-lg font-semibold text-brand-dark">{title}</h3>
              <p className="mt-2 text-brand-gray">{body}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Supporters wall */}
      <section className="bg-brand-dark-2/5 py-16">
        <div className="mx-auto max-w-6xl px-5 text-center lg:px-8">
          <Heart size={28} className="mx-auto fill-brand-red text-brand-red" />
          <h2 className="mt-3 text-3xl font-bold text-brand-dark">{t("wallTitle")}</h2>
          <p className="mt-2 text-brand-gray">{t("wallSubtitle")}</p>
          {wall.length > 0 ? (
            <ul className="mt-8 flex flex-wrap justify-center gap-3">
              {wall.map((entry) => (
                <li
                  key={entry.id}
                  className="flex items-center gap-2 rounded-full border border-black/5 bg-white px-4 py-2 text-sm shadow-sm"
                >
                  <Heart size={14} className="fill-brand-red text-brand-red" />
                  <span className="font-semibold text-brand-dark">{entry.name}</span>
                  <span className="text-brand-gray">· {monthFormat.format(new Date(entry.completedAt))}</span>
                </li>
              ))}
            </ul>
          ) : (
            <a
              href="#donate-form"
              className="mt-8 inline-flex items-center gap-2 rounded-full border border-dashed border-brand-red/40 px-5 py-2.5 text-sm font-semibold text-brand-red"
            >
              <HandHeart size={16} /> {t("wallEmpty")}
            </a>
          )}
        </div>
      </section>

      {/* FAQ */}
      <section className="mx-auto max-w-3xl px-5 py-20 lg:px-8">
        <h2 className="text-center text-3xl font-bold text-brand-dark">{t("faqTitle")}</h2>
        <div className="mt-8 divide-y divide-black/5 rounded-3xl border border-black/5">
          {FAQ_KEYS.map((n) => (
            <details key={n} className="group px-6 py-5">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-semibold text-brand-dark">
                {t(`faq${n}q`)}
                <ChevronDown size={18} className="flex-none text-brand-gray transition-transform group-open:rotate-180" />
              </summary>
              <p className="mt-3 text-brand-gray">{t(`faq${n}a`)}</p>
            </details>
          ))}
        </div>
        <p className="mt-6 text-center text-sm text-brand-gray">
          <Link href="/contact" className="font-semibold text-brand-red">
            {t("contactLink")}
          </Link>
        </p>
      </section>
    </div>
  );
}
