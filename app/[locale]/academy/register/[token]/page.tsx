import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { getAcademyApplicationByToken } from "@/lib/db/academy-applications";
import { formatUsdCents } from "@/lib/content/money";
import RegistrationStatus from "../_components/RegistrationStatus";

// The URL is the applicant's private link — keep it out of search results.
export const metadata: Metadata = { robots: { index: false, follow: false } };

export default async function AcademyRegistrationStatusPage({
  params,
}: {
  params: Promise<{ locale: "fr" | "en"; token: string }>;
}) {
  const { locale, token } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("academyRegister");
  const application = await getAcademyApplicationByToken(token);

  return (
    <div className="mx-auto max-w-2xl px-5 py-20 lg:px-8">
      <h1 className="text-4xl font-bold text-brand-dark">{t("statusTitle")}</h1>
      <div className="mt-8 rounded-2xl border border-black/5 p-7">
        {application ? (
          <RegistrationStatus
            token={token}
            initialStatus={application.status}
            feeLabel={formatUsdCents(application.feeCents)}
            phone={application.phone}
          />
        ) : (
          <p className="text-brand-gray">{t("statusNotFound")}</p>
        )}
      </div>
    </div>
  );
}
