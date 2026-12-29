"use client";

import { useState, useTransition } from "react";
import { unstable_rethrow } from "next/navigation";
import { Loader2 } from "lucide-react";
import { usePortalI18n } from "@/app/admin/_components/PortalI18n";
import { useToast } from "@/components/ui/toast";
import { sendReportAction } from "@/lib/actions/reports";
import {
  checkReport,
  MAX_MESSAGE,
  MIN_MESSAGE,
  REPORT_CATEGORIES,
  type ReporterType,
  type ReportError,
} from "@/lib/reports/rules";

const labelClass = "block text-sm font-semibold text-brand-dark dark:text-white";
const inputClass =
  "mt-1.5 w-full rounded-xl border border-black/10 bg-white px-4 py-2.5 text-sm text-brand-dark outline-none focus:border-brand-blue dark:border-white/15 dark:bg-brand-black dark:text-white";

export default function ReportForm({ type, subjects }: { type: ReporterType; subjects: { id: string; name: string }[] }) {
  const t = usePortalI18n().t.reports;
  const { push } = useToast();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<ReportError | null>(null);
  // With a single kit there is nothing to choose.
  const empty = { category: "", subjectId: type === "client" && subjects.length === 1 ? subjects[0].id : "", message: "" };
  const [report, setReport] = useState(empty);

  function send(e: React.FormEvent) {
    e.preventDefault();
    const problem = checkReport(type, { ...report, message: report.message.trim() }, subjects);
    setError(problem);
    if (problem) return;
    startTransition(async () => {
      const formData = new FormData();
      Object.entries(report).forEach(([key, value]) => formData.set(key, value));
      try {
        const result = await sendReportAction(formData);
        setError(result.error);
        if (result.error) return;
        setReport(empty);
        push(t.sent, { variant: "success" });
      } catch (err) {
        unstable_rethrow(err);
        setError("failed");
      }
    });
  }

  return (
    <form
      onSubmit={send}
      noValidate
      data-tour="report-issue"
      className="space-y-5 rounded-2xl border border-black/5 bg-white p-5 sm:p-6 dark:border-white/10 dark:bg-brand-dark-2"
    >
      <label className={labelClass}>
        {t.about}
        <select
          value={report.category}
          onChange={(e) => setReport({ ...report, category: e.target.value })}
          className={inputClass}
        >
          <option value="">{t.choose}</option>
          {REPORT_CATEGORIES[type].map((c) => (
            <option key={c} value={c}>
              {t.categories[c]}
            </option>
          ))}
        </select>
      </label>

      {subjects.length > 0 && (
        <label className={labelClass}>
          {type === "client" ? t.kit : t.course}
          <select
            value={report.subjectId}
            onChange={(e) => setReport({ ...report, subjectId: e.target.value })}
            className={inputClass}
          >
            <option value="">{report.category === "connection" ? t.choose : t.none}</option>
            {subjects.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </label>
      )}

      <div>
        <label className={labelClass}>
          {t.message}
          <textarea
            value={report.message}
            onChange={(e) => setReport({ ...report, message: e.target.value })}
            rows={5}
            minLength={MIN_MESSAGE}
            maxLength={MAX_MESSAGE}
            className={inputClass}
          />
        </label>
        <p className="text-right text-xs text-brand-gray dark:text-white/60">
          {report.message.length} / {MAX_MESSAGE}
        </p>
      </div>

      {error && (
        <p role="alert" className="rounded-xl bg-status-critical/10 p-3 text-sm text-status-critical">
          {t.errors[error]}
        </p>
      )}

      <button
        type="submit"
        disabled={pending}
        className="flex items-center gap-2 rounded-full bg-brand-red px-6 py-3 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-70"
      >
        {pending && <Loader2 size={16} className="animate-spin" />}
        {pending ? t.sending : t.send}
      </button>
    </form>
  );
}
