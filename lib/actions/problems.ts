"use server";

import { revalidatePath } from "next/cache";
import { logActivity } from "@/lib/activity/log";
import { requireRole } from "@/lib/auth/rbac";
import { resolveProblems } from "@/lib/db/problems";

export async function resolveProblemAction(formData: FormData) {
  const session = await requireRole(["super_admin"]);
  const [resolved] = await resolveProblems([String(formData.get("id") || "")], session.userId, new Date());
  if (resolved) await logActivity(session, "problem.resolved", { target: resolved.title, targetId: resolved.id });
  revalidatePath("/admin/dashboard");
}
