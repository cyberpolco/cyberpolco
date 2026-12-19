import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { getSubscriberByToken, unsubscribeByToken } from "@/lib/db/article-subscribers";

export const metadata: Metadata = { robots: { index: false, follow: false } };

// Reached from the link at the bottom of each article email. Asks for a
// click rather than unsubscribing on load, so mail scanners that open
// links can't take people off the list.
export default async function UnsubscribePage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: "fr" | "en" }>;
  searchParams: Promise<{ token?: string; done?: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("articles.subscribe");
  const { token = "", done } = await searchParams;
  const subscriber = await getSubscriberByToken(token);

  async function unsubscribe() {
    "use server";
    await unsubscribeByToken(token);
    redirect(`/${locale}/articles/unsubscribe?token=${encodeURIComponent(token)}&done=1`);
  }

  let title: string;
  let body: string;
  if (!subscriber) {
    title = t("invalidTitle");
    body = t("invalidBody");
  } else if (done === "1" || subscriber.status === "unsubscribed") {
    title = t("unsubscribedTitle");
    body = t("unsubscribedBody");
  } else {
    title = t("unsubscribeTitle");
    body = t("unsubscribeBody", { email: subscriber.email });
  }
  const showButton = subscriber && subscriber.status !== "unsubscribed" && done !== "1";

  return (
    <div className="mx-auto max-w-xl px-5 py-24 text-center lg:px-8">
      <h1 className="text-3xl font-bold text-brand-dark">{title}</h1>
      <p className="mt-4 text-brand-gray">{body}</p>
      {showButton && (
        <form action={unsubscribe} className="mt-8">
          <button type="submit" className="rounded-full bg-brand-red px-6 py-3 text-sm font-semibold text-white">
            {t("unsubscribeButton")}
          </button>
        </form>
      )}
      <Link href="/articles" className="mt-8 inline-block text-sm font-semibold text-brand-red">
        {t("toArticles")} →
      </Link>
    </div>
  );
}
