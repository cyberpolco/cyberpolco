"use server";

import { revalidatePath } from "next/cache";
import { requireRole } from "@/lib/auth/rbac";
import { deleteSubscriber } from "@/lib/db/article-subscribers";

export async function deleteArticleSubscriberAction(formData: FormData) {
  await requireRole(["super_admin", "content_editor"]);
  await deleteSubscriber(String(formData.get("id") || ""));
  revalidatePath("/admin/articles/subscribers");
  revalidatePath("/admin/articles");
}
