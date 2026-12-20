import Link from "next/link";
import { SatelliteDish, Timer } from "lucide-react";
import { computeStarlinkStats, type StarlinkClient } from "@/lib/db/starlink";
import { DEPLOYMENT_STATUS_OPTIONS, INSTALLATION_STATUS_OPTIONS } from "@/lib/content/starlink-options";
import { kitRenewal } from "@/lib/starlink/billing";
import { getPortalI18n } from "@/lib/i18n/portal";
import PaymentStatusTiles from "./PaymentStatusTiles";
import RankedBarList from "./RankedBarList";

// Stats-only overview — the interactive parts (full site detail, WiFi
// password, paying, speed test, requesting help) live on their own pages
// now (My Info / Speed Test / Get Help).
export default async function StarlinkViewerDashboard({ client }: { client: StarlinkClient | undefined }) {
  const { t } = await getPortalI18n();
  const s = t.starlink;

  if (!client) {
    return (
      <div>
        <h1 className="text-2xl font-bold text-brand-dark dark:text-white">{s.dashboard.title}</h1>
        <p className="mt-4 rounded-2xl border border-dashed border-black/15 dark:border-white/15 p-6 text-sm text-brand-gray dark:text-white/60">
          {s.notLinked}
        </p>
      </div>
    );
  }

  const stats = computeStarlinkStats([client]);
  const now = new Date();
  // computeStarlinkStats lists the statuses in option order, with English
  // labels; swap in the client's language.
  const installationItems = stats.installationByStatus.map((item, i) => ({
    ...item,
    label: s.options.installationStatus[INSTALLATION_STATUS_OPTIONS[i].value],
  }));
  const deploymentItems = stats.deploymentByStatus.map((item, i) => ({
    ...item,
    label: s.options.deploymentStatus[DEPLOYMENT_STATUS_OPTIONS[i].value],
  }));

  return (
    <div>
      <h1 className="text-2xl font-bold text-brand-dark dark:text-white">{s.dashboard.welcome(client.name)}</h1>
      <p className="mt-1 text-brand-gray dark:text-white/60">{s.dashboard.clientId(client.clientId)}</p>

      <div className="mt-8 grid gap-5 sm:grid-cols-2">
        <Link
          href="/admin/starlink/my-info"
          className="rounded-2xl border border-black/5 dark:border-white/10 bg-white dark:bg-brand-dark-2 p-6 transition-shadow hover:shadow-md"
        >
          <SatelliteDish className="text-brand-blue" size={22} />
          <p className="mt-4 text-3xl font-bold text-brand-dark dark:text-white">{stats.totalSites}</p>
          <p className="mt-1 text-sm text-brand-gray dark:text-white/60">{s.dashboard.sitesLink}</p>
        </Link>

        <div className="rounded-2xl border border-black/5 dark:border-white/10 bg-white dark:bg-brand-dark-2 p-6">
          <Timer className="text-brand-blue" size={22} />
          <div className="mt-4 space-y-1.5">
            {client.sites.map((site) => {
              const days = kitRenewal(site, now)?.daysLeft ?? null;
              return (
                <div key={site.id} className="flex items-center justify-between text-sm">
                  <span className="truncate font-medium text-brand-dark dark:text-white">{site.siteName}</span>
                  <span className="shrink-0 text-brand-gray dark:text-white/60">
                    {days === null
                      ? s.dashboard.notStarted
                      : days < 0
                        ? s.dashboard.overdueBy(-days)
                        : s.dashboard.toRenewal(days)}
                  </span>
                </div>
              );
            })}
            {client.sites.length === 0 && (
              <p className="text-sm text-brand-gray dark:text-white/60">{s.noSites}</p>
            )}
          </div>
        </div>
      </div>

      <div className="mt-5">
        <p className="mb-2 text-sm font-semibold uppercase tracking-wide text-brand-gray dark:text-white/60">
          {s.dashboard.paymentStatus}
        </p>
        <PaymentStatusTiles
          tiles={[
            { label: s.options.paymentStatus.paid, value: stats.paymentBreakdown.paid, tone: "good" },
            { label: s.options.paymentStatus.pending, value: stats.paymentBreakdown.pending, tone: "warning" },
            { label: s.options.paymentStatus.overdue, value: stats.paymentBreakdown.overdue, tone: "critical" },
          ]}
        />
      </div>

      <div className="mt-5 grid gap-5 lg:grid-cols-2">
        <RankedBarList
          title={s.dashboard.byInstallation}
          colorClassName="bg-brand-blue"
          items={installationItems}
          emptyLabel={s.dashboard.notEnoughData}
        />
        <RankedBarList
          title={s.dashboard.byDeployment}
          colorClassName="bg-brand-blue"
          items={deploymentItems}
          emptyLabel={s.dashboard.notEnoughData}
        />
      </div>
    </div>
  );
}
