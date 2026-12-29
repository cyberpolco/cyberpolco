import Link from "next/link";
import { Eye, EyeOff, ExternalLink, FileText, HandHeart, Pencil } from "lucide-react";
import { requireRole } from "@/lib/auth/rbac";
import { computeDonationStats, getDonations, wallName, type Donation } from "@/lib/db/donations";
import { toggleDonationWallAction } from "@/lib/actions/donations";
import { formatDonationAmount } from "@/lib/donations/limits";
import ListFilter, { FilterItem } from "@/app/admin/_components/ListFilter";
import { SITE_TIME_ZONE } from "@/lib/utils/date-format";

const STATUS_STYLES: Record<Donation["status"], { label: string; className: string }> = {
  completed: { label: "Received", className: "bg-status-good/10 text-status-good" },
  pending_payment: { label: "Awaiting PIN", className: "bg-status-warning/15 text-status-warning" },
  payment_failed: { label: "Failed", className: "bg-status-critical/10 text-status-critical" },
};

function formatDate(iso: string) {
  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: SITE_TIME_ZONE,
  }).format(new Date(iso));
}

const monthFormat = new Intl.DateTimeFormat("en-GB", { month: "long", year: "numeric", timeZone: SITE_TIME_ZONE });
const monthOf = (d: Donation) => monthFormat.format(new Date(d.completedAt ?? d.createdAt));

export default async function AdminDonationsPage() {
  await requireRole(["super_admin"]);

  const donations = await getDonations();
  const stats = computeDonationStats(donations);
  const months = [...new Set(donations.map(monthOf))];

  const tiles = [
    { label: "Total raised", value: formatDonationAmount(stats.totalCents) },
    { label: "This month", value: formatDonationAmount(stats.thisMonthCents) },
    { label: "Donations", value: String(stats.count) },
    { label: "Donors", value: String(stats.donors) },
  ];

  return (
    <div>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold text-brand-dark dark:text-white">
            <HandHeart size={24} className="text-brand-red" /> Donations
          </h1>
          <p className="mt-1 text-brand-gray dark:text-white/60">
            Gifts made on the public Donate page. Donors get a personal thank-you email from Léon automatically.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            href="/admin/cms/pages/donate"
            className="flex items-center gap-2 rounded-full border border-black/10 px-4 py-2 text-sm font-semibold text-brand-dark dark:border-white/15 dark:text-white"
          >
            <Pencil size={15} /> Edit page
          </Link>
          <Link
            href="/admin/templates/donation_thanks/edit"
            className="flex items-center gap-2 rounded-full border border-black/10 px-4 py-2 text-sm font-semibold text-brand-dark dark:border-white/15 dark:text-white"
          >
            <FileText size={15} /> Thank-you email
          </Link>
          <a
            href="/en/donate"
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-2 rounded-full bg-brand-red px-4 py-2 text-sm font-semibold text-white"
          >
            <ExternalLink size={15} /> View page
          </a>
        </div>
      </div>

      <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {tiles.map((tile) => (
          <div
            key={tile.label}
            className="rounded-2xl border border-black/5 bg-white p-5 dark:border-white/10 dark:bg-brand-dark-2"
          >
            <p className="text-sm text-brand-gray dark:text-white/60">{tile.label}</p>
            <p className="mt-2 text-2xl font-bold tabular-nums text-brand-dark dark:text-white">{tile.value}</p>
          </div>
        ))}
      </div>

      <div className="mt-8">
        <ListFilter
          placeholder="Search by donor, email, phone or message"
          items={donations.map((d) => ({
            id: d.id,
            text: [d.firstName, d.lastName, d.email, d.phone, d.message].join(" "),
            tags: { status: d.status, month: monthOf(d) },
          }))}
          selects={[
            {
              key: "status",
              all: "All statuses",
              options: Object.entries(STATUS_STYLES).map(([value, { label }]) => ({ value, label })),
              initial: "completed",
            },
            { key: "month", all: "All months", options: months.map((m) => ({ value: m, label: m })) },
          ]}
        >
          <div className="overflow-hidden rounded-2xl border border-black/5 bg-white dark:border-white/10 dark:bg-brand-dark-2">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-brand-dark-2/5 text-xs uppercase tracking-wide text-brand-gray dark:bg-white/5 dark:text-white/60">
                  <tr>
                    <th className="px-5 py-3">Date</th>
                    <th className="px-5 py-3">Donor</th>
                    <th className="px-5 py-3 text-right">Amount</th>
                    <th className="px-5 py-3">Status</th>
                    <th className="px-5 py-3">Supporters wall</th>
                    <th className="px-5 py-3">Message</th>
                  </tr>
                </thead>
                <tbody>
                  {donations.map((d) => {
                    const status = STATUS_STYLES[d.status];
                    const onWall = d.showOnWall && !d.hiddenByStaff;
                    return (
                      <FilterItem as="tr" id={d.id} key={d.id} className="border-t border-black/5 align-top dark:border-white/10">
                        <td className="whitespace-nowrap px-5 py-3 text-brand-gray dark:text-white/60">
                          {formatDate(d.completedAt ?? d.createdAt)}
                        </td>
                        <td className="px-5 py-3">
                          <p className="font-medium text-brand-dark dark:text-white">
                            {d.firstName} {d.lastName}
                          </p>
                          <a href={`mailto:${d.email}`} className="block text-xs text-brand-blue">
                            {d.email}
                          </a>
                          <span className="block text-xs text-brand-gray dark:text-white/60">{d.phone}</span>
                        </td>
                        <td className="whitespace-nowrap px-5 py-3 text-right font-semibold tabular-nums text-brand-dark dark:text-white">
                          {formatDonationAmount(d.amountCents)}
                        </td>
                        <td className="px-5 py-3">
                          <span className={`whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold ${status.className}`}>
                            {status.label}
                          </span>
                        </td>
                        <td className="px-5 py-3">
                          {d.showOnWall ? (
                            <form action={toggleDonationWallAction} className="flex items-center gap-2">
                              <input type="hidden" name="id" value={d.id} />
                              <span className={onWall ? "text-brand-dark dark:text-white" : "text-brand-gray line-through"}>
                                {wallName(d.firstName, d.lastName)}
                              </span>
                              <button
                                type="submit"
                                title={d.hiddenByStaff ? "Show on the wall again" : "Hide from the wall"}
                                aria-label={d.hiddenByStaff ? "Show on the wall again" : "Hide from the wall"}
                                className="text-brand-gray hover:text-brand-dark dark:hover:text-white"
                              >
                                {d.hiddenByStaff ? <EyeOff size={15} /> : <Eye size={15} />}
                              </button>
                            </form>
                          ) : (
                            <span className="text-brand-gray dark:text-white/50">Anonymous</span>
                          )}
                        </td>
                        <td className="max-w-xs px-5 py-3 text-brand-gray dark:text-white/60">
                          {d.message ? <span className="whitespace-pre-wrap">{d.message}</span> : "—"}
                        </td>
                      </FilterItem>
                    );
                  })}
                  {donations.length === 0 && (
                    <tr>
                      <td colSpan={6} className="px-5 py-10 text-center text-brand-gray dark:text-white/60">
                        No donations yet. Share the Donate page to get started.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </ListFilter>
      </div>
    </div>
  );
}
