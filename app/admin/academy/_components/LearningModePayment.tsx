"use client";

import { useState } from "react";
import PayWithMobileMoneyButton from "@/app/admin/_components/PayWithMobileMoneyButton";
import { referralDiscountedCents } from "@/lib/academy/pricing";
import { usePortalI18n } from "@/app/admin/_components/PortalI18n";
import { formatUsdCents } from "@/lib/content/money";
import type { LearningMode } from "@/lib/db/academy";

// The locked-course paywall: the student picks one of the course's priced
// learning modes, then pays that price through the shared mobile money
// button. The chosen mode travels as a form field and is re-validated
// against the course's prices server-side (initiateAcademyDepositAction).
export default function LearningModePayment({
  enrollmentId,
  options,
  initialMode,
  intakes,
  initialIntakeId,
  defaultPhone,
  pendingDeposit,
  paymentInFlight,
  action,
  refreshAction,
  referralPayPercent = null,
}: {
  enrollmentId: string;
  options: { mode: LearningMode; feeCents: number }[];
  initialMode: LearningMode | null;
  // The intakes a classroom learner can join; null = this course has none.
  intakes: { id: string; label: string }[] | null;
  initialIntakeId: string | null;
  defaultPhone: string;
  pendingDeposit: { pawapayId: string; status: string } | null;
  // While a deposit awaits approval the mode it was started with is locked
  // in — see the matching server-side check.
  paymentInFlight: boolean;
  action: (formData: FormData) => Promise<{ ok: true } | { ok: false; message: string }>;
  refreshAction: (pawapayId: string) => Promise<{ status: string }>;
  // The learner has an unused refer-a-friend reward: they pay
  // this percentage of the price (applied again server-side).
  referralPayPercent?: number | null;
}) {
  const { t } = usePortalI18n();
  const charge = (cents: number) => (referralPayPercent ? referralDiscountedCents(cents, referralPayPercent) : cents);
  const [mode, setMode] = useState<LearningMode>(
    options.find((o) => o.mode === initialMode)?.mode ?? options[0].mode
  );
  const selected = options.find((o) => o.mode === mode) ?? options[0];
  const [intakeId, setIntakeId] = useState(intakes?.find((i) => i.id === initialIntakeId)?.id ?? "");
  const asksIntake = selected.mode === "classroom" && intakes !== null;
  // A payment already on their phone keeps its button, to follow its status.
  const canPay = !asksIntake || !!intakeId || paymentInFlight;

  return (
    <div className="w-full">
      {referralPayPercent && (
        <p className="mb-3 rounded-xl bg-status-good/10 px-4 py-3 text-sm font-medium text-status-good">
          {t.payment.referralReward(referralPayPercent)}
        </p>
      )}
      <div className="grid gap-3 sm:grid-cols-2">
        {options.map((o) => (
          <label
            key={o.mode}
            className={`flex cursor-pointer flex-col rounded-xl border p-4 text-sm transition-colors ${
              o.mode === mode
                ? "border-brand-blue bg-brand-blue/5"
                : "border-black/10 dark:border-white/15"
            } ${paymentInFlight ? "cursor-not-allowed opacity-60" : ""}`}
          >
            <span className="flex items-center gap-2 font-medium text-brand-dark dark:text-white">
              <input
                type="radio"
                name="learningMode"
                value={o.mode}
                checked={o.mode === mode}
                disabled={paymentInFlight}
                onChange={() => setMode(o.mode)}
                className="accent-brand-blue"
              />
              {t.modes[o.mode]}
            </span>
            <span className="mt-1 flex items-baseline gap-2">
              <span className="text-lg font-bold text-brand-dark dark:text-white">{formatUsdCents(charge(o.feeCents))}</span>
              {referralPayPercent && (
                <span className="text-sm text-brand-gray line-through dark:text-white/50">{formatUsdCents(o.feeCents)}</span>
              )}
            </span>
            {o.mode === "classroom" && (
              <span className="mt-1 text-xs text-brand-gray dark:text-white/60">{t.modes.timetableNote}</span>
            )}
          </label>
        ))}
      </div>

      {asksIntake && intakes.length === 0 && !paymentInFlight && (
        <p className="mt-4 text-sm font-medium text-brand-dark dark:text-white">{t.intakes.noneOpen}</p>
      )}
      {asksIntake && intakes.length > 0 && (
        <label className="mt-4 block text-sm font-medium text-brand-dark dark:text-white">
          {t.intakes.label}
          <select
            value={intakeId}
            disabled={paymentInFlight}
            onChange={(e) => setIntakeId(e.target.value)}
            className="mt-1 w-full rounded-lg border border-black/10 bg-white px-4 py-2.5 font-normal disabled:opacity-60 dark:border-white/15 dark:bg-brand-dark-2"
          >
            <option value="" disabled>
              {t.intakes.choose}
            </option>
            {intakes.map((i) => (
              <option key={i.id} value={i.id}>
                {i.label}
              </option>
            ))}
          </select>
        </label>
      )}

      <div className={canPay ? "flex justify-end" : "hidden"}>
        <PayWithMobileMoneyButton
          fieldName="enrollmentId"
          fieldValue={enrollmentId}
          extraFields={{ learningMode: selected.mode, intakeId: asksIntake ? intakeId : "" }}
          priceLabel={formatUsdCents(charge(selected.feeCents))}
          defaultPhone={defaultPhone}
          pendingDeposit={pendingDeposit}
          action={action}
          refreshAction={refreshAction}
          triggerClassName="mt-4 flex items-center justify-center gap-2 rounded-full bg-brand-red px-6 py-3 text-sm font-semibold text-white"
        />
      </div>
    </div>
  );
}
