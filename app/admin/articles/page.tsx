import Link from "next/link";
import { Plus, Pencil, Mail } from "lucide-react";
import { getArticles } from "@/lib/db/articles";
import { getPendingChanges } from "@/lib/db/pending-changes";
import { getConfirmedSubscribers } from "@/lib/db/article-subscribers";
import { latestChangeByTargetId } from "@/lib/pending-changes/review";
import { deleteArticleAction } from "@/lib/actions/articles";
import { requireRole } from "@/lib/auth/rbac";
import { isArticlePublished } from "@/lib/articles/visibility";
import ListFilter, { FilterItem } from "@/app/admin/_components/ListFilter";
import DeleteButton from "@/app/admin/_components/DeleteButton";
import ChangeStatusBadge from "@/app/admin/pending-changes/_components/ChangeStatusBadge";

export default async function AdminArticlesPage({
  searchParams,
}: {
  searchParams: Promise<{ pending?: string }>;
}) {
  await requireRole(["super_admin", "content_editor"]);
  const { pending } = await searchParams;

  const [articles, allChanges, subscribers] = await Promise.all([
    getArticles(),
    getPendingChanges(),
    getConfirmedSubscribers(),
  ]);
  const sorted = [...articles].sort((a, b) => (a.date < b.date ? 1 : -1));
  const latestChangeBySlug = latestChangeByTargetId(allChanges.filter((c) => c.targetTable === "article"));

  return (
    <div>
      {pending === "1" && (
        <div className="mb-4 rounded-xl bg-brand-blue/10 p-4 text-sm text-brand-dark dark:text-white">
          Your changes have been submitted for super_admin approval.
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold text-brand-dark dark:text-white">Articles</h1>
        <div className="flex flex-wrap items-center gap-3">
          <Link
            href="/admin/articles/subscribers"
            className="flex items-center gap-2 rounded-full border border-black/10 dark:border-white/15 px-4 py-2 text-sm font-semibold text-brand-dark dark:text-white"
          >
            <Mail size={16} /> Subscribers ({subscribers.length})
          </Link>
          <Link
            href="/admin/articles/new"
            className="flex items-center gap-2 rounded-full bg-brand-red px-4 py-2 text-sm font-semibold text-white"
          >
            <Plus size={16} /> New article
          </Link>
        </div>
      </div>

      <div className="mt-6">
        <ListFilter
          placeholder="Search by title or slug"
          items={sorted.map((a) => ({
            id: a.slug,
            text: [a.en.title, a.fr.title, a.slug].join(" "),
            tags: { status: isArticlePublished(a.date) ? "published" : "scheduled" },
          }))}
          selects={[
            {
              key: "status",
              all: "All articles",
              options: [
                { value: "published", label: "Published" },
                { value: "scheduled", label: "Scheduled" },
              ],
            },
          ]}
        >
          <div className="overflow-hidden rounded-2xl border border-black/5 dark:border-white/10 bg-white dark:bg-brand-dark-2">
            <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-brand-dark-2/5 dark:bg-white/5 text-xs uppercase tracking-wide text-brand-gray dark:text-white/60">
                <tr>
                  <th className="px-5 py-3">Title (EN)</th>
                  <th className="px-5 py-3">Date</th>
                  <th className="px-5 py-3">Slug</th>
                  <th className="px-5 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {sorted.map((a) => (
                  <FilterItem as="tr" id={a.slug} key={a.slug} className="border-t border-black/5 dark:border-white/10">
                    <td className="px-5 py-3 font-medium text-brand-dark dark:text-white">
                      {a.en.title}
                      {!isArticlePublished(a.date) && (
                        <span className="ml-2 rounded-full bg-status-warning/15 px-2 py-0.5 text-xs font-semibold text-status-warning">
                          Scheduled
                        </span>
                      )}
                      {a.notifiedAt ? (
                        <span className="ml-2 rounded-full bg-status-good/10 px-2 py-0.5 text-xs font-semibold text-status-good">
                          Emailed to {a.notifiedCount ?? 0}
                        </span>
                      ) : (
                        a.notifySubscribers && (
                          <span className="ml-2 rounded-full bg-brand-blue/10 px-2 py-0.5 text-xs font-semibold text-brand-blue">
                            Email on publish
                          </span>
                        )
                      )}
                      <ChangeStatusBadge change={latestChangeBySlug.get(a.slug)} />
                    </td>
                    <td className="px-5 py-3 text-brand-gray dark:text-white/60">{a.date}</td>
                    <td className="px-5 py-3 text-brand-gray dark:text-white/60">{a.slug}</td>
                    <td className="px-5 py-3">
                      <div className="flex justify-end gap-3">
                        <Link href={`/admin/articles/${a.slug}/edit`} className="text-brand-blue">
                          <Pencil size={16} />
                        </Link>
                        <DeleteButton
                          action={deleteArticleAction}
                          id={a.slug}
                          fieldName="slug"
                          confirmTitle="Delete this article?"
                          confirmBody={`"${a.en.title}" will be permanently removed.`}
                        />
                      </div>
                    </td>
                  </FilterItem>
                ))}
                {sorted.length === 0 && (
                  <tr>
                    <td colSpan={4} className="px-5 py-8 text-center text-brand-gray dark:text-white/60">
                      No articles yet.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
            </div>
          </div>
        </ListFilter>
      </div>
    </div>
  );
}
