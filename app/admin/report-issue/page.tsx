import { redirect } from "next/navigation";
import PageBanner from "@/app/admin/_components/PageBanner";
import ReportStatusBadge from "@/app/admin/_components/ReportStatusBadge";
import { getSession } from "@/lib/auth/rbac";
import { getReportsBy } from "@/lib/db/reports";
import { getPortalI18n } from "@/lib/i18n/portal";
import { getOwnReporter } from "@/lib/reports/reporter";
import { formatDateTime } from "@/lib/utils/date-format";
import ReportForm from "./_components/ReportForm";

export default async function ReportIssuePage() {
  const session = await getSession();
  if (session?.role !== "viewer") redirect("/admin/dashboard");
  const reporter = await getOwnReporter(session);
  if (!reporter) redirect("/admin/dashboard");

  const [{ locale, t }, reports] = await Promise.all([getPortalI18n(), getReportsBy(reporter.type, reporter.id)]);
  const r = t.reports;
  const subjects = reporter.subjects.map((s) => ({ id: s.id, name: locale === "fr" ? s.nameFr : s.name }));
  const nameNow = new Map(subjects.map((s) => [s.id, s.name]));

  return (
    <div>
      <PageBanner title={r.title} subtitle={r.subtitle} />

      <div className="mt-6 grid items-start gap-6 *:min-w-0 xl:grid-cols-2">
        <ReportForm type={reporter.type} subjects={subjects} />

        <section>
          <h2 className="text-lg font-semibold text-brand-dark dark:text-white">{r.mine}</h2>
          {reports.length === 0 && (
            <p className="mt-3 rounded-2xl border border-dashed border-black/15 p-6 text-center text-sm text-brand-gray dark:border-white/15 dark:text-white/60">
              {r.noneYet}
            </p>
          )}
          <ul className="mt-3 space-y-3">
            {reports.map((report) => (
              <li
                key={report.id}
                className="rounded-2xl border border-black/5 bg-white p-5 dark:border-white/10 dark:bg-brand-dark-2"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-semibold text-brand-dark dark:text-white">{r.categories[report.category]}</p>
                    <p className="text-xs text-brand-gray dark:text-white/60">
                      {[(report.subjectId && nameNow.get(report.subjectId)) || report.subjectName, formatDateTime(report.createdAt)]
                        .filter(Boolean)
                        .join(" · ")}
                    </p>
                  </div>
                  <ReportStatusBadge status={report.status} label={r.statuses[report.status]} />
                </div>
                <p className="mt-3 whitespace-pre-line break-words text-sm text-brand-gray dark:text-white/70">
                  {report.message || r.callBack}
                </p>
                {report.answer && (
                  <div className="mt-3 rounded-xl bg-brand-blue/5 p-3 text-sm text-brand-dark dark:bg-white/5 dark:text-white">
                    <p className="text-xs font-semibold text-brand-blue">{r.answer}</p>
                    <p className="mt-1 whitespace-pre-line break-words">{report.answer}</p>
                  </div>
                )}
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
}
