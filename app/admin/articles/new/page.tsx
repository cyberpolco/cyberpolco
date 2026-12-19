import { requireRole } from "@/lib/auth/rbac";
import { getConfirmedSubscribers } from "@/lib/db/article-subscribers";
import ArticleForm from "../_components/ArticleForm";
import BackLink from "@/app/admin/_components/BackLink";

// Room for the subscriber email to go out after the save (see lib/email).
export const maxDuration = 300;

export default async function NewArticlePage() {
  const session = await requireRole(["super_admin", "content_editor"]);
  const subscribers = await getConfirmedSubscribers();

  return (
    <div>
      <BackLink href="/admin/articles" label="Back to articles" />

      <h1 className="mt-4 text-2xl font-bold text-brand-dark dark:text-white">New article</h1>
      <div className="mt-6">
        <ArticleForm subscriberCount={subscribers.length} canSendToSubscribers defaultTestTo={session.email} />
      </div>
    </div>
  );
}
