"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, FileText, Loader2, Mail, Plus, Receipt } from "lucide-react";
import { useToast } from "@/components/ui/toast";
import {
  markStarlinkInvoicePaidAction,
  resendStarlinkInvoiceAction,
  voidStarlinkInvoiceAction,
} from "@/lib/actions/starlink-invoices";
import InvoiceDialog, { type InvoiceKit } from "./InvoiceDialog";
import { fileHref } from "@/lib/files/href";

export type InvoiceRow = {
  id: string;
  invoiceNumber: string;
  kind: "subscription" | "kit_sale";
  proforma: boolean;
  siteName: string | null;
  issueDate: string;
  dueDate: string;
  summary: string;
  totalCents: number;
  status: "unpaid" | "paid" | "void";
  paymentNote: string | null;
  fileUrl: string | null;
  sentAt: string | null;
};

const STATUS_STYLE = {
  paid: "bg-green-600/10 text-green-700 dark:text-green-400",
  unpaid: "bg-brand-yellow/15 text-brand-dark dark:text-white",
  void: "bg-black/5 text-brand-gray line-through dark:bg-white/10 dark:text-white/60",
};

const money = (cents: number) => `USD ${(cents / 100).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

/** Invoices for one Starlink client: create renewals per kit or a kit sale, and settle them. */
export default function InvoicesPanel({
  client,
  kits,
  invoices,
  today,
  canVoid,
}: {
  client: { id: string; name: string; email: string; locale: "fr" | "en" };
  kits: InvoiceKit[];
  invoices: InvoiceRow[];
  today: string;
  canVoid: boolean;
}) {
  const [dialog, setDialog] = useState<{ kind: "subscription" | "kit_sale"; kit: InvoiceKit | null } | null>(null);
  const [paying, setPaying] = useState<string | null>(null);
  const [paymentNote, setPaymentNote] = useState("");
  const [sendPaid, setSendPaid] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [, startTransition] = useTransition();
  const { push } = useToast();
  const router = useRouter();

  function run(id: string, fn: () => Promise<{ ok: true } | { ok: false; message: string }>, success: string) {
    setBusy(id);
    startTransition(async () => {
      try {
        const result = await fn();
        push(result.ok ? success : result.message, { variant: result.ok ? "success" : "error" });
        if (result.ok) {
          setPaying(null);
          router.refresh();
        }
      } catch {
        push("Something went wrong. Please try again.", { variant: "error" });
      } finally {
        setBusy(null);
      }
    });
  }

  return (
    <div className="rounded-2xl border border-black/5 bg-white p-6 dark:border-white/10 dark:bg-brand-dark-2">
      <div className="flex flex-wrap items-center gap-2">
        {kits.map((kit) => (
          <button
            key={kit.id}
            type="button"
            onClick={() => setDialog({ kind: "subscription", kit })}
            className="flex items-center gap-1.5 rounded-full bg-brand-blue px-4 py-2 text-sm font-semibold text-white"
          >
            <Receipt size={15} /> Renewal invoice — {kit.siteName}
          </button>
        ))}
        <button
          type="button"
          onClick={() => setDialog({ kind: "kit_sale", kit: null })}
          className="flex items-center gap-1.5 rounded-full border border-black/10 px-4 py-2 text-sm font-semibold text-brand-dark hover:bg-black/5 dark:border-white/15 dark:text-white dark:hover:bg-white/10"
        >
          <Plus size={15} /> Kit sale / other invoice
        </button>
      </div>

      {kits.length > 0 && (
        <ul className="mt-3 space-y-0.5 text-xs text-brand-gray dark:text-white/60">
          {kits.map((k) => (
            <li key={k.id}>
              {k.siteName}: next period {k.period.start} → {k.period.end}, {k.priceCents > 0 ? money(k.priceCents) : "price not set"}
              {k.openInvoiceNumber ? ` · ${k.openInvoiceNumber} unpaid` : ""}
            </li>
          ))}
        </ul>
      )}

      <div className="mt-5 overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="text-xs uppercase tracking-wide text-brand-gray dark:text-white/60">
            <tr>
              <th className="py-2 pr-3">Invoice</th>
              <th className="py-2 pr-3">For</th>
              <th className="py-2 pr-3">Date / due</th>
              <th className="py-2 pr-3 text-right">Total</th>
              <th className="py-2 pr-3">Status</th>
              <th className="py-2 text-right">Actions</th>
            </tr>
          </thead>
          <tbody>
            {invoices.map((inv) => (
              <tr key={inv.id} className="border-t border-black/5 align-top dark:border-white/10">
                <td className="py-2.5 pr-3">
                  {inv.fileUrl ? (
                    <a href={fileHref(inv.fileUrl)} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 font-mono text-xs font-semibold text-brand-blue">
                      <FileText size={13} /> {inv.invoiceNumber}
                    </a>
                  ) : (
                    <span className="font-mono text-xs">{inv.invoiceNumber}</span>
                  )}
                  {inv.proforma && <span className="ml-1 text-xs text-brand-gray">(proforma)</span>}
                </td>
                <td className="max-w-xs py-2.5 pr-3 text-brand-dark dark:text-white">
                  <span className="line-clamp-2">{inv.summary}</span>
                  {inv.siteName && <span className="block text-xs text-brand-gray dark:text-white/60">{inv.siteName}</span>}
                </td>
                <td className="whitespace-nowrap py-2.5 pr-3 text-xs text-brand-gray dark:text-white/60">
                  {inv.issueDate}
                  <br />
                  due {inv.dueDate}
                </td>
                <td className="whitespace-nowrap py-2.5 pr-3 text-right font-medium text-brand-dark dark:text-white">{money(inv.totalCents)}</td>
                <td className="py-2.5 pr-3">
                  <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${STATUS_STYLE[inv.status]}`}>
                    {inv.proforma ? "Quotation" : inv.status === "paid" ? "Paid" : inv.status === "void" ? "Void" : "Unpaid"}
                  </span>
                  {inv.paymentNote && <span className="mt-1 block text-xs text-brand-gray dark:text-white/60">{inv.paymentNote}</span>}
                  <span className="mt-1 block text-xs text-brand-gray dark:text-white/60">{inv.sentAt ? "Emailed" : "Not emailed"}</span>
                </td>
                <td className="py-2.5 text-right">
                  <div className="flex flex-wrap justify-end gap-2 text-xs font-semibold">
                    {busy === inv.id && <Loader2 size={14} className="animate-spin text-brand-gray" />}
                    {inv.status === "unpaid" && !inv.proforma && (
                      <button
                        type="button"
                        onClick={() => {
                          setPaying(paying === inv.id ? null : inv.id);
                          setPaymentNote("");
                        }}
                        className="flex items-center gap-1 text-green-700 dark:text-green-400"
                      >
                        <CheckCircle2 size={13} /> Mark paid
                      </button>
                    )}
                    {inv.status !== "void" && (
                      <button
                        type="button"
                        disabled={busy === inv.id}
                        onClick={() => run(inv.id, () => resendStarlinkInvoiceAction(inv.id), `${inv.invoiceNumber} emailed again.`)}
                        className="flex items-center gap-1 text-brand-blue disabled:opacity-50"
                      >
                        <Mail size={13} /> Email again
                      </button>
                    )}
                    {canVoid && inv.status === "unpaid" && (
                      <button
                        type="button"
                        disabled={busy === inv.id}
                        onClick={() => run(inv.id, () => voidStarlinkInvoiceAction(inv.id), `${inv.invoiceNumber} voided.`)}
                        className="text-brand-red disabled:opacity-50"
                      >
                        Void
                      </button>
                    )}
                  </div>
                  {paying === inv.id && (
                    <div className="mt-2 space-y-2 rounded-lg border border-black/10 p-3 text-left dark:border-white/15">
                      <input
                        value={paymentNote}
                        onChange={(e) => setPaymentNote(e.target.value)}
                        placeholder="How it was paid, e.g. M-Pesa ref QX12AB34"
                        className="w-full rounded-md border border-black/10 px-2 py-1.5 text-xs dark:border-white/15 dark:bg-white/5 dark:text-white"
                      />
                      <label className="flex items-center gap-2 text-xs text-brand-dark dark:text-white">
                        <input type="checkbox" checked={sendPaid} onChange={(e) => setSendPaid(e.target.checked)} />
                        Email the paid invoice to the client
                      </label>
                      <button
                        type="button"
                        disabled={busy === inv.id}
                        onClick={() =>
                          run(
                            inv.id,
                            () => markStarlinkInvoicePaidAction(inv.id, paymentNote, sendPaid),
                            `${inv.invoiceNumber} marked paid${sendPaid ? " and emailed" : ""}.`
                          )
                        }
                        className="rounded-full bg-green-700 px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-60"
                      >
                        Confirm payment
                      </button>
                    </div>
                  )}
                </td>
              </tr>
            ))}
            {invoices.length === 0 && (
              <tr>
                <td colSpan={6} className="py-6 text-center text-brand-gray dark:text-white/60">
                  No invoices yet.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {dialog && (
        <InvoiceDialog
          client={client}
          kind={dialog.kind}
          kit={dialog.kit}
          kits={kits}
          today={today}
          onClose={() => setDialog(null)}
          onDone={(message, variant) => {
            push(message, { variant });
            setDialog(null);
            router.refresh();
          }}
        />
      )}
    </div>
  );
}
