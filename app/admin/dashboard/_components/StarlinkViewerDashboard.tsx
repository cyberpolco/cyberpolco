import Link from "next/link";
import { ArrowRight, Gauge, LifeBuoy, SatelliteDish, Timer, Wallet } from "lucide-react";
import { computeStarlinkStats, type StarlinkClient } from "@/lib/db/starlink";
import { kitRenewal } from "@/lib/starlink/billing";
import { getPortalI18n } from "@/lib/i18n/portal";
import PaymentStatusTiles from "./PaymentStatusTiles";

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

  const now = new Date();
  const stats = computeStarlinkStats([client], now);
  const actions = [
    { href: "/admin/starlink/my-info", icon: Wallet, title: s.dashboard.payTitle, desc: s.dashboard.payDesc, tint: "bg-brand-red/10 text-brand-red" },
    { href: "/admin/starlink/speed-test", icon: Gauge, title: s.nav.speedTest, desc: s.dashboard.speedDesc, tint: "bg-brand-blue/10 text-brand-blue" },
    { href: "/admin/starlink/get-help", icon: LifeBuoy, title: s.nav.getHelp, desc: s.dashboard.helpDesc, tint: "bg-status-good/10 text-status-good" },
  ];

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
          <p className="flex items-center gap-2 text-sm font-semibold uppercase tracking-wide text-brand-gray dark:text-white/60">
            <Timer className="text-brand-blue" size={18} /> {s.dashboard.renewal}
          </p>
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

      <div className="mt-5">
        <p className="mb-2 text-sm font-semibold uppercase tracking-wide text-brand-gray dark:text-white/60">
          {s.dashboard.quickActions}
        </p>
        <div className="grid gap-3 sm:grid-cols-3">
          {actions.map(({ href, icon: Icon, title, desc, tint }) => (
            <Link
              key={href}
              href={href}
              className="group flex items-start gap-3 rounded-2xl border border-black/5 bg-white p-5 transition-all hover:-translate-y-0.5 hover:shadow-md dark:border-white/10 dark:bg-brand-dark-2"
            >
              <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${tint}`}>
                <Icon size={20} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="flex items-center gap-1 font-semibold text-brand-dark dark:text-white">
                  {title}
                  <ArrowRight size={15} className="transition-transform group-hover:translate-x-0.5" />
                </span>
                <span className="mt-0.5 block text-sm text-brand-gray dark:text-white/60">{desc}</span>
              </span>
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}
