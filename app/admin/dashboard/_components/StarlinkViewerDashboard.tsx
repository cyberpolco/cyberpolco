import Link from "next/link";
import { ArrowRight, Gauge, LifeBuoy, SatelliteDish, Timer, Wallet } from "lucide-react";
import { computeStarlinkStats, type StarlinkClient } from "@/lib/db/starlink";
import { kitRenewal } from "@/lib/starlink/billing";
import { getPortalI18n } from "@/lib/i18n/portal";
import PageBanner from "@/app/admin/_components/PageBanner";
import StatTile, { STATUS_TONE_ICON } from "./StatTile";

const PAYMENT_TONE = { paid: "good", pending: "warning", overdue: "critical" } as const;

const sectionTitle = "mt-8 flex items-center gap-2 text-lg font-bold text-brand-dark dark:text-white";

// Stats-only overview — the interactive parts (full site detail, WiFi
// password, paying, speed test, requesting help) live on their own pages
// now (My Info / Speed Test / Report an issue).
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
    { href: "/admin/starlink/my-info", icon: Wallet, title: s.dashboard.payTitle, desc: s.dashboard.payDesc, tint: "bg-brand-red text-white" },
    { href: "/admin/starlink/speed-test", icon: Gauge, title: s.nav.speedTest, desc: s.dashboard.speedDesc, tint: "bg-brand-blue text-white" },
    { href: "/admin/report-issue", icon: LifeBuoy, title: t.reports.title, desc: s.dashboard.helpDesc, tint: "bg-brand-yellow text-brand-black" },
  ];

  return (
    <div>
      <PageBanner title={s.dashboard.welcome(client.name)} subtitle={s.dashboard.clientId(client.clientId)} />

      <div className="mt-6 grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <StatTile label={s.dashboard.sitesLink} value={stats.totalSites} icon={SatelliteDish} href="/admin/starlink/my-info" />
        {(["paid", "pending", "overdue"] as const).map((status) => {
          const tone = PAYMENT_TONE[status];
          return (
            <StatTile
              key={status}
              label={s.options.paymentStatus[status]}
              hint={s.dashboard.paymentStatus}
              value={stats.paymentBreakdown[status]}
              icon={STATUS_TONE_ICON[tone]}
              tone={tone}
            />
          );
        })}
      </div>

      <h2 className={sectionTitle}>
        <Timer className="text-brand-blue" size={20} /> {s.dashboard.renewal}
      </h2>
      {/* One card per kit, next to each other. */}
      <div className="mt-3 grid gap-3 sm:grid-cols-2 sm:gap-4 xl:grid-cols-3">
        {client.sites.map((site) => {
          const days = kitRenewal(site, now)?.daysLeft ?? null;
          return (
            <div
              key={site.id}
              className="rounded-2xl border border-black/5 bg-white p-4 dark:border-white/10 dark:bg-brand-dark-2"
            >
              <p className="break-words font-semibold text-brand-dark dark:text-white">{site.siteName}</p>
              <p
                className={`mt-0.5 text-sm ${days !== null && days < 0 ? "font-semibold text-status-critical" : "text-brand-gray dark:text-white/60"}`}
              >
                {days === null
                  ? s.dashboard.notStarted
                  : days < 0
                    ? s.dashboard.overdueBy(-days)
                    : s.dashboard.toRenewal(days)}
              </p>
            </div>
          );
        })}
        {client.sites.length === 0 && <p className="text-sm text-brand-gray dark:text-white/60">{s.noSites}</p>}
      </div>

      <h2 className={sectionTitle}>{s.dashboard.quickActions}</h2>
      <div className="mt-3 grid gap-3 sm:gap-4 lg:grid-cols-3">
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
  );
}
