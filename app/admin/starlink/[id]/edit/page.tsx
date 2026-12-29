import { cardGrid } from "@/app/admin/_components/card-layout";
import { notFound } from "next/navigation";
import { getStarlinkClientById } from "@/lib/db/starlink";
import { getReceiptsForReference } from "@/lib/db/receipts";
import { getUsers } from "@/lib/db/users";
import { requireRole } from "@/lib/auth/rbac";
import StarlinkClientForm from "@/app/admin/starlink/_components/StarlinkClientForm";
import { getReportsBy } from "@/lib/db/reports";
import HelpRequestHistoryList from "@/app/admin/starlink/_components/HelpRequestHistoryList";
import BackLink from "@/app/admin/_components/BackLink";
import ResetLinkedPasswordButton from "@/app/admin/_components/ResetLinkedPasswordButton";
import ReceiptsList from "@/app/admin/_components/ReceiptsList";
import ReceiptUploadForm from "@/app/admin/_components/ReceiptUploadForm";
import InvoicesPanel from "@/app/admin/starlink/_components/InvoicesPanel";
import { getInvoicesForClient } from "@/lib/db/starlink-invoices";
import { getSettings } from "@/lib/db/settings";
import { withReadablePasswords } from "@/lib/starlink/site-passwords";
import { kitMonthlyPriceCents, nextBillingPeriod, todayIso } from "@/lib/starlink/billing";

export default async function EditStarlinkClientPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const session = await requireRole(["super_admin", "technician"]);

  const { id } = await params;
  const client = await getStarlinkClientById(id);
  if (!client) notFound();

  const [users, reports, receiptsBySiteId, invoices, settings] = await Promise.all([
    getUsers(),
    getReportsBy("client", client.id),
    Promise.all(client.sites.map((site) => getReceiptsForReference("starlink_subscription", site.id))).then(
      (lists) => new Map(client.sites.map((site, i) => [site.id, lists[i]]))
    ),
    getInvoicesForClient(client.id),
    getSettings(),
  ]);
  const siteName = new Map(client.sites.map((s) => [s.id, s.siteName]));
  const kits = client.sites.map((site) => ({
    id: site.id,
    siteName: site.siteName,
    priceCents: kitMonthlyPriceCents(site, settings.starlinkPricing),
    period: nextBillingPeriod(site),
    openInvoiceNumber:
      invoices.find((i) => i.siteId === site.id && i.kind === "subscription" && i.status === "unpaid" && !i.proforma)
        ?.invoiceNumber ?? null,
  }));
  const invoiceRows = invoices.map((i) => ({
    id: i.id,
    invoiceNumber: i.invoiceNumber,
    kind: i.kind,
    proforma: i.proforma,
    siteName: i.siteId ? (siteName.get(i.siteId) ?? null) : null,
    issueDate: i.issueDate,
    dueDate: i.dueDate,
    summary: i.lines.map((l) => l.description).join(" · "),
    totalCents: i.totalCents,
    status: i.status,
    paymentNote: i.paymentNote,
    fileUrl: i.fileUrl,
    sentAt: i.sentAt,
  }));
  const hasLinkedAccount = users.some((u) => u.linkedId === client.id);
  const resolvedByName = Object.fromEntries(users.map((u) => [u.id, u.name || u.email]));

  return (
    <div>
      <BackLink href="/admin/starlink" label="Back to Starlink Management" />

      <h1 className="mt-4 text-2xl font-bold text-brand-dark dark:text-white">Edit client</h1>

      {/* Password reset stays super_admin-only, so the button that triggers
          it (which calls a super_admin-only endpoint) shouldn't appear for
          a role that would just get a 403. */}
      {hasLinkedAccount && session.role === "super_admin" && (
        <div className="mt-6">
          <ResetLinkedPasswordButton linkedId={client.id} />
        </div>
      )}

      <div className="mt-6">
        <StarlinkClientForm client={withReadablePasswords(client)} />
      </div>

      <div className="mt-6 space-y-4">
        <h2 className="text-sm font-bold uppercase tracking-wide text-brand-dark dark:text-white">Invoices</h2>
        <InvoicesPanel
          client={{ id: client.id, name: client.name, email: client.email, locale: client.locale ?? "fr" }}
          kits={kits}
          invoices={invoiceRows}
          today={todayIso()}
          canVoid={session.role === "super_admin"}
        />
      </div>

      <div className="mt-6 space-y-4">
        <h2 className="text-sm font-bold uppercase tracking-wide text-brand-dark dark:text-white">Receipts</h2>
        <div className={cardGrid}>
          {client.sites.map((site) => (
            <div
              key={site.id}
              className="rounded-2xl border border-black/5 dark:border-white/10 bg-white dark:bg-brand-dark-2 p-6"
            >
              <p className="text-sm font-semibold text-brand-dark dark:text-white">{site.siteName}</p>
              <ReceiptsList receipts={receiptsBySiteId.get(site.id) ?? []} />
              <ReceiptUploadForm referenceType="starlink_subscription" referenceId={site.id} clientId={client.id} />
            </div>
          ))}
        </div>
        {client.sites.length === 0 && (
          <p className="rounded-xl border border-dashed border-black/15 dark:border-white/15 p-6 text-center text-sm text-brand-gray dark:text-white/60">
            No sites on file yet.
          </p>
        )}
      </div>

      <HelpRequestHistoryList reports={reports} resolvedByName={resolvedByName} />
    </div>
  );
}
