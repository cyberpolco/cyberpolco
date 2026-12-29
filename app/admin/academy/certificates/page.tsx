import { cardGrid } from "@/app/admin/_components/card-layout";
import { requireRole } from "@/lib/auth/rbac";
import ListFilter, { FilterItem } from "@/app/admin/_components/ListFilter";
import BackLink from "@/app/admin/_components/BackLink";
import { CertificateSettingsForm, RevokeCertificateForm } from "@/app/admin/academy/_components/CertificateForms";
import { getCertificates } from "@/lib/db/certificates";
import { getSettings } from "@/lib/db/settings";
import { fileHref } from "@/lib/files/href";
import { formatDateTime } from "@/lib/utils/date-format";

const CARD = "rounded-2xl border border-black/5 bg-white p-6 dark:border-white/10 dark:bg-brand-dark-2";
const HEADING = "text-sm font-bold uppercase tracking-wide text-brand-dark dark:text-white";

export default async function CertificatesPage() {
  await requireRole(["super_admin"]);
  const [{ certificateSettings }, certificates] = await Promise.all([getSettings(), getCertificates()]);

  return (
    <div>
      <BackLink href="/admin/academy" label="Back to Academy" />
      <h1 className="mt-4 text-2xl font-bold text-brand-dark dark:text-white">Certificates</h1>
      <p className="mt-1 text-brand-gray dark:text-white/60">
        Issue certificates from a student&apos;s page, once they meet the requirements.
      </p>

      <div className={`mt-6 ${cardGrid}`}>
        <section className={CARD}>
          <h2 className={HEADING}>Footer and signatory</h2>
          <p className="mb-4 mt-1 text-sm text-brand-gray dark:text-white/60">
            Printed on every new certificate. Certificates already issued keep the details they were made with.
          </p>
          <CertificateSettingsForm settings={certificateSettings} />
        </section>

        <section className={CARD}>
          <h2 className={HEADING}>Issued certificates</h2>
          <div className="mt-4">
            <ListFilter
              placeholder="Search by student, ID, number or course"
              items={certificates.map((c) => ({
                id: c.id,
                text: [c.studentName, c.studentId, c.number, c.courseTitleEn].join(" "),
                tags: { status: c.revokedAt ? "cancelled" : "valid" },
              }))}
              selects={[
                {
                  key: "status",
                  all: "All certificates",
                  options: [
                    { value: "valid", label: "Valid" },
                    { value: "cancelled", label: "Cancelled" },
                  ],
                },
              ]}
            >
              <ul className="divide-y divide-black/5 dark:divide-white/10">
                {certificates.map((c) => (
                  <FilterItem as="li" id={c.id} key={c.id} className="space-y-2 py-4 text-sm text-brand-gray dark:text-white/60">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <a
                        href={fileHref(c.fileUrl)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="font-mono font-semibold text-brand-blue hover:underline"
                      >
                        {c.number}
                      </a>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                          c.revokedAt ? "bg-status-critical/15 text-status-critical" : "bg-status-good/15 text-status-good"
                        }`}
                      >
                        {c.revokedAt ? "Cancelled" : "Valid"}
                      </span>
                    </div>
                    <p>
                      {c.studentName} · {c.studentId} · {c.courseTitleEn}
                      {c.scorePercent !== null && ` · ${c.scorePercent}%`}
                    </p>
                    <p className="text-xs">
                      Issued {formatDateTime(c.issuedAt)}
                      {c.revokedAt && ` · Cancelled ${formatDateTime(c.revokedAt)}: ${c.revokeReason}`}
                    </p>
                    {!c.revokedAt && <RevokeCertificateForm certificateId={c.id} />}
                  </FilterItem>
                ))}
                {certificates.length === 0 && (
                  <li className="py-4 text-sm text-brand-gray dark:text-white/60">No certificates issued yet.</li>
                )}
              </ul>
            </ListFilter>
          </div>
        </section>
      </div>
    </div>
  );
}
