import { notFound } from "next/navigation";
import { getArticleBySlug } from "@/lib/db/articles";
import { requireRole } from "@/lib/auth/rbac";
import { needsApproval } from "@/lib/auth/approval";
import { getConfirmedSubscribers } from "@/lib/db/article-subscribers";
import ArticleForm from "../../_components/ArticleForm";
import BackLink from "@/app/admin/_components/BackLink";

// Room for the subscriber email to go out after the save (see lib/email).
export const maxDuration = 300;

export default async function EditArticlePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const session = await requireRole(["super_admin", "content_editor"]);

  const { slug } = await params;
  const [article, subscribers] = await Promise.all([getArticleBySlug(slug), getConfirmedSubscribers()]);
  if (!article) notFound();
  // Same rule as upsertArticleAction: these edits go to approval.
  const editGoesToApproval = needsApproval({
    existingRecord: { createdBy: null },
    sessionUserId: session.userId,
    sessionRole: session.role,
  });

  return (
    <div>
      <BackLink href="/admin/articles" label="Back to articles" />

      <h1 className="mt-4 text-2xl font-bold text-brand-dark dark:text-white">Edit article</h1>
      <div className="mt-6">
        <ArticleForm article={article} subscriberCount={subscribers.length} canSendToSubscribers={!editGoesToApproval}
          defaultTestTo={session.email}
        />
      </div>
    </div>
  );
}
