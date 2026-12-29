import { cardGrid } from "@/app/admin/_components/card-layout";
import { getInquiries } from "@/lib/db/inquiries";
import { toggleInquiryReadAction, deleteInquiryAction } from "@/lib/actions/inquiries";
import SubmitButton from "@/app/admin/_components/SubmitButton";
import ListFilter, { FilterItem } from "@/app/admin/_components/ListFilter";
import DeleteButton from "@/app/admin/_components/DeleteButton";
import { requireRole } from "@/lib/auth/rbac";
import { INQUIRY_TOPIC_LABELS, inquiryTopicLimit } from "@/lib/inquiries-topic";
import { formatDateTime } from "@/lib/utils/date-format";

export default async function InquiriesPage() {
  const session = await requireRole(["super_admin", "hr_recruiter", "technician", "teacher"]);

  const topicLimit = inquiryTopicLimit(session.role);
  const inquiries = await getInquiries(topicLimit);

  return (
    <div>
      <h1 className="text-2xl font-bold text-brand-dark dark:text-white">Inquiries</h1>
      <p className="mt-1 text-brand-gray dark:text-white/60">
        {topicLimit === "academy"
          ? "Academy messages from the website contact form."
          : "Contact form submissions from the website."}
      </p>

      <div className="mt-6">
        <ListFilter
          placeholder="Search by name, company, email, subject or message"
          items={inquiries.map((i) => ({
            id: i.id,
            text: [i.name, i.company, i.position, i.email, i.subject, i.message].join(" "),
            tags: { read: i.read ? "read" : "unread", topic: i.topic },
          }))}
          selects={[
            {
              key: "read",
              all: "Read and unread",
              options: [
                { value: "unread", label: "Unread" },
                { value: "read", label: "Read" },
              ],
            },
            {
              key: "topic",
              all: "All topics",
              // Someone limited to one topic has nothing to choose.
              options: topicLimit ? [] : Object.entries(INQUIRY_TOPIC_LABELS).map(([value, label]) => ({ value, label })),
            },
          ]}
        >
          <div className={cardGrid}>
            {inquiries.map((inq) => (
              <FilterItem
                as="div"
                id={inq.id}
                key={inq.id}
                className={`rounded-2xl border p-6 ${
                  inq.read ? "border-black/5 dark:border-white/10 bg-white dark:bg-brand-dark-2" : "border-brand-blue/30 bg-brand-blue/5"
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="font-semibold text-brand-dark dark:text-white">
                      {inq.name} · {inq.company} ({inq.position})
                    </p>
                    <p className="text-sm text-brand-gray dark:text-white/60">{inq.email}</p>
                    <p className="mt-2 text-sm font-medium text-brand-dark dark:text-white">
                      {inq.subject}
                      {!topicLimit && inq.topic !== "general" && (
                        <span className="ml-2 rounded-full bg-brand-blue/10 px-2 py-0.5 text-xs font-semibold text-brand-blue">
                          {INQUIRY_TOPIC_LABELS[inq.topic]}
                        </span>
                      )}
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <form action={toggleInquiryReadAction}>
                      <input type="hidden" name="id" value={inq.id} />
                      <input type="hidden" name="nextState" value={(!inq.read).toString()} />
                      <SubmitButton variant="compact" pendingLabel="Updating...">
                        {inq.read ? "Mark unread" : "Mark read"}
                      </SubmitButton>
                    </form>
                    {session.role === "super_admin" && (
                      <DeleteButton
                        action={deleteInquiryAction}
                        id={inq.id}
                        confirmTitle="Delete this inquiry?"
                        confirmBody={`The message from "${inq.name}" will be permanently removed.`}
                      />
                    )}
                  </div>
                </div>
                <p className="mt-3 whitespace-pre-line break-words text-sm text-brand-gray dark:text-white/60">{inq.message}</p>
                <p className="mt-3 text-xs text-brand-gray/70 dark:text-white/50">
                  {formatDateTime(inq.createdAt)}
                </p>
              </FilterItem>
            ))}
            {inquiries.length === 0 && (
              <div className="col-span-full rounded-2xl border border-dashed border-black/15 dark:border-white/15 p-10 text-center text-brand-gray dark:text-white/60">
                No inquiries yet.
              </div>
            )}
          </div>
        </ListFilter>
      </div>
    </div>
  );
}
