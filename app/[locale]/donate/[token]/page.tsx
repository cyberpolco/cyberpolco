import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { getDonationByToken } from "@/lib/db/donations";
import { formatDonationAmount } from "@/lib/donations/limits";
import DonationStatus from "@/components/donate/DonationStatus";

// The URL is the donor's private link — keep it out of search results.
export const metadata: Metadata = { robots: { index: false, follow: false } };

export default async function DonationStatusPage({
  params,
}: {
  params: Promise<{ locale: "fr" | "en"; token: string }>;
}) {
  const { locale, token } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("donate");
  const donation = await getDonationByToken(token);

  return (
    <div className="mx-auto max-w-2xl px-5 py-20 lg:px-8">
      <h1 className="text-center text-sm font-semibold uppercase tracking-wide text-brand-blue">{t("statusTitle")}</h1>
      <div className="mt-6 rounded-3xl border border-black/5 p-8 shadow-sm sm:p-10">
        {donation ? (
          <DonationStatus
            token={token}
            initialStatus={donation.status}
            amountLabel={formatDonationAmount(donation.amountCents)}
            firstName={donation.firstName}
            email={donation.email}
            phone={donation.phone}
          />
        ) : (
          <p className="text-center text-brand-gray">{t("statusNotFound")}</p>
        )}
      </div>
    </div>
  );
}
