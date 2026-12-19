import { Mail, MailX } from "lucide-react";
import { EMAIL_STAGES, STAGES, type Application, type EmailStage } from "@/lib/types/applications";
import { compensationText, formatLongDate } from "@/lib/applications/stage-email";
import { formatDateTime } from "@/lib/utils/date-format";
import type { HiredDetails, InterviewDetails, OfferDetails } from "@/lib/types/applications";

const FORMAT = { online: "Online", in_person: "In person", phone: "Phone" } as const;

function rows(stage: EmailStage, d: Record<string, unknown>): [string, string][] {
  const date = (v: unknown) => (typeof v === "string" && v ? formatLongDate(v, "en") : "—");
  const text = (v: unknown) => (typeof v === "string" && v ? v : "—");
  if (stage === "interview") {
    const i = d as InterviewDetails;
    return [
      ["When", `${date(i.date)} at ${text(i.time)}`],
      ["Format", FORMAT[i.format] ?? "—"],
      ["Where / link", text(i.location)],
    ];
  }
  if (stage === "offer") {
    const o = d as OfferDetails;
    return [
      ["Pay", compensationText(o, "en")],
      ["Start date", date(o.startDate)],
      ["Reply by", date(o.respondBy)],
    ];
  }
  if (stage === "hired") {
    const h = d as HiredDetails;
    return [
      ["First day", `${date(h.startDate)} at ${text(h.startTime)}`],
      ["Where / link", text(h.location)],
      ["Ask for", text(h.contactPerson)],
    ];
  }
  return [];
}

/** What HR set at each emailed stage, and whether the candidate was emailed. */
export default function StageDetailsSummary({ application }: { application: Application }) {
  const entries = EMAIL_STAGES.flatMap((s) => {
    const d = application.stageDetails?.[s];
    return d ? [[s, d] as const] : [];
  });
  if (entries.length === 0) return null;

  return (
    <div className="space-y-3">
      <h2 className="text-sm font-semibold uppercase tracking-wide text-brand-gray dark:text-white/60">Stage details</h2>
      {entries.map(([stage, d]) => (
        <div key={stage} className="rounded-xl border border-black/5 p-4 text-sm dark:border-white/10">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-semibold text-brand-dark dark:text-white">
              {STAGES.find((s) => s.value === stage)?.label}
            </span>
            {d.emailedAt ? (
              <span className="inline-flex items-center gap-1 text-xs text-brand-blue">
                <Mail size={13} /> Emailed {formatDateTime(d.emailedAt)}
                {d.emailedBy ? ` by ${d.emailedBy}` : ""}
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 text-xs text-brand-gray dark:text-white/60">
                <MailX size={13} /> No email sent · saved {formatDateTime(d.savedAt)}
              </span>
            )}
          </div>
          {d.emailSubject && <p className="mt-1 text-xs text-brand-gray dark:text-white/60">“{d.emailSubject}”</p>}
          <dl className="mt-3 grid gap-x-4 gap-y-1 sm:grid-cols-[9rem_1fr]">
            {rows(stage, d as unknown as Record<string, unknown>).map(([k, v]) => (
              <div key={k} className="contents">
                <dt className="text-brand-gray dark:text-white/60">{k}</dt>
                <dd className="break-words text-brand-dark dark:text-white">{v}</dd>
              </div>
            ))}
            {d.message && (
              <div className="contents">
                <dt className="text-brand-gray dark:text-white/60">Note</dt>
                <dd className="whitespace-pre-line text-brand-dark dark:text-white">{d.message}</dd>
              </div>
            )}
          </dl>
        </div>
      ))}
    </div>
  );
}
