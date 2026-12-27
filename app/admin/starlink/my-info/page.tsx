import { redirect } from "next/navigation";
import { CalendarClock, Gauge, Satellite, Mail, Phone, Receipt, SatelliteDish, Wifi } from "lucide-react";
import { getSession } from "@/lib/auth/rbac";
import { decryptText } from "@/lib/crypto/secret-text";
import { getStarlinkClientById } from "@/lib/db/starlink";
import { getSettings } from "@/lib/db/settings";
import { getPawaPayTransactionsForReference } from "@/lib/db/payments";
import { getReceiptsForReference } from "@/lib/db/receipts";
import { formatUsdCents } from "@/lib/content/money";
import { isSubscriptionPayable } from "@/lib/starlink/subscription";
import { initiateStarlinkDepositAction, refreshStarlinkDepositStatusAction } from "@/lib/actions/starlink";
import MyNumbers from "@/app/admin/_components/MyNumbers";
import WhatsappCard from "@/app/admin/_components/WhatsappCard";
import RevealText from "@/app/admin/_components/RevealText";
import PayWithMobileMoneyButton from "@/app/admin/_components/PayWithMobileMoneyButton";
import PaymentHistoryList from "@/app/admin/_components/PaymentHistoryList";
import ReceiptsList from "@/app/admin/_components/ReceiptsList";
import { getInvoicesForClient } from "@/lib/db/starlink-invoices";
import { kitMonthlyPriceCents, kitPaymentStatus, kitRenewal, formatLongDate } from "@/lib/starlink/billing";
import { getPortalI18n } from "@/lib/i18n/portal";
import { myNumbers } from "@/lib/messaging/my-phone";
import { fileHref } from "@/lib/files/href";

export default async function MyInfoPage() {
  const session = await getSession();
  if (session?.role !== "viewer" || session.viewerType !== "starlink_client") redirect("/admin/dashboard");

  const [client, settings, { locale, t }, mine] = await Promise.all([
    session.linkedId ? getStarlinkClientById(session.linkedId) : Promise.resolve(undefined),
    getSettings(),
    getPortalI18n(),
    myNumbers(session),
  ]);
  const m = t.starlink.myInfo;
  const opt = t.starlink.options;

  const pendingDepositsBySiteId = new Map<string, { pawapayId: string; status: string }>();
  const historyBySiteId = new Map<string, Awaited<ReturnType<typeof getPawaPayTransactionsForReference>>>();
  const receiptsBySiteId = new Map<string, Awaited<ReturnType<typeof getReceiptsForReference>>>();
  // Void invoices and draft-like quotations aren't the client's business.
  const invoices = client ? (await getInvoicesForClient(client.id)).filter((i) => i.status !== "void" && i.fileUrl) : [];
  if (client) {
    const [histories, receiptLists] = await Promise.all([
      Promise.all(client.sites.map((site) => getPawaPayTransactionsForReference("starlink_subscription", site.id))),
      Promise.all(client.sites.map((site) => getReceiptsForReference("starlink_subscription", site.id))),
    ]);
    client.sites.forEach((site, i) => {
      const history = histories[i];
      historyBySiteId.set(site.id, history);
      receiptsBySiteId.set(site.id, receiptLists[i]);
      // history is ordered newest-first, so the latest transaction is history[0].
      if (history[0]) pendingDepositsBySiteId.set(site.id, { pawapayId: history[0].pawapayId, status: history[0].status });
    });
  }

  const now = new Date();

  return (
    <div className="mx-auto max-w-6xl">
      <h1 className="text-2xl font-bold text-brand-dark dark:text-white">{m.title}</h1>
      <p className="mt-1 text-sm text-brand-gray dark:text-white/60">{m.readOnly}</p>

      {!client ? (
        <p className="mt-4 rounded-2xl border border-dashed border-black/15 dark:border-white/15 p-6 text-sm text-brand-gray dark:text-white/60">
          {t.starlink.notLinked}
        </p>
      ) : (
        <>
          {/* Profile */}
          <section className="mt-6 flex flex-col gap-5 rounded-2xl border border-black/5 bg-white p-6 dark:border-white/10 dark:bg-brand-dark-2 md:flex-row md:items-center">
            <div className="flex items-center gap-4 md:min-w-0 md:flex-1">
              <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-brand-blue to-[#22d3ee] text-lg font-bold text-white">
                {initials(client.name)}
              </span>
              <div className="min-w-0">
                <p className="truncate text-lg font-semibold text-brand-dark dark:text-white">{client.name}</p>
                <span className="mt-1 inline-block rounded-md bg-black/5 px-2 py-0.5 font-mono text-xs text-brand-gray dark:bg-white/10 dark:text-white/70">
                  {m.clientId} · {client.clientId}
                </span>
              </div>
            </div>
            <dl className="grid gap-3 sm:grid-cols-2 md:flex md:gap-8">
              <Contact icon={<Mail size={15} />} label={m.email} value={client.email} />
              <Contact icon={<Phone size={15} />} label={m.phone} value={client.phone} />
            </dl>
          </section>

          <MyNumbers />
          <WhatsappCard />

          {/* One wide card per kit */}
          <div className="mt-6 space-y-6">
            {client.sites.map((site) => {
              // An unpaid invoice sets what's due (it may include pro-rata
              // lines); otherwise it's this kit's monthly price.
              const openInvoice = invoices.find(
                (i) => i.siteId === site.id && i.kind === "subscription" && i.status === "unpaid" && !i.proforma
              );
              const monthlyCents = kitMonthlyPriceCents(site, settings.starlinkPricing);
              const priceCents = openInvoice?.totalCents ?? monthlyCents;
              const payable = Boolean(openInvoice) || isSubscriptionPayable(site, now);
              const renewal = kitRenewal(site, now);
              const paymentStatus = kitPaymentStatus(site, now);

              return (
                <article
                  key={site.id}
                  className="overflow-hidden rounded-2xl border border-black/5 bg-white dark:border-white/10 dark:bg-brand-dark-2"
                >
                  <header className="flex flex-col gap-3 border-b border-black/5 p-5 dark:border-white/10 sm:flex-row sm:items-center sm:justify-between sm:px-6">
                    <div className="flex min-w-0 items-center gap-3">
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-blue/10 text-brand-blue">
                        <SatelliteDish size={20} />
                      </span>
                      <div className="min-w-0">
                        <h2 className="truncate font-semibold text-brand-dark dark:text-white">{site.siteName}</h2>
                        <p className="font-mono text-xs text-brand-gray dark:text-white/60">
                          {m.siteId} · {site.kitClientId ?? "—"}
                        </p>
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      <Pill tone={INSTALL_TONE[site.installationStatus]} title={m.installation}>
                        {opt.installationStatus[site.installationStatus]}
                      </Pill>
                      <Pill tone={DEPLOY_TONE[site.deploymentStatus]} title={m.deployment}>
                        {opt.deploymentStatus[site.deploymentStatus]}
                      </Pill>
                      <Pill tone={PAY_TONE[paymentStatus]} title={m.payment}>
                        {opt.paymentStatus[paymentStatus]}
                      </Pill>
                    </div>
                  </header>

                  <div className="grid gap-6 p-5 sm:px-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
                    <div className="min-w-0">
                      <dl className="grid grid-cols-2 gap-3 xl:grid-cols-4">
                        <Spec icon={<Gauge size={15} />} label={m.subscription} value={opt.subscriptionType[site.subscriptionType]} />
                        <Spec icon={<Satellite size={15} />} label={m.dishType} value={opt.dishType[site.dishType]} />
                        <Spec icon={<Receipt size={15} />} label={m.price} value={m.perMonth(formatUsdCents(monthlyCents))} />
                        <div className="rounded-xl bg-black/[0.03] p-3 dark:bg-white/5">
                          <dt className="flex items-center gap-1.5 text-xs text-brand-gray dark:text-white/60">
                            <Wifi size={15} /> {m.wifiPassword}
                          </dt>
                          <dd className="mt-1">
                            <RevealText value={decryptText(site.wifiPassword)} />
                          </dd>
                        </div>
                      </dl>

                      <div className="grid gap-x-6 sm:grid-cols-2">
                        <PaymentHistoryList transactions={historyBySiteId.get(site.id) ?? []} />
                        <ReceiptsList receipts={receiptsBySiteId.get(site.id) ?? []} />
                      </div>
                    </div>

                    <aside className="flex flex-col rounded-xl bg-gradient-to-br from-brand-blue/[0.07] to-[#22d3ee]/[0.05] p-5 dark:from-white/[0.06] dark:to-white/[0.02]">
                      <p className="text-xs font-semibold uppercase tracking-wide text-brand-gray dark:text-white/60">
                        {openInvoice ? m.amountDue : m.nextPayment}
                      </p>
                      <p className="mt-1 text-3xl font-bold tabular-nums text-brand-dark dark:text-white">
                        {formatUsdCents(priceCents)}
                      </p>
                      {openInvoice && (
                        <p className="mt-1 text-xs text-brand-gray dark:text-white/60">
                          <span className="font-mono">{openInvoice.invoiceNumber}</span> · {m.due(formatLongDate(openInvoice.dueDate, locale))}
                        </p>
                      )}
                      {renewal && (
                        <p className="mt-3 flex items-start gap-2 text-sm text-brand-dark dark:text-white">
                          <CalendarClock size={16} className="mt-0.5 shrink-0 text-brand-blue" />
                          <span>
                            {m.renewsOn(formatLongDate(renewal.renewsOn, locale))}
                            <span
                              className={`block text-xs ${renewal.daysLeft < 0 ? "font-semibold text-status-critical" : "text-brand-gray dark:text-white/60"}`}
                            >
                              {renewal.daysLeft < 0
                                ? t.starlink.dashboard.overdueBy(-renewal.daysLeft)
                                : t.starlink.dashboard.toRenewal(renewal.daysLeft)}
                            </span>
                          </span>
                        </p>
                      )}

                      <div className="mt-auto pt-2">
                        {payable ? (
                          <PayWithMobileMoneyButton
                            fieldName="siteId"
                            fieldValue={site.id}
                            priceLabel={formatUsdCents(priceCents)}
                            defaultPhone={mine?.numbers.momo ?? client.phone}
                            pendingDeposit={pendingDepositsBySiteId.get(site.id) ?? null}
                            action={initiateStarlinkDepositAction}
                            refreshAction={refreshStarlinkDepositStatusAction}
                            triggerClassName="mt-4 w-full rounded-full bg-brand-red px-4 py-2.5 text-sm font-semibold text-white shadow-sm shadow-brand-red/30 transition-transform hover:scale-[1.02] active:scale-[0.98]"
                          />
                        ) : (
                          <button
                            type="button"
                            disabled
                            className="mt-4 w-full cursor-not-allowed rounded-full border border-black/10 px-4 py-2.5 text-sm font-semibold text-brand-dark opacity-50 dark:border-white/15 dark:text-white"
                          >
                            {m.notDue}
                          </button>
                        )}
                      </div>
                    </aside>
                  </div>
                </article>
              );
            })}
            {client.sites.length === 0 && (
              <p className="rounded-xl border border-dashed border-black/15 dark:border-white/15 p-6 text-center text-sm text-brand-gray dark:text-white/60">
                {t.starlink.noSites}
              </p>
            )}
          </div>

          {invoices.length > 0 && (
            <section className="mt-6 overflow-hidden rounded-2xl border border-black/5 bg-white dark:border-white/10 dark:bg-brand-dark-2">
              <h2 className="border-b border-black/5 px-6 py-4 font-semibold text-brand-dark dark:border-white/10 dark:text-white">
                {m.invoices}
              </h2>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="hidden text-left text-xs uppercase tracking-wide text-brand-gray dark:text-white/50 sm:table-header-group">
                    <tr>
                      <th className="px-6 py-2 font-semibold">{m.invoice}</th>
                      <th className="px-3 py-2 font-semibold">{m.description}</th>
                      <th className="px-3 py-2 text-right font-semibold">{m.amount}</th>
                      <th className="px-6 py-2 text-right font-semibold">{m.status}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-black/5 dark:divide-white/10">
                    {invoices.map((inv) => (
                      <tr key={inv.id} className="flex flex-wrap items-center gap-x-3 px-6 py-3 transition-colors hover:bg-black/[0.02] dark:hover:bg-white/[0.03] sm:table-row sm:p-0">
                        <td className="sm:px-6 sm:py-3">
                          <a href={fileHref(inv.fileUrl ?? "#")} target="_blank" rel="noopener noreferrer" className="font-mono text-xs font-semibold text-brand-blue hover:underline">
                            {inv.invoiceNumber}
                          </a>
                        </td>
                        <td className="order-last w-full truncate text-brand-gray dark:text-white/60 sm:order-none sm:w-auto sm:max-w-md sm:px-3 sm:py-3">
                          {inv.lines[0]?.description}
                        </td>
                        <td className="ml-auto font-medium tabular-nums text-brand-dark dark:text-white sm:ml-0 sm:px-3 sm:py-3 sm:text-right">
                          {formatUsdCents(inv.totalCents)}
                        </td>
                        <td className="sm:px-6 sm:py-3 sm:text-right">
                          <Pill tone={inv.proforma ? "neutral" : inv.status === "paid" ? "good" : "warning"}>
                            {inv.proforma ? m.quotation : inv.status === "paid" ? m.paid : m.unpaid}
                          </Pill>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}
        </>
      )}
    </div>
  );
}

type Tone = "good" | "warning" | "critical" | "info" | "neutral";

const TONE_CLASS: Record<Tone, string> = {
  good: "bg-status-good/10 text-status-good",
  warning: "bg-status-warning/15 text-[#a06a00] dark:text-status-warning",
  critical: "bg-status-critical/10 text-status-critical",
  info: "bg-brand-blue/10 text-brand-blue",
  neutral: "bg-black/5 text-brand-gray dark:bg-white/10 dark:text-white/60",
};

const INSTALL_TONE: Record<string, Tone> = { pending: "neutral", scheduled: "info", in_progress: "info", completed: "good" };
const DEPLOY_TONE: Record<string, Tone> = { not_deployed: "neutral", deployed: "info", active: "good", suspended: "critical" };
const PAY_TONE: Record<string, Tone> = { paid: "good", pending: "warning", overdue: "critical" };

function Pill({ tone, title, children }: { tone: Tone; title?: string; children: React.ReactNode }) {
  return (
    <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold ${TONE_CLASS[tone]}`}>
      {title && <span className="font-medium opacity-70">{title}:</span>}
      {children}
    </span>
  );
}

function Spec({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  return (
    <div className="rounded-xl bg-black/[0.03] p-3 dark:bg-white/5">
      <dt className="flex items-center gap-1.5 text-xs text-brand-gray dark:text-white/60">
        {icon} {label}
      </dt>
      <dd className="mt-1 truncate font-semibold text-brand-dark dark:text-white">{value}</dd>
    </div>
  );
}

function Contact({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  return (
    <div className="flex min-w-0 items-center gap-3">
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand-blue/10 text-brand-blue">{icon}</span>
      <div className="min-w-0">
        <dt className="text-xs text-brand-gray dark:text-white/60">{label}</dt>
        <dd className="truncate text-sm font-medium text-brand-dark dark:text-white">{value || "—"}</dd>
      </div>
    </div>
  );
}

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  return ((parts[0]?.[0] ?? "") + (parts.length > 1 ? parts[parts.length - 1][0] : "")).toUpperCase() || "?";
}
