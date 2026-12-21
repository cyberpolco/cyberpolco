"use server";

import { revalidatePath } from "next/cache";
import { logActivity } from "@/lib/activity/log";
import { requireRole } from "@/lib/auth/rbac";
import { deleteSubscriber } from "@/lib/db/article-subscribers";

export async function deleteArticleSubscriberAction(formData: FormData) {
  const session = await requireRole(["super_admin", "content_editor"]);
  const id = String(formData.get("id") || "");
  await deleteSubscriber(id);
  await logActivity(session, "subscriber.deleted", { targetId: id });
  revalidatePath("/admin/articles/subscribers");
  revalidatePath("/admin/articles");
}
