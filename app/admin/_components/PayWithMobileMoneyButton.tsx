"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { useToast } from "@/components/ui/toast";
import ConfirmDialog from "./ConfirmDialog";
import { usePortalI18n } from "./PortalI18n";

// Deposits that haven't reached a final state yet — see lib/pawapay/client.ts.
const IN_FLIGHT_STATUSES = new Set(["PENDING", "ACCEPTED", "PROCESSING", "IN_RECONCILIATION"]);

// Polling interval for the status-poll fallback (see e.g.
// refreshStarlinkDepositStatusAction/refreshAcademyDepositStatusAction) —
// only matters when PawaPay's webhook can't reach this server (e.g. local
// dev with no public HTTPS URL).
const POLL_INTERVAL_MS = 4000;

// Keeps the number in the one shape PawaPay and PHONE_REGEX accept,
// "+243828117710": digits only, always behind a single leading "+" —
// spaces, dashes and anything else are dropped as they're typed or pasted.
function normalizePhone(value: string): string {
  const digits = value.replace(/\D/g, "");
  return digits ? `+${digits}` : "";
}

const DEFAULT_TRIGGER_CLASS =
  "mt-4 w-full rounded-full border border-black/10 px-4 py-2 text-sm font-semibold text-brand-dark hover:bg-black/5 dark:border-white/15 dark:text-white dark:hover:bg-white/10";

// Shared by the Starlink subscription renewal and Academy enrollment fee
// flows — both are "self-service, click Pay, confirm a mobile money number"
// with the same PawaPay deposit + poll/webhook reconciliation shape (see
// lib/pawapay/reconcile.ts). fieldName/fieldValue is the one thing that
// differs (siteId vs enrollmentId).
export default function PayWithMobileMoneyButton({
  fieldName,
  fieldValue,
  extraFields,
  priceLabel,
  defaultPhone,
  pendingDeposit,
  action,
  refreshAction,
  triggerClassName = DEFAULT_TRIGGER_CLASS,
}: {
  fieldName: string;
  fieldValue: string;
  // Any further form fields the action reads (e.g. Academy's learningMode).
  extraFields?: Record<string, string>;
  priceLabel: string;
  defaultPhone: string;
  pendingDeposit: { pawapayId: string; status: string } | null;
  action: (formData: FormData) => Promise<{ ok: true } | { ok: false; message: string }>;
  refreshAction: (pawapayId: string) => Promise<{ status: string }>;
  triggerClassName?: string;
}) {
  const [open, setOpen] = useState(false);
  const [phone, setPhone] = useState(() => normalizePhone(defaultPhone));
  const [isPending, startTransition] = useTransition();
  const { push } = useToast();
  const router = useRouter();
  const { locale, t } = usePortalI18n();

  const showPending = !!pendingDeposit && IN_FLIGHT_STATUSES.has(pendingDeposit.status);

  // Polls the fallback status check on an interval rather than relying only
  // on the webhook — clearInterval stops it as soon as this closure sees a
  // final status, independently of whether/when the resulting
  // router.refresh() delivers a fresh pendingDeposit prop back down.
  useEffect(() => {
    if (!showPending || !pendingDeposit) return;
    const interval = setInterval(async () => {
      const { status } = await refreshAction(pendingDeposit.pawapayId);
      if (status === "COMPLETED" || status === "FAILED") {
        clearInterval(interval);
        router.refresh();
        push(status === "COMPLETED" ? t.payment.confirmed : t.payment.failed, {
          variant: status === "COMPLETED" ? "success" : "error",
        });
      }
    }, POLL_INTERVAL_MS);
    return () => clearInterval(interval);
  }, [showPending, pendingDeposit, refreshAction, router, push, t]);

  function handleConfirm() {
    startTransition(async () => {
      const formData = new FormData();
      formData.set(fieldName, fieldValue);
      for (const [name, value] of Object.entries(extraFields ?? {})) formData.set(name, value);
      formData.set("phoneNumber", phone);
      // The action returns a result rather than throwing for expected
      // failures — see the comment on initiateStarlinkDepositAction for why
      // (Next.js scrubs thrown Server Action error messages in production).
      const result = await action(formData);
      if (!result.ok) {
        push(result.message, { variant: "error" });
        return;
      }
      setOpen(false);
      router.refresh();
      push(t.payment.requestSent, { variant: "success" });
    });
  }

  if (showPending) {
    return (
      <div className="mt-4 flex items-center justify-center gap-2 rounded-full border border-dashed border-black/15 px-4 py-2 text-sm text-brand-gray dark:border-white/15 dark:text-white/60">
        <Loader2 size={14} className="animate-spin" />
        {t.payment.awaiting}
      </div>
    );
  }

  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className={triggerClassName}>
        {t.payment.pay(priceLabel)}
      </button>
      {open && (
        <ConfirmDialog
          title={t.payment.confirmTitle}
          body={t.payment.confirmBody(priceLabel)}
          confirmLabel={t.payment.sendRequest}
          pending={isPending}
          onConfirm={handleConfirm}
          onCancel={() => setOpen(false)}
        >
          <label className="mt-4 block text-sm">
            <span className="text-brand-gray dark:text-white/60">{t.payment.numberLabel}</span>
            <input
              type="tel"
              value={phone}
              onChange={(e) => setPhone(normalizePhone(e.target.value))}
              placeholder="+243828117710"
              inputMode="tel"
              disabled={isPending}
              className="mt-1 w-full rounded-lg border border-black/10 bg-transparent px-3 py-2 text-sm text-brand-dark disabled:opacity-50 dark:border-white/15 dark:text-white"
            />
            <span className="mt-1 block text-xs text-brand-gray dark:text-white/50">
              {t.payment.numberHint}
            </span>
          </label>
          <p className="mt-3 text-xs text-brand-gray dark:text-white/50">
            {t.payment.refundNotice}{" "}
            <a href={`/${locale}/refunds`} target="_blank" rel="noopener" className="font-semibold text-brand-blue underline">
              {t.payment.refundLink}
            </a>
            .
          </p>
        </ConfirmDialog>
      )}
    </>
  );
}
