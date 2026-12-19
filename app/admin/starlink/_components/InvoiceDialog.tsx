"use client";

import { createPortal } from "react-dom";
import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { ExternalLink, Loader2, Mail, Plus, Trash2, X } from "lucide-react";
import { useHasMounted } from "@/components/ui/useHasMounted";
import { previewStarlinkInvoiceAction, sendStarlinkInvoiceAction } from "@/lib/actions/starlink-invoices";
import { renderEmailLayout } from "@/lib/email/layout";
import { SALES_ADDRESS, SALES_FROM } from "@/lib/email/senders";
import { addDays, periodFrom, subscriptionLineDescription } from "@/lib/starlink/billing";

const INPUT =
  "w-full rounded-lg border border-black/10 dark:border-white/15 bg-white px-3 py-2 text-sm text-brand-dark dark:bg-white/5 dark:text-white";

export type InvoiceKit = {
  id: string;
  siteName: string;
  priceCents: number;
  period: { start: string; end: string };
  openInvoiceNumber: string | null;
};

type Line = { description: string; quantity: string; rate: string };

// Quick-add lines for a kit sale, from the last Invoicely quotations.
// Prices are only starting values — edit them per invoice.
const PRESETS: { fr: string; en: string; rate: string }[] = [
  { fr: "Kit Starlink Mini", en: "Starlink Mini kit", rate: "375" },
  { fr: "Kit Starlink Standard", en: "Starlink Standard kit", rate: "700" },
  { fr: "Installation, configuration et activation", en: "Installation, configuration & activation", rate: "100" },
  { fr: "Abonnement mensuel (1er mois)", en: "Monthly subscription (1st month)", rate: "70" },
];

const dollars = (cents: number) => (cents > 0 ? (cents / 100).toFixed(2).replace(/\.00$/, "") : "");

function money(cents: number) {
  return `USD ${(cents / 100).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function lineTotalCents(lines: Line[]) {
  return lines.reduce((sum, l) => {
    const q = Number(l.quantity || "1");
    const r = Number(l.rate.replace(",", "."));
    return Number.isFinite(q) && Number.isFinite(r) ? sum + Math.round(q * r * 100) : sum;
  }, 0);
}

/**
 * Staff composing a Starlink invoice: a monthly renewal for one kit (period
 * and price filled in from the kit) or a kit sale / other invoice. Step 2
 * shows the exact PDF and the email from sales@, editable before sending.
 */
export default function InvoiceDialog({
  client,
  kind,
  kit,
  kits,
  today,
  onClose,
  onDone,
}: {
  client: { id: string; name: string; email: string; locale: "fr" | "en" };
  kind: "subscription" | "kit_sale";
  kit: InvoiceKit | null;
  kits: InvoiceKit[];
  today: string;
  onClose: () => void;
  onDone: (message: string, variant: "success" | "error") => void;
}) {
  const mounted = useHasMounted();
  const [locale, setLocale] = useState(client.locale);
  const [siteId, setSiteId] = useState(kit?.id ?? "");
  const [proforma, setProforma] = useState(false);
  const [issueDate, setIssueDate] = useState(today);
  const [dueDate, setDueDate] = useState(addDays(today, 7));
  const [period, setPeriod] = useState(kit?.period ?? periodFrom(today));
  const [lines, setLines] = useState<Line[]>(() =>
    kind === "subscription" && kit
      ? [{ description: subscriptionLineDescription(kit.siteName, kit.period, client.locale), quantity: "1", rate: dollars(kit.priceCents) }]
      : [{ description: "", quantity: "1", rate: "" }]
  );
  const [note, setNote] = useState("");
  const [markPaid, setMarkPaid] = useState(false);
  const [paymentNote, setPaymentNote] = useState("");
  const [step, setStep] = useState<"details" | "review">("details");
  const [pdfUrl, setPdfUrl] = useState("");
  const [subject, setSubject] = useState("");
  const [html, setHtml] = useState("");
  const [bodyView, setBodyView] = useState<"preview" | "html">("preview");
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();
  // The subscription line follows the period/language until staff edit it.
  const autoLine = useRef(kind === "subscription");

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape" && !pending) onClose();
    }
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [onClose, pending]);

  useEffect(() => () => {
    if (pdfUrl) URL.revokeObjectURL(pdfUrl);
  }, [pdfUrl]);

  const kitName = kits.find((k) => k.id === siteId)?.siteName ?? "";
  function syncAutoLine(next: { start: string; end: string }, nextLocale: "fr" | "en") {
    if (!autoLine.current) return;
    setLines((ls) => ls.map((l, i) => (i === 0 ? { ...l, description: subscriptionLineDescription(kitName, next, nextLocale) } : l)));
  }

  function setPeriodStart(start: string) {
    if (!start) return;
    const next = periodFrom(start);
    setPeriod(next);
    syncAutoLine(next, locale);
  }

  function setPeriodEnd(end: string) {
    if (!end) return;
    const next = { start: period.start, end };
    setPeriod(next);
    syncAutoLine(next, locale);
  }

  function changeLocale(l: "fr" | "en") {
    setLocale(l);
    if (kind === "subscription") syncAutoLine(period, l);
  }

  function updateLine(i: number, patch: Partial<Line>) {
    if (i === 0 && patch.description !== undefined) autoLine.current = false;
    setLines((ls) => ls.map((l, j) => (j === i ? { ...l, ...patch } : l)));
  }

  const payload = () => ({
    clientId: client.id,
    siteId: siteId || null,
    kind,
    proforma: kind === "kit_sale" && proforma,
    locale,
    issueDate,
    dueDate,
    periodStart: period.start,
    periodEnd: period.end,
    lines,
    note,
    markPaid: !proforma && markPaid,
    paymentNote,
  });

  function review() {
    setError("");
    startTransition(async () => {
      const result = await previewStarlinkInvoiceAction(payload());
      if (!result.ok) {
        setError(result.message);
        return;
      }
      const bytes = Uint8Array.from(atob(result.pdfBase64), (c) => c.charCodeAt(0));
      setPdfUrl(URL.createObjectURL(new Blob([bytes], { type: "application/pdf" })));
      setSubject(result.subject);
      setHtml(result.html);
      setBodyView("preview");
      setStep("review");
    });
  }

  function send(withEmail: boolean) {
    setError("");
    startTransition(async () => {
      try {
        const result = await sendStarlinkInvoiceAction(payload(), withEmail ? { subject, html } : null);
        if (!result.ok) {
          setError(result.message);
          return;
        }
        if (result.warning) onDone(result.warning, "error");
        else
          onDone(
            result.emailed
              ? `Invoice ${result.invoiceNumber} sent to ${client.email}.`
              : `Invoice ${result.invoiceNumber} saved — not emailed.`,
            "success"
          );
      } catch {
        setError("Something went wrong. Please try again.");
      }
    });
  }

  const emailDoc = useMemo(
    () =>
      renderEmailLayout({ body: html, subject, from: SALES_FROM }).replaceAll(
        "https://www.cyberpolco.com/email-signature/",
        "/email-signature/"
      ),
    [html, subject]
  );

  if (!mounted) return null;
  const total = lineTotalCents(lines);
  const openNumber = kits.find((k) => k.id === siteId)?.openInvoiceNumber;

  return createPortal(
    <div className="fixed inset-0 z-[110] flex items-center justify-center p-4">
      <div className="fb-dialog-overlay absolute inset-0 bg-black/50" onClick={() => !pending && onClose()} aria-hidden="true" />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="invoice-dialog-title"
        className="fb-dialog-panel relative flex max-h-[94vh] w-full max-w-3xl flex-col rounded-2xl bg-white shadow-xl dark:bg-brand-dark-2"
      >
        <div className="flex items-start justify-between gap-4 border-b border-black/5 px-6 py-4 dark:border-white/10">
          <div>
            <h2 id="invoice-dialog-title" className="text-base font-bold text-brand-dark dark:text-white">
              {kind === "subscription" ? `Renewal invoice — ${kitName || "kit"}` : "Kit sale / other invoice"} · {client.name}
            </h2>
            <p className="text-xs text-brand-gray dark:text-white/60">
              Step {step === "details" ? "1" : "2"} of 2: {step === "details" ? "invoice details" : "check the PDF and email"}
            </p>
          </div>
          <button type="button" onClick={onClose} disabled={pending} aria-label="Close" className="rounded-md p-1 text-brand-gray hover:bg-black/5 dark:hover:bg-white/10">
            <X size={18} />
          </button>
        </div>

        <div className="flex-1 space-y-5 overflow-y-auto px-6 py-5 text-sm">
          {step === "details" ? (
            <>
              {kind === "subscription" && openNumber && (
                <p className="rounded-lg bg-brand-yellow/15 px-3 py-2 text-brand-dark dark:text-white">
                  {openNumber} for this kit is still unpaid. Mark it paid (or void it) first, unless you mean to bill another period.
                </p>
              )}

              <div className="grid gap-4 sm:grid-cols-3">
                {kind === "kit_sale" && (
                  <Field label="Kit (optional)">
                    <select value={siteId} onChange={(e) => setSiteId(e.target.value)} className={INPUT}>
                      <option value="">— Not linked to a kit —</option>
                      {kits.map((k) => (
                        <option key={k.id} value={k.id}>
                          {k.siteName}
                        </option>
                      ))}
                    </select>
                  </Field>
                )}
                <Field label="Invoice date">
                  <input type="date" value={issueDate} onChange={(e) => setIssueDate(e.target.value)} className={INPUT} />
                </Field>
                <Field label={proforma ? "Valid until" : "Due date"}>
                  <input type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} className={INPUT} />
                </Field>
                <Field label="Language">
                  <select value={locale} onChange={(e) => changeLocale(e.target.value as "fr" | "en")} className={INPUT}>
                    <option value="fr">Français</option>
                    <option value="en">English</option>
                  </select>
                </Field>
              </div>

              {kind === "subscription" && (
                <div className="grid gap-4 sm:grid-cols-3">
                  <Field label="Period starts">
                    <input type="date" value={period.start} onChange={(e) => setPeriodStart(e.target.value)} className={INPUT} />
                  </Field>
                  <Field label="Period ends">
                    <input type="date" value={period.end} onChange={(e) => setPeriodEnd(e.target.value)} className={INPUT} />
                  </Field>
                  <p className="self-end pb-2 text-xs text-brand-gray dark:text-white/60">
                    When this invoice is paid, the kit&apos;s next period starts the day after it ends.
                  </p>
                </div>
              )}

              <div>
                <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                  <span className="font-medium text-brand-dark dark:text-white">Lines</span>
                  {kind === "kit_sale" && (
                    <div className="flex flex-wrap gap-1.5">
                      {PRESETS.map((p) => (
                        <button
                          key={p.en}
                          type="button"
                          onClick={() =>
                            setLines((ls) => [
                              ...ls.filter((l) => l.description || l.rate),
                              { description: locale === "fr" ? p.fr : p.en, quantity: "1", rate: p.rate },
                            ])
                          }
                          className="rounded-full border border-black/10 px-2.5 py-1 text-xs font-medium text-brand-dark hover:bg-black/5 dark:border-white/15 dark:text-white dark:hover:bg-white/10"
                        >
                          + {locale === "fr" ? p.fr : p.en}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
                <div className="space-y-2">
                  {lines.map((l, i) => (
                    <div key={i} className="grid grid-cols-[1fr_4rem_6rem_2rem] items-center gap-2">
                      <input
                        value={l.description}
                        onChange={(e) => updateLine(i, { description: e.target.value })}
                        placeholder="Description"
                        className={INPUT}
                      />
                      <input
                        value={l.quantity}
                        onChange={(e) => updateLine(i, { quantity: e.target.value })}
                        inputMode="numeric"
                        aria-label="Quantity"
                        className={INPUT}
                      />
                      <input
                        value={l.rate}
                        onChange={(e) => updateLine(i, { rate: e.target.value })}
                        inputMode="decimal"
                        placeholder="USD"
                        aria-label="Rate in USD"
                        className={INPUT}
                      />
                      <button
                        type="button"
                        onClick={() => setLines((ls) => (ls.length > 1 ? ls.filter((_, j) => j !== i) : ls))}
                        aria-label="Remove line"
                        className="text-brand-red disabled:opacity-30"
                        disabled={lines.length === 1}
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  ))}
                </div>
                <div className="mt-2 flex items-center justify-between">
                  <button
                    type="button"
                    onClick={() => setLines((ls) => [...ls, { description: "", quantity: "1", rate: "" }])}
                    className="flex items-center gap-1 text-xs font-semibold text-brand-blue"
                  >
                    <Plus size={14} /> Add line
                  </button>
                  <span className="font-semibold text-brand-dark dark:text-white">Total {money(total)}</span>
                </div>
                <p className="mt-1 text-xs text-brand-gray dark:text-white/60">
                  Use a negative price for a discount or pro-rata credit, e.g. -35.
                </p>
              </div>

              <Field label="Note on the invoice (optional)">
                <textarea
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  rows={2}
                  placeholder="e.g. 2nd month offered by Cyber PolCo"
                  className={INPUT}
                />
              </Field>

              <div className="space-y-3 rounded-xl border border-black/5 p-4 dark:border-white/10">
                {kind === "kit_sale" && (
                  <label className="flex items-center gap-2 text-brand-dark dark:text-white">
                    <input type="checkbox" checked={proforma} onChange={(e) => setProforma(e.target.checked)} />
                    Proforma invoice (quotation) — not a request for payment yet
                  </label>
                )}
                {!proforma && (
                  <>
                    <label className="flex items-center gap-2 text-brand-dark dark:text-white">
                      <input type="checkbox" checked={markPaid} onChange={(e) => setMarkPaid(e.target.checked)} />
                      Already paid — send it marked paid (balance 0)
                    </label>
                    {markPaid && (
                      <input
                        value={paymentNote}
                        onChange={(e) => setPaymentNote(e.target.value)}
                        placeholder="How it was paid, e.g. M-Pesa ref QX12AB34 (only staff see this)"
                        className={INPUT}
                      />
                    )}
                  </>
                )}
              </div>
            </>
          ) : (
            <>
              <div className="rounded-lg bg-brand-dark-2/5 px-3 py-2 text-xs text-brand-gray dark:bg-white/5 dark:text-white/60">
                From <span className="font-medium">{SALES_ADDRESS}</span> to <span className="font-medium">{client.email}</span>, with the PDF
                attached. The invoice number (INV-CPC-SL-…) is assigned when you send.
              </div>
              <div>
                <div className="mb-1 flex items-center justify-between">
                  <span className="font-medium text-brand-dark dark:text-white">Invoice PDF</span>
                  <a href={pdfUrl} target="_blank" rel="noopener noreferrer" className="flex items-center gap-1 text-xs font-semibold text-brand-blue">
                    <ExternalLink size={13} /> Open in a new tab
                  </a>
                </div>
                <iframe title="Invoice PDF preview" src={pdfUrl} className="h-[460px] w-full rounded-xl border border-black/10 dark:border-white/15" />
              </div>
              <Field label="Email subject">
                <input value={subject} onChange={(e) => setSubject(e.target.value)} className={INPUT} />
              </Field>
              <div>
                <div className="mb-1 flex items-center justify-between">
                  <span className="font-medium text-brand-dark dark:text-white">Email message</span>
                  <div className="flex items-center gap-0.5 rounded-lg border border-black/10 p-1 text-xs font-semibold dark:border-white/15">
                    {(["preview", "html"] as const).map((v) => (
                      <button
                        key={v}
                        type="button"
                        onClick={() => setBodyView(v)}
                        aria-pressed={bodyView === v}
                        className={`rounded-md px-2.5 py-1 ${
                          bodyView === v ? "bg-brand-blue text-white" : "text-brand-gray hover:bg-black/5 dark:text-white/60 dark:hover:bg-white/10"
                        }`}
                      >
                        {v === "preview" ? "Preview" : "Edit"}
                      </button>
                    ))}
                  </div>
                </div>
                {bodyView === "preview" ? (
                  <iframe title="Email preview" srcDoc={emailDoc} sandbox="" className="h-[360px] w-full rounded-xl border border-black/10 bg-[#f1f2f7] dark:border-white/15" />
                ) : (
                  <textarea value={html} onChange={(e) => setHtml(e.target.value)} rows={14} className={`${INPUT} font-mono text-xs`} />
                )}
              </div>
            </>
          )}
          {error && <p className="text-brand-red">{error}</p>}
        </div>

        <div className="flex flex-wrap items-center justify-end gap-2 border-t border-black/5 px-6 py-4 dark:border-white/10">
          {step === "review" ? (
            <>
              <button
                type="button"
                onClick={() => setStep("details")}
                disabled={pending}
                className="mr-auto text-sm font-semibold text-brand-gray hover:text-brand-dark disabled:opacity-50 dark:text-white/60 dark:hover:text-white"
              >
                ← Back to details
              </button>
              <button
                type="button"
                onClick={() => send(false)}
                disabled={pending}
                className="rounded-full border border-black/10 px-4 py-2 text-sm font-semibold text-brand-dark hover:bg-black/5 disabled:opacity-50 dark:border-white/15 dark:text-white dark:hover:bg-white/10"
              >
                Save without emailing
              </button>
              <button
                type="button"
                onClick={() => send(true)}
                disabled={pending}
                className="flex items-center gap-2 rounded-full bg-brand-blue px-4 py-2 text-sm font-semibold text-white disabled:opacity-70"
              >
                {pending ? <Loader2 size={15} className="animate-spin" /> : <Mail size={15} />}
                Send invoice
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={review}
              disabled={pending}
              className="flex items-center gap-2 rounded-full bg-brand-blue px-4 py-2 text-sm font-semibold text-white disabled:opacity-70"
            >
              {pending && <Loader2 size={15} className="animate-spin" />}
              Next: preview
            </button>
          )}
        </div>
      </div>
    </div>,
    document.body
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1 block font-medium text-brand-dark dark:text-white">{label}</span>
      {children}
    </label>
  );
}
