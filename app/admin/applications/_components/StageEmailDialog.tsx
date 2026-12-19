"use client";

import { createPortal } from "react-dom";
import { useEffect, useMemo, useState, useTransition } from "react";
import { Loader2, Mail, X } from "lucide-react";
import { useHasMounted } from "@/components/ui/useHasMounted";
import type { Application, EmailStage, StageDetailsFor } from "@/lib/types/applications";
import { previewStageEmailAction, moveApplicationToEmailStageAction } from "@/lib/actions/applications";
import { EMPTY_DETAILS, HR_FROM, HR_ADDRESS } from "@/lib/applications/stage-email";
import { renderEmailLayout } from "@/lib/email/layout";

const INPUT =
  "w-full rounded-lg border border-black/10 dark:border-white/15 bg-white px-3 py-2 text-sm text-brand-dark dark:bg-white/5 dark:text-white";

const TITLES: Record<EmailStage, string> = {
  interview: "Invite to interview",
  offer: "Make an offer",
  hired: "Confirm hire",
  rejected: "Reject application",
};

// Strips the stored email bookkeeping so only form fields are prefilled.
function initialDetails<S extends EmailStage>(application: Application, stage: S): StageDetailsFor[S] {
  const saved = application.stageDetails?.[stage] as Record<string, unknown> | undefined;
  const base = EMPTY_DETAILS[stage] as Record<string, unknown>;
  if (!saved) return { ...base } as StageDetailsFor[S];
  return Object.fromEntries(Object.keys(base).map((k) => [k, saved[k] ?? base[k]])) as StageDetailsFor[S];
}

/**
 * Opens when a candidate is moved to Interview, Offer, Hired or Rejected:
 * HR sets the details for that stage, then reviews and edits the email the
 * candidate will get (from hr@) before it's sent. "Move without email"
 * moves the candidate and keeps the details, but sends nothing.
 */
export default function StageEmailDialog({
  application,
  stage,
  onClose,
  onMoved,
}: {
  application: Application;
  stage: EmailStage;
  onClose: () => void;
  onMoved: (result: { emailed: boolean }) => void;
}) {
  const mounted = useHasMounted();
  const [step, setStep] = useState<"details" | "email">("details");
  const [locale, setLocale] = useState<"fr" | "en">(application.locale ?? "fr");
  const [details, setDetails] = useState<Record<string, string>>(
    () => initialDetails(application, stage) as unknown as Record<string, string>
  );
  const [subject, setSubject] = useState("");
  const [html, setHtml] = useState("");
  const [bodyView, setBodyView] = useState<"preview" | "html">("preview");
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape" && !pending) onClose();
    }
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [onClose, pending]);

  const previewDoc = useMemo(
    () =>
      // The admin CSP only allows this site's images, as on /admin/templates.
      renderEmailLayout({ body: html, subject, from: HR_FROM }).replaceAll(
        "https://www.cyberpolco.com/email-signature/",
        "/email-signature/"
      ),
    [html, subject]
  );

  const set = (key: string) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) =>
    setDetails((d) => ({ ...d, [key]: e.target.value }));

  function reviewEmail() {
    setError("");
    startTransition(async () => {
      const result = await previewStageEmailAction(application.id, stage, locale, details);
      if (!result.ok) {
        setError(result.message);
        return;
      }
      setSubject(result.subject);
      setHtml(result.html);
      setBodyView("preview");
      setStep("email");
    });
  }

  function move(sendIt: boolean) {
    setError("");
    startTransition(async () => {
      try {
        const result = await moveApplicationToEmailStageAction(
          application.id,
          stage,
          details,
          sendIt ? { subject, html } : null
        );
        if (!result.ok) {
          setError(result.message);
          return;
        }
        onMoved({ emailed: sendIt });
      } catch {
        setError("Something went wrong. Please try again.");
      }
    });
  }

  if (!mounted) return null;

  return createPortal(
    <div className="fixed inset-0 z-[110] flex items-center justify-center p-4">
      <div className="fb-dialog-overlay absolute inset-0 bg-black/50" onClick={() => !pending && onClose()} aria-hidden="true" />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="stage-email-title"
        className="fb-dialog-panel relative flex max-h-[92vh] w-full max-w-2xl flex-col rounded-2xl bg-white shadow-xl dark:bg-brand-dark-2"
      >
        <div className="flex items-start justify-between gap-4 border-b border-black/5 px-6 py-4 dark:border-white/10">
          <div>
            <h2 id="stage-email-title" className="text-base font-bold text-brand-dark dark:text-white">
              {TITLES[stage]} — {application.name}
            </h2>
            <p className="text-xs text-brand-gray dark:text-white/60">
              {application.jobTitle} · Step {step === "details" ? "1" : "2"} of 2:{" "}
              {step === "details" ? "details" : "review the email"}
            </p>
          </div>
          <button type="button" onClick={onClose} disabled={pending} aria-label="Close" className="rounded-md p-1 text-brand-gray hover:bg-black/5 dark:hover:bg-white/10">
            <X size={18} />
          </button>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto px-6 py-5">
          {step === "details" ? (
            <>
              <DetailsFields stage={stage} details={details} set={set} />
              <Field label="Note for the candidate (optional)">
                <textarea
                  value={details.message}
                  onChange={set("message")}
                  rows={3}
                  placeholder={
                    stage === "rejected"
                      ? "e.g. feedback on the interview"
                      : "Added to the email, e.g. what to bring or prepare"
                  }
                  className={INPUT}
                />
              </Field>
              <div className="flex items-center gap-3 text-sm">
                <span className="font-medium text-brand-dark dark:text-white">Email language</span>
                <LocaleToggle value={locale} onChange={setLocale} />
                <span className="text-xs text-brand-gray dark:text-white/60">
                  They applied in {application.locale === "en" ? "English" : "French"}.
                </span>
              </div>
            </>
          ) : (
            <>
              <div className="rounded-lg bg-brand-dark-2/5 px-3 py-2 text-xs text-brand-gray dark:bg-white/5 dark:text-white/60">
                From <span className="font-medium">{HR_ADDRESS}</span> to{" "}
                <span className="font-medium">{application.email}</span>. Replies go to {HR_ADDRESS}.
              </div>
              <Field label="Subject">
                <input value={subject} onChange={(e) => setSubject(e.target.value)} className={INPUT} />
              </Field>
              <div>
                <div className="mb-1 flex items-center justify-between">
                  <span className="text-sm font-medium text-brand-dark dark:text-white">Message</span>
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
                  <iframe
                    title="Email preview"
                    srcDoc={previewDoc}
                    sandbox=""
                    className="h-[420px] w-full rounded-xl border border-black/10 bg-[#f1f2f7] dark:border-white/15"
                  />
                ) : (
                  <>
                    <textarea
                      value={html}
                      onChange={(e) => setHtml(e.target.value)}
                      rows={16}
                      className={`${INPUT} font-mono text-xs`}
                    />
                    <p className="mt-1 text-xs text-brand-gray dark:text-white/60">
                      Change only this email here. To change the wording for every candidate, edit the template under
                      Email templates.
                    </p>
                  </>
                )}
              </div>
            </>
          )}
          {error && <p className="text-sm text-brand-red">{error}</p>}
        </div>

        <div className="flex flex-wrap items-center justify-end gap-2 border-t border-black/5 px-6 py-4 dark:border-white/10">
          {step === "email" && (
            <button
              type="button"
              onClick={() => setStep("details")}
              disabled={pending}
              className="mr-auto text-sm font-semibold text-brand-gray hover:text-brand-dark disabled:opacity-50 dark:text-white/60 dark:hover:text-white"
            >
              ← Back to details
            </button>
          )}
          <button
            type="button"
            onClick={() => move(false)}
            disabled={pending}
            className="rounded-full border border-black/10 px-4 py-2 text-sm font-semibold text-brand-dark hover:bg-black/5 disabled:opacity-50 dark:border-white/15 dark:text-white dark:hover:bg-white/10"
          >
            Move without email
          </button>
          {step === "details" ? (
            <button
              type="button"
              onClick={reviewEmail}
              disabled={pending}
              className="flex items-center gap-2 rounded-full bg-brand-blue px-4 py-2 text-sm font-semibold text-white disabled:opacity-70"
            >
              {pending && <Loader2 size={15} className="animate-spin" />}
              Next: review email
            </button>
          ) : (
            <button
              type="button"
              onClick={() => move(true)}
              disabled={pending}
              className={`flex items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold text-white disabled:opacity-70 ${
                stage === "rejected" ? "bg-brand-red" : "bg-brand-blue"
              }`}
            >
              {pending ? <Loader2 size={15} className="animate-spin" /> : <Mail size={15} />}
              Send email &amp; move
            </button>
          )}
        </div>
      </div>
    </div>,
    document.body
  );
}

function DetailsFields({
  stage,
  details,
  set,
}: {
  stage: EmailStage;
  details: Record<string, string>;
  set: (key: string) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => void;
}) {
  if (stage === "interview") {
    const where =
      details.format === "online"
        ? { label: "Meeting link", placeholder: "https://meet.google.com/…" }
        : details.format === "phone"
          ? { label: "Phone number we'll call", placeholder: "+243 …" }
          : { label: "Address", placeholder: "Office address, floor, landmark" };
    return (
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Date">
          <input type="date" value={details.date} onChange={set("date")} className={INPUT} />
        </Field>
        <Field label="Time (Kinshasa, UTC+1)">
          <input type="time" value={details.time} onChange={set("time")} className={INPUT} />
        </Field>
        <Field label="Format">
          <select value={details.format} onChange={set("format")} className={INPUT}>
            <option value="online">Online (video call)</option>
            <option value="in_person">In person</option>
            <option value="phone">Phone</option>
          </select>
        </Field>
        <Field label={where.label}>
          <input value={details.location} onChange={set("location")} placeholder={where.placeholder} className={INPUT} />
        </Field>
      </div>
    );
  }

  if (stage === "offer") {
    return (
      <div className="space-y-4">
        <Field label="Pay">
          <div className="flex gap-4 text-sm text-brand-dark dark:text-white">
            {(
              [
                ["salary", "Salary"],
                ["share", "% revenue share"],
              ] as const
            ).map(([v, label]) => (
              <label key={v} className="flex items-center gap-2">
                <input
                  type="radio"
                  name="compensationType"
                  value={v}
                  checked={details.compensationType === v}
                  onChange={set("compensationType")}
                />
                {label}
              </label>
            ))}
          </div>
        </Field>
        {details.compensationType === "salary" ? (
          <div className="grid gap-4 sm:grid-cols-3">
            <Field label="Amount">
              <input inputMode="decimal" value={details.salaryAmount} onChange={set("salaryAmount")} placeholder="800" className={INPUT} />
            </Field>
            <Field label="Currency">
              <select value={details.salaryCurrency} onChange={set("salaryCurrency")} className={INPUT}>
                <option value="USD">USD</option>
                <option value="CDF">CDF</option>
              </select>
            </Field>
            <Field label="Per">
              <select value={details.salaryPeriod} onChange={set("salaryPeriod")} className={INPUT}>
                <option value="month">Month</option>
                <option value="year">Year</option>
              </select>
            </Field>
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-[8rem_1fr]">
            <Field label="Share (%)">
              <input inputMode="decimal" value={details.sharePercent} onChange={set("sharePercent")} placeholder="15" className={INPUT} />
            </Field>
            <Field label="Of what">
              <input
                value={details.shareBasis}
                onChange={set("shareBasis")}
                placeholder="of the revenue from the projects you deliver"
                className={INPUT}
              />
            </Field>
          </div>
        )}
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Proposed start date">
            <input type="date" value={details.startDate} onChange={set("startDate")} className={INPUT} />
          </Field>
          <Field label="Reply by">
            <input type="date" value={details.respondBy} onChange={set("respondBy")} className={INPUT} />
          </Field>
        </div>
      </div>
    );
  }

  if (stage === "hired") {
    return (
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="First day">
          <input type="date" value={details.startDate} onChange={set("startDate")} className={INPUT} />
        </Field>
        <Field label="Arrival time (Kinshasa, UTC+1)">
          <input type="time" value={details.startTime} onChange={set("startTime")} className={INPUT} />
        </Field>
        <Field label="Where (address or link)">
          <input value={details.location} onChange={set("location")} placeholder="Cyber PolCo office, Mbujimayi" className={INPUT} />
        </Field>
        <Field label="Ask for">
          <input value={details.contactPerson} onChange={set("contactPerson")} placeholder="Name of their contact" className={INPUT} />
        </Field>
      </div>
    );
  }

  return (
    <p className="text-sm text-brand-gray dark:text-white/60">
      The candidate gets a polite email saying their application wasn&apos;t retained. Add a note below if you want to
      include feedback.
    </p>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block text-sm">
      <span className="mb-1 block font-medium text-brand-dark dark:text-white">{label}</span>
      {children}
    </label>
  );
}

function LocaleToggle({ value, onChange }: { value: "fr" | "en"; onChange: (v: "fr" | "en") => void }) {
  return (
    <div className="flex items-center gap-0.5 rounded-lg border border-black/10 p-1 text-xs font-semibold dark:border-white/15">
      {(["fr", "en"] as const).map((l) => (
        <button
          key={l}
          type="button"
          onClick={() => onChange(l)}
          aria-pressed={value === l}
          className={`rounded-md px-2.5 py-1 ${
            value === l ? "bg-brand-blue text-white" : "text-brand-gray hover:bg-black/5 dark:text-white/60 dark:hover:bg-white/10"
          }`}
        >
          {l === "fr" ? "Français" : "English"}
        </button>
      ))}
    </div>
  );
}
