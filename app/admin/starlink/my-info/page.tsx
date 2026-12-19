import { redirect } from "next/navigation";
import { MapPin, Wifi } from "lucide-react";
import { getSession } from "@/lib/auth/rbac";
import { getStarlinkClientById } from "@/lib/db/starlink";
import { getSettings } from "@/lib/db/settings";
import { getPawaPayTransactionsForReference } from "@/lib/db/payments";
import { getReceiptsForReference } from "@/lib/db/receipts";
import { STARLINK_OPTION_LABELS } from "@/lib/content/starlink-options";
import { formatUsdCents } from "@/lib/content/money";
import { isSubscriptionPayable } from "@/lib/starlink/subscription";
import { initiateStarlinkDepositAction, refreshStarlinkDepositStatusAction } from "@/lib/actions/starlink";
import RevealText from "@/app/admin/_components/RevealText";
import PayWithMobileMoneyButton from "@/app/admin/_components/PayWithMobileMoneyButton";
import PaymentHistoryList from "@/app/admin/_components/PaymentHistoryList";
import ReceiptsList from "@/app/admin/_components/ReceiptsList";
import { getInvoicesForClient } from "@/lib/db/starlink-invoices";
import { kitMonthlyPriceCents, formatLongDate } from "@/lib/starlink/billing";

export default async function MyInfoPage() {
  const session = await getSession();
  if (session?.role !== "viewer" || session.viewerType !== "starlink_client") redirect("/admin/dashboard");

  const [client, settings] = await Promise.all([
    session.linkedId ? getStarlinkClientById(session.linkedId) : Promise.resolve(undefined),
    getSettings(),
  ]);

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

  return (
    <div>
      <h1 className="text-2xl font-bold text-brand-dark dark:text-white">My Info</h1>
      <p className="mt-1 text-brand-gray dark:text-white/60">
        Read-only — contact your administrator to update these details.
      </p>

      {!client ? (
        <p className="mt-4 rounded-2xl border border-dashed border-black/15 dark:border-white/15 p-6 text-sm text-brand-gray dark:text-white/60">
          Your account isn&apos;t linked to a Starlink client record yet. Contact your administrator.
        </p>
      ) : (
        <>
          <dl className="mt-6 max-w-lg space-y-2 rounded-2xl border border-black/5 dark:border-white/10 bg-white dark:bg-brand-dark-2 p-6 text-sm">
            <Row label="Client ID" value={client.clientId} />
            <Row label="Name" value={client.name} />
            <Row label="Email" value={client.email} />
            <Row label="Phone" value={client.phone} />
          </dl>

          <div className="mt-5 grid gap-5 sm:grid-cols-2">
            {client.sites.map((site) => {
              // An unpaid invoice sets what's due (it may include pro-rata
              // lines); otherwise it's this kit's monthly price.
              const openInvoice = invoices.find(
                (i) => i.siteId === site.id && i.kind === "subscription" && i.status === "unpaid" && !i.proforma
              );
              const monthlyCents = kitMonthlyPriceCents(site, settings.starlinkPricing);
              const priceCents = openInvoice?.totalCents ?? monthlyCents;
              const payable = Boolean(openInvoice) || isSubscriptionPayable(site.subscriptionStartDate, new Date());

              return (
                <div
                  key={site.id}
                  className="rounded-2xl border border-black/5 dark:border-white/10 bg-white dark:bg-brand-dark-2 p-6"
                >
                  <div className="flex items-center gap-2 text-brand-dark dark:text-white">
                    <MapPin size={16} className="text-brand-blue" />
                    <h2 className="font-semibold">{site.siteName}</h2>
                  </div>
                  <dl className="mt-4 space-y-2 text-sm">
                    <Row label="Site ID" value={site.kitClientId ?? "—"} />
                    <Row label="Subscription" value={STARLINK_OPTION_LABELS.subscriptionType[site.subscriptionType]} />
                    <Row label="Price" value={`${formatUsdCents(monthlyCents)}/mo`} />
                    {openInvoice && (
                      <Row
                        label="Amount due"
                        value={`${formatUsdCents(openInvoice.totalCents)} · ${openInvoice.invoiceNumber} (due ${formatLongDate(openInvoice.dueDate, "en")})`}
                      />
                    )}
                    <Row label="Dish type" value={STARLINK_OPTION_LABELS.dishType[site.dishType]} />
                    <Row
                      label="Installation"
                      value={STARLINK_OPTION_LABELS.installationStatus[site.installationStatus]}
                    />
                    <Row label="Deployment" value={STARLINK_OPTION_LABELS.deploymentStatus[site.deploymentStatus]} />
                    <Row label="Payment" value={STARLINK_OPTION_LABELS.paymentStatus[site.paymentStatus]} />
                    <div className="flex items-center justify-between">
                      <dt className="flex items-center gap-1 text-brand-gray dark:text-white/60">
                        <Wifi size={14} /> WiFi password
                      </dt>
                      <dd>
                        <RevealText value={site.wifiPassword} />
                      </dd>
                    </div>
                  </dl>

                  {payable ? (
                    <PayWithMobileMoneyButton
                      fieldName="siteId"
                      fieldValue={site.id}
                      priceLabel={formatUsdCents(priceCents)}
                      defaultPhone={client.phone}
                      pendingDeposit={pendingDepositsBySiteId.get(site.id) ?? null}
                      action={initiateStarlinkDepositAction}
                      refreshAction={refreshStarlinkDepositStatusAction}
                    />
                  ) : (
                    <button
                      type="button"
                      disabled
                      className="mt-4 w-full cursor-not-allowed rounded-full border border-black/10 px-4 py-2 text-sm font-semibold text-brand-dark opacity-50 dark:border-white/15 dark:text-white"
                    >
                      Not due for renewal yet
                    </button>
                  )}

                  <PaymentHistoryList transactions={historyBySiteId.get(site.id) ?? []} />
                  <ReceiptsList receipts={receiptsBySiteId.get(site.id) ?? []} />
                </div>
              );
            })}
            {client.sites.length === 0 && (
              <p className="rounded-xl border border-dashed border-black/15 dark:border-white/15 p-6 text-center text-sm text-brand-gray dark:text-white/60 sm:col-span-2">
                No sites on file yet.
              </p>
            )}
          </div>

          {invoices.length > 0 && (
            <div className="mt-6 rounded-2xl border border-black/5 dark:border-white/10 bg-white dark:bg-brand-dark-2 p-6">
              <h2 className="font-semibold text-brand-dark dark:text-white">Invoices</h2>
              <ul className="mt-3 divide-y divide-black/5 text-sm dark:divide-white/10">
                {invoices.map((inv) => (
                  <li key={inv.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                    <a href={inv.fileUrl ?? "#"} target="_blank" rel="noopener noreferrer" className="font-mono text-xs font-semibold text-brand-blue">
                      {inv.invoiceNumber}
                    </a>
                    <span className="flex-1 truncate px-2 text-brand-gray dark:text-white/60">{inv.lines[0]?.description}</span>
                    <span className="font-medium text-brand-dark dark:text-white">{formatUsdCents(inv.totalCents)}</span>
                    <span className="w-20 text-right text-xs font-semibold text-brand-gray dark:text-white/60">
                      {inv.proforma ? "Quotation" : inv.status === "paid" ? "Paid" : "Unpaid"}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </>
      )}
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between">
      <dt className="text-brand-gray dark:text-white/60">{label}</dt>
      <dd className="font-medium text-brand-dark dark:text-white">{value}</dd>
    </div>
  );
}
