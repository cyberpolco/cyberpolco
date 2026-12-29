import { cardGrid } from "@/app/admin/_components/card-layout";
import DeleteButton from "@/app/admin/_components/DeleteButton";
import ListFilter, { FilterItem } from "@/app/admin/_components/ListFilter";
import ReportStatusBadge from "@/app/admin/_components/ReportStatusBadge";
import SubmitButton from "@/app/admin/_components/SubmitButton";
import { deleteReportAction, updateReportAction } from "@/lib/actions/reports";
import { requireRole } from "@/lib/auth/rbac";
import { getReporters, getReports } from "@/lib/db/reports";
import { getUsers } from "@/lib/db/users";
import { PORTAL_MESSAGES } from "@/lib/i18n/portal-messages";
import { MAX_ANSWER, REPORT_CATEGORIES, REPORT_STATUSES, reporterTypesFor } from "@/lib/reports/rules";
import { formatDateTime } from "@/lib/utils/date-format";

const { categories, statuses, callBack } = PORTAL_MESSAGES.en.reports;
const FROM = { student: "Student", client: "Starlink client" };
const textareaClass =
  "mt-1 w-full rounded-xl border border-black/10 bg-white px-3 py-2 text-sm font-normal text-brand-dark outline-none focus:border-brand-blue dark:border-white/15 dark:bg-brand-black dark:text-white";

export default async function ReportsPage() {
  const session = await requireRole(["super_admin", "technician"]);

  const types = reporterTypesFor(session.role);
  const [reports, users] = await Promise.all([getReports(types), getUsers()]);
  const reporters = await getReporters(reports);
  const staffName = new Map(users.map((u) => [u.id, u.name || u.email]));
  const shownCategories = [...new Set(types.flatMap((type) => [...REPORT_CATEGORIES[type]]))];

  return (
    <div>
      <h1 className="text-2xl font-bold text-brand-dark dark:text-white">Reported issues</h1>
      <p className="mt-1 text-brand-gray dark:text-white/60">
        {types.includes("student")
          ? "Problems that students and Starlink clients report from their portal."
          : "Problems that Starlink clients report from their portal."}
      </p>

      <div className="mt-6">
        <ListFilter
          placeholder="Search by name, ID, phone, email or text"
          items={reports.map((r) => {
            const from = reporters.get(r.reporterId);
            return {
              id: r.id,
              text: [from?.name, from?.code, from?.phone, from?.email, r.subjectName, r.message, r.answer, r.staffNote].join(" "),
              tags: { status: r.status, category: r.category, from: r.reporterType },
            };
          })}
          selects={[
            { key: "status", all: "All statuses", options: REPORT_STATUSES.map((s) => ({ value: s, label: statuses[s] })) },
            { key: "category", all: "All subjects", options: shownCategories.map((c) => ({ value: c, label: categories[c] })) },
            {
              key: "from",
              all: "Students and clients",
              options: types.length > 1 ? types.map((type) => ({ value: type, label: FROM[type] })) : [],
            },
          ]}
        >
          <div className={cardGrid}>
            {reports.map((r) => {
              const from = reporters.get(r.reporterId);
              return (
                <FilterItem
                  as="section"
                  id={r.id}
                  key={r.id}
                  className={`rounded-2xl border p-5 sm:p-6 ${
                    r.status === "new"
                      ? "border-brand-blue/30 bg-brand-blue/5"
                      : "border-black/5 bg-white dark:border-white/10 dark:bg-brand-dark-2"
                  }`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-semibold text-brand-dark dark:text-white">
                        {from ? `${from.name} · ${from.code}` : FROM[r.reporterType]}
                      </p>
                      {from && (
                        <p className="break-words text-sm text-brand-gray dark:text-white/60">
                          <a href={`tel:${from.phone}`} className="text-brand-blue">
                            {from.phone}
                          </a>{" "}
                          · {from.email}
                        </p>
                      )}
                    </div>
                    <div className="flex items-center gap-3">
                      <ReportStatusBadge status={r.status} label={statuses[r.status]} />
                      {session.role === "super_admin" && (
                        <DeleteButton
                          action={deleteReportAction}
                          id={r.id}
                          confirmTitle="Delete this report?"
                          confirmBody="It will be permanently removed, for the person who sent it too."
                        />
                      )}
                    </div>
                  </div>

                  <p className="mt-3 text-sm font-medium text-brand-dark dark:text-white">
                    {[categories[r.category], r.subjectName].filter(Boolean).join(" · ")}
                  </p>
                  <p className="mt-1 whitespace-pre-line break-words text-sm text-brand-gray dark:text-white/70">
                    {r.message || callBack}
                  </p>
                  <p className="mt-2 text-xs text-brand-gray/70 dark:text-white/50">
                    {formatDateTime(r.createdAt)}
                    {r.resolvedAt && ` · Resolved ${formatDateTime(r.resolvedAt)}`}
                    {r.resolvedBy && staffName.has(r.resolvedBy) && ` by ${staffName.get(r.resolvedBy)}`}
                  </p>

                  <form action={updateReportAction} className="mt-4 space-y-3 border-t border-black/5 pt-4 dark:border-white/10">
                    <input type="hidden" name="id" value={r.id} />
                    <label className="block text-xs font-semibold text-brand-dark dark:text-white">
                      Answer (the person sees this)
                      <textarea name="answer" rows={2} maxLength={MAX_ANSWER} defaultValue={r.answer} className={textareaClass} />
                    </label>
                    <label className="block text-xs font-semibold text-brand-dark dark:text-white">
                      Private note (only staff see this)
                      <textarea name="staffNote" rows={2} maxLength={MAX_ANSWER} defaultValue={r.staffNote} className={textareaClass} />
                    </label>
                    <div className="flex flex-wrap gap-2">
                      <SubmitButton variant="subtle">Save</SubmitButton>
                      {r.status === "new" && (
                        <SubmitButton variant="subtle" name="status" value="in_progress">
                          In progress
                        </SubmitButton>
                      )}
                      {r.status === "resolved" ? (
                        <SubmitButton variant="subtle" name="status" value="in_progress">
                          Reopen
                        </SubmitButton>
                      ) : (
                        <SubmitButton variant="subtle" name="status" value="resolved">
                          Resolved
                        </SubmitButton>
                      )}
                    </div>
                  </form>
                </FilterItem>
              );
            })}
            {reports.length === 0 && (
              <div className="col-span-full rounded-2xl border border-dashed border-black/15 p-10 text-center text-brand-gray dark:border-white/15 dark:text-white/60">
                No reports yet.
              </div>
            )}
          </div>
        </ListFilter>
      </div>
    </div>
  );
}
