import { cardGrid } from "@/app/admin/_components/card-layout";
import { notFound } from "next/navigation";
import { FileText } from "lucide-react";
import { getApplicationById } from "@/lib/db/applications";
import { requireRole } from "@/lib/auth/rbac";
import { formatDateTime } from "@/lib/utils/date-format";
import ApplicationDetailPanel from "../_components/ApplicationDetailPanel";
import StageDetailsSummary from "../_components/StageDetailsSummary";
import BackLink from "@/app/admin/_components/BackLink";
import { fileHref } from "@/lib/files/href";

const card = "rounded-2xl border border-black/5 bg-white p-6 dark:border-white/10 dark:bg-brand-dark-2";

export default async function ApplicationDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const session = await requireRole(["super_admin", "hr_recruiter"]);

  const { id } = await params;
  const application = await getApplicationById(id);
  if (!application) notFound();

  return (
    <div>
      <BackLink href="/admin/applications" label="Back to applications" />

      <div className={`mt-6 ${cardGrid}`}>
        <div className={card}>
          <h1 className="text-2xl font-bold text-brand-dark dark:text-white">{application.name}</h1>
          <p className="mt-1 text-brand-gray dark:text-white/60">Applied for {application.jobTitle}</p>

          <div className="mt-4 flex flex-wrap gap-4 text-sm">
            <a href={`mailto:${application.email}`} className="text-brand-blue">
              {application.email}
            </a>
            <a href={`tel:${application.phone}`} className="text-brand-blue">
              {application.phone}
            </a>
            {application.cvUrl.startsWith("local-storage://") ? (
              <span className="text-brand-gray dark:text-white/60">{application.cvFileName} (local dev storage)</span>
            ) : (
              <a
                href={fileHref(application.cvUrl)}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-brand-blue"
              >
                <FileText size={16} /> Download CV
              </a>
            )}
          </div>

          {application.message && (
            <div className="mt-6">
              <h2 className="text-sm font-semibold uppercase tracking-wide text-brand-gray dark:text-white/60">
                Message
              </h2>
              <p className="mt-2 whitespace-pre-line text-brand-dark dark:text-white">{application.message}</p>
            </div>
          )}

          <p className="mt-6 text-xs text-brand-gray dark:text-white/60">
            Received {formatDateTime(application.createdAt)}
          </p>

        </div>

        <div className={card}>
          <ApplicationDetailPanel application={application} canReopen={session.role === "super_admin"} />

          {application.stageDetails && (
            <div className="mt-8 border-t border-black/5 dark:border-white/10 pt-6">
              <StageDetailsSummary application={application} />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
