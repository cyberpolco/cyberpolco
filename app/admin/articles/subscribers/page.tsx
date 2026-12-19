import { requireRole } from "@/lib/auth/rbac";
import { getArticleSubscribers, type ArticleSubscriber } from "@/lib/db/article-subscribers";
import { deleteArticleSubscriberAction } from "@/lib/actions/article-subscribers";
import BackLink from "@/app/admin/_components/BackLink";
import DeleteButton from "@/app/admin/_components/DeleteButton";

const STATUS_CHIP: Record<ArticleSubscriber["status"], { label: string; className: string }> = {
  confirmed: { label: "Confirmed", className: "bg-status-good/10 text-status-good" },
  pending: { label: "Awaiting confirmation", className: "bg-status-warning/15 text-status-warning" },
  unsubscribed: { label: "Unsubscribed", className: "bg-black/5 text-brand-gray dark:bg-white/10 dark:text-white/60" },
};

export default async function ArticleSubscribersPage() {
  await requireRole(["super_admin", "content_editor"]);
  const subscribers = await getArticleSubscribers();
  const confirmed = subscribers.filter((s) => s.status === "confirmed").length;
  const pending = subscribers.filter((s) => s.status === "pending").length;

  return (
    <div>
      <BackLink href="/admin/articles" label="Back to articles" />
      <h1 className="mt-4 text-2xl font-bold text-brand-dark dark:text-white">Article subscribers</h1>
      <p className="mt-1 text-sm text-brand-gray dark:text-white/60">
        People who signed up on the website to get an email for each new article. Only confirmed addresses receive
        emails — {confirmed} confirmed, {pending} still to confirm.
      </p>

      <div className="mt-6 overflow-hidden rounded-2xl border border-black/5 dark:border-white/10 bg-white dark:bg-brand-dark-2">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-brand-dark-2/5 dark:bg-white/5 text-xs uppercase tracking-wide text-brand-gray dark:text-white/60">
              <tr>
                <th className="px-5 py-3">Email</th>
                <th className="px-5 py-3">Language</th>
                <th className="px-5 py-3">Status</th>
                <th className="px-5 py-3">Signed up</th>
                <th className="px-5 py-3">Confirmed</th>
                <th className="px-5 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {subscribers.map((s) => {
                const chip = STATUS_CHIP[s.status];
                return (
                  <tr key={s.id} className="border-t border-black/5 dark:border-white/10">
                    <td className="px-5 py-3 font-medium text-brand-dark dark:text-white">{s.email}</td>
                    <td className="px-5 py-3 text-brand-gray dark:text-white/60">{s.locale === "fr" ? "French" : "English"}</td>
                    <td className="px-5 py-3">
                      <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${chip.className}`}>{chip.label}</span>
                    </td>
                    <td className="px-5 py-3 text-brand-gray dark:text-white/60">{s.createdAt.slice(0, 10)}</td>
                    <td className="px-5 py-3 text-brand-gray dark:text-white/60">{s.confirmedAt?.slice(0, 10) ?? "—"}</td>
                    <td className="px-5 py-3">
                      <div className="flex justify-end">
                        <DeleteButton
                          action={deleteArticleSubscriberAction}
                          id={s.id}
                          fieldName="id"
                          confirmTitle="Remove this subscriber?"
                          confirmBody={`${s.email} will be removed from the list and won't get any more article emails.`}
                        />
                      </div>
                    </td>
                  </tr>
                );
              })}
              {subscribers.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-5 py-8 text-center text-brand-gray dark:text-white/60">
                    No one has signed up yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
