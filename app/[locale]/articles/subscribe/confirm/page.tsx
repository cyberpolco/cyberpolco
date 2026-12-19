import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { confirmSubscriber } from "@/lib/db/article-subscribers";

export const metadata: Metadata = { robots: { index: false, follow: false } };

// Reached from the link in the confirmation email.
export default async function ConfirmSubscriptionPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: "fr" | "en" }>;
  searchParams: Promise<{ token?: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("articles.subscribe");
  const { token } = await searchParams;
  const subscriber = token ? await confirmSubscriber(token) : undefined;

  return (
    <div className="mx-auto max-w-xl px-5 py-24 text-center lg:px-8">
      <h1 className="text-3xl font-bold text-brand-dark">{subscriber ? t("confirmedTitle") : t("invalidTitle")}</h1>
      <p className="mt-4 text-brand-gray">{subscriber ? t("confirmedBody") : t("invalidBody")}</p>
      <Link href="/articles" className="mt-8 inline-block text-sm font-semibold text-brand-red">
        {t("toArticles")} →
      </Link>
    </div>
  );
}
