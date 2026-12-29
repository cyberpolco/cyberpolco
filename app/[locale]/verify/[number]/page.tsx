import type { Metadata } from "next";
import { headers } from "next/headers";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { BadgeCheck, CircleX, SearchX } from "lucide-react";
import type { Locale } from "@/i18n/routing";
import { parseCertificateNumber } from "@/lib/certificates/number";
import { getCertificateByNumber } from "@/lib/db/certificates";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import VerifyForm from "../VerifyForm";
import { linkPreview } from "@/lib/link-previews";
import { SITE_TIME_ZONE } from "@/lib/utils/date-format";

type Props = { params: Promise<{ locale: Locale; number: string }> };

// Shows a student's name and score to whoever has the number, so it stays
// out of search results.
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "verify" });
  return { title: t("title"), robots: { index: false, follow: false }, ...linkPreview("verify", locale, t("title")) };
}

export default async function VerifyCertificatePage({ params }: Props) {
  const { locale, number: raw } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("verify");

  // Room for someone checking a stack of certificates, not for guessing numbers.
  const { success } = await checkRateLimit(`verify:${getClientIp(await headers())}`, 30, 60_000);
  let typed = "";
  try {
    typed = decodeURIComponent(raw);
  } catch {
    // Not a number then.
  }
  const number = parseCertificateNumber(typed);
  const certificate = success && number ? await getCertificateByNumber(number) : undefined;

  const [Icon, color, heading, text] = !success
    ? [SearchX, "text-brand-gray", t("busyTitle"), t("busyText")]
    : !certificate
      ? [SearchX, "text-brand-gray", t("notFoundTitle"), t("notFoundText")]
      : certificate.revokedAt
        ? [CircleX, "text-status-critical", t("revokedTitle"), t("revokedText")]
        : [BadgeCheck, "text-status-good", t("validTitle"), t("validText")];

  const date = (iso: string) =>
    new Intl.DateTimeFormat(locale === "fr" ? "fr-FR" : "en-GB", {
      dateStyle: "long",
      timeZone: SITE_TIME_ZONE,
    }).format(new Date(iso));
  const details = certificate
    ? [
        [t("number"), certificate.number],
        [t("name"), certificate.studentName],
        [t("course"), locale === "fr" ? certificate.courseTitleFr : certificate.courseTitleEn],
        [t("issued"), date(certificate.issuedAt)],
        ...(certificate.scorePercent !== null
          ? [[t("score"), locale === "fr" ? `${certificate.scorePercent} %` : `${certificate.scorePercent}%`]]
          : []),
        ...(certificate.revokedAt ? [[t("revokedOn"), date(certificate.revokedAt)]] : []),
      ]
    : [];

  return (
    <div className="mx-auto max-w-2xl px-5 py-20 lg:px-8">
      <h1 className="text-sm font-semibold uppercase tracking-wide text-brand-blue">{t("title")}</h1>
      <div className="mt-6 rounded-3xl border border-black/5 p-8 shadow-sm">
        <div className="flex items-start gap-4">
          <Icon size={40} className={`shrink-0 ${color}`} />
          <div>
            <h2 className="text-2xl font-bold text-brand-dark">{heading}</h2>
            <p className="mt-1 text-brand-gray">{text}</p>
          </div>
        </div>
        {details.length > 0 && (
          <dl className="mt-6 divide-y divide-black/5 border-t border-black/5">
            {details.map(([label, value]) => (
              <div key={label} className="flex flex-col gap-1 py-3 sm:flex-row sm:justify-between sm:gap-6">
                <dt className="text-sm text-brand-gray">{label}</dt>
                <dd className="font-semibold text-brand-dark sm:text-right">{value}</dd>
              </div>
            ))}
          </dl>
        )}
      </div>
      <VerifyForm locale={locale} number={certificate ? "" : typed.slice(0, 40)} />
    </div>
  );
}
